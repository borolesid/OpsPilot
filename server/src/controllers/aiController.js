const Incident = require('../models/Incident');
const HealthCheck = require('../models/HealthCheck');
const {
  analyzeIncidentWithAI,
  findSimilarIncidents,
  findMatchingArticles,
} = require('../services/aiService');
const { isValidObjectId } = require('../utils/validators');

async function analyzeIncident(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid incident ID.' });
    }

    const incident = await Incident.findById(id).populate('service', 'name url criticality');
    if (!incident) {
      return res.status(404).json({ message: 'Incident not found.' });
    }

    if (
      req.user.role !== 'admin' &&
      (!incident.assignedTo || incident.assignedTo.toString() !== req.user._id.toString())
    ) {
      return res.status(403).json({ message: 'You do not have access to this incident.' });
    }

    const recentChecks = await HealthCheck.find({
      service: incident.service?._id || incident.service,
      success: false,
    })
      .sort({ checkedAt: -1 })
      .limit(5)
      .lean();

    const [analysis, similarIncidents, matchingArticles] = await Promise.all([
      analyzeIncidentWithAI(incident, recentChecks),
      findSimilarIncidents(incident),
      findMatchingArticles(incident),
    ]);

    incident.aiAnalysis = analysis;
    incident.history.push({
      action: 'ai_analyzed',
      message:
        analysis.source === 'gemini'
          ? `AI troubleshooting analysis generated via Gemini (${analysis.modelOrReason}).`
          : `Rule-based fallback suggestions generated (${analysis.modelOrReason}).`,
      by: req.user.name,
      at: new Date(),
    });
    await incident.save();

    return res.json({
      aiAnalysis: analysis,
      similarIncidents,
      matchingArticles,
      history: incident.history,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { analyzeIncident };
