const Incident = require('../models/Incident');
const User = require('../models/User');
const { notifyUser } = require('../services/notificationService');
const { findSimilarIncidents, findMatchingArticles } = require('../services/aiService');
const { isValidObjectId } = require('../utils/validators');

const VALID_STATUSES = ['Open', 'In Progress', 'Resolved', 'Closed'];
const VALID_SEVERITIES = ['Critical', 'High', 'Medium', 'Low'];

function canAccessIncident(user, incident) {
  if (user.role === 'admin') return true;
  if (!incident.assignedTo) return false;
  const assignedId = incident.assignedTo._id
    ? incident.assignedTo._id.toString()
    : incident.assignedTo.toString();
  return assignedId === user._id.toString();
}

async function listIncidents(req, res, next) {
  try {
    const { search = '', status = '', severity = '', serviceId = '', sort = 'newest' } = req.query;
    const filter = {};

    // Engineers see incidents assigned to them; Admins see all incidents
    if (req.user.role !== 'admin') {
      filter.assignedTo = req.user._id;
    }

    if (VALID_STATUSES.includes(status)) filter.status = status;
    if (VALID_SEVERITIES.includes(severity)) filter.severity = severity;
    if (serviceId && isValidObjectId(serviceId)) filter.service = serviceId;

    if (search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      filter.$or = [{ incidentCode: rx }, { title: rx }, { errorMessage: rx }];
    }

    let sortObj = { createdAt: -1 };
    if (sort === 'oldest') sortObj = { createdAt: 1 };
    if (sort === 'occurrences') sortObj = { occurrenceCount: -1, createdAt: -1 };

    const incidents = await Incident.find(filter)
      .populate('service', 'name url status criticality')
      .populate('assignedTo', 'name email role')
      .sort(sortObj)
      .lean();

    return res.json({ incidents });
  } catch (err) {
    return next(err);
  }
}

async function getIncidentById(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid incident ID.' });
    }

    const incident = await Incident.findById(id)
      .populate('service', 'name url status criticality lastResponseTimeMs lastCheckedAt')
      .populate('assignedTo', 'name email role');

    if (!incident) {
      return res.status(404).json({ message: 'Incident not found.' });
    }
    if (!canAccessIncident(req.user, incident)) {
      return res.status(403).json({ message: 'You do not have access to this incident.' });
    }

    const [similarIncidents, matchingArticles] = await Promise.all([
      findSimilarIncidents(incident),
      findMatchingArticles(incident),
    ]);

    return res.json({ incident, similarIncidents, matchingArticles });
  } catch (err) {
    return next(err);
  }
}

async function assignIncident(req, res, next) {
  try {
    const { id } = req.params;
    const { assigneeId } = req.body;

    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid incident ID.' });
    }

    const incident = await Incident.findById(id).populate('service', 'name');
    if (!incident) {
      return res.status(404).json({ message: 'Incident not found.' });
    }

    let assignee = null;
    if (assigneeId) {
      if (!isValidObjectId(assigneeId)) {
        return res.status(400).json({ message: 'Invalid assignee ID.' });
      }
      assignee = await User.findById(assigneeId).select('name email role isActive');
      if (!assignee || !assignee.isActive) {
        return res.status(404).json({ message: 'Assigned user not found or inactive.' });
      }
    }

    incident.assignedTo = assignee ? assignee._id : null;
    incident.history.push({
      action: 'assigned',
      message: assignee
        ? `Assigned to ${assignee.name} (${assignee.role}).`
        : 'Incident unassigned.',
      by: req.user.name,
      at: new Date(),
    });
    await incident.save();

    if (assignee) {
      await notifyUser({
        recipient: assignee._id,
        type: 'incident_assigned',
        severity: incident.severity,
        title: `Assigned: ${incident.incidentCode}`,
        message: `You were assigned to investigate "${incident.title}" (${incident.severity} severity).`,
        relatedIncident: incident._id,
        relatedService: incident.service?._id || incident.service,
      });
    }

    const populated = await Incident.findById(id)
      .populate('service', 'name url status criticality')
      .populate('assignedTo', 'name email role');

    return res.json({ incident: populated });
  } catch (err) {
    return next(err);
  }
}

async function updateStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid incident ID.' });
    }
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid status value.' });
    }

    const incident = await Incident.findById(id);
    if (!incident) {
      return res.status(404).json({ message: 'Incident not found.' });
    }
    if (!canAccessIncident(req.user, incident)) {
      return res.status(403).json({ message: 'You do not have permission to update this incident.' });
    }
    if (incident.status === 'Closed' && req.user.role !== 'admin') {
      return res.status(400).json({
        message: 'Engineers cannot update the status of a closed incident.'
      });
    }

    const previous = incident.status;
    incident.status = status;

    if (status === 'Resolved' || status === 'Closed') {
      if (!incident.resolvedAt) incident.resolvedAt = new Date();
    } else {
      incident.resolvedAt = null;
    }

    incident.history.push({
      action: 'status_changed',
      message: `Status changed from "${previous}" to "${status}".`,
      by: req.user.name,
      at: new Date(),
    });

    await incident.save();

    const populated = await Incident.findById(id)
      .populate('service', 'name url status criticality')
      .populate('assignedTo', 'name email role');

    return res.json({ incident: populated });
  } catch (err) {
    return next(err);
  }
}

async function updateSeverity(req, res, next) {
  try {
    const { id } = req.params;
    const { severity } = req.body;

    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid incident ID.' });
    }
    if (!VALID_SEVERITIES.includes(severity)) {
      return res.status(400).json({ message: 'Invalid severity value.' });
    }

    const incident = await Incident.findById(id);
    if (!incident) {
      return res.status(404).json({ message: 'Incident not found.' });
    }
    if (!canAccessIncident(req.user, incident)) {
      return res.status(403).json({ message: 'You do not have permission to update this incident.' });
    }
    if (incident.status === 'Closed' && req.user.role !== 'admin') {
      return res.status(400).json({
        message: 'Engineers cannot update the severity of a closed incident.'
      });
    }

    const previous = incident.severity;
    incident.severity = severity;
    incident.history.push({
      action: 'severity_changed',
      message: `Priority changed from "${previous}" to "${severity}".`,
      by: req.user.name,
      at: new Date(),
    });

    await incident.save();

    const populated = await Incident.findById(id)
      .populate('service', 'name url status criticality')
      .populate('assignedTo', 'name email role');

    return res.json({ incident: populated });
  } catch (err) {
    return next(err);
  }
}

async function addNote(req, res, next) {
  try {
    const { id } = req.params;
    const { text } = req.body;

    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid incident ID.' });
    }
    if (!text || String(text).trim().length < 2) {
      return res.status(400).json({ message: 'Note cannot be empty.' });
    }

    const incident = await Incident.findById(id);
    if (!incident) {
      return res.status(404).json({ message: 'Incident not found.' });
    }
    if (!canAccessIncident(req.user, incident)) {
      return res.status(403).json({ message: 'You do not have permission to add notes here.' });
    } if (incident.status === 'Closed') {
      return res.status(400).json({
        message: 'Cannot add notes to a closed incident.'
      });
    }


    incident.notes.push({
      text: String(text).trim(),
      author: req.user._id,
      authorName: req.user.name,
      createdAt: new Date(),
    });
    incident.history.push({
      action: 'note_added',
      message: 'Investigation note added.',
      by: req.user.name,
      at: new Date(),
    });

    await incident.save();

    const populated = await Incident.findById(id)
      .populate('service', 'name url status criticality')
      .populate('assignedTo', 'name email role');

    return res.status(201).json({ incident: populated });
  } catch (err) {
    return next(err);
  }
}

async function updateResolution(req, res, next) {
  try {
    const { id } = req.params;
    const { resolution } = req.body;

    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid incident ID.' });
    }
    if (!resolution || String(resolution).trim().length < 4) {
      return res.status(400).json({ message: 'Please provide a brief resolution summary.' });
    }

    const incident = await Incident.findById(id);
    if (!incident) {
      return res.status(404).json({ message: 'Incident not found.' });
    }
    if (!canAccessIncident(req.user, incident)) {
      return res.status(403).json({ message: 'You do not have permission to resolve this incident.' });
    }
    if (incident.status === 'Closed') {
      return res.status(400).json({
        message: 'Cannot update resolution details for a closed incident.'
      });
    }
    incident.resolution = String(resolution).trim();
    incident.history.push({
      action: 'resolution_updated',
      message: 'Resolution details recorded.',
      by: req.user.name,
      at: new Date(),
    });

    await incident.save();

    const populated = await Incident.findById(id)
      .populate('service', 'name url status criticality')
      .populate('assignedTo', 'name email role');

    return res.json({ incident: populated });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listIncidents,
  getIncidentById,
  assignIncident,
  updateStatus,
  updateSeverity,
  addNote,
  updateResolution,
};
