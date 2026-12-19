const Service = require('../models/Service');
const HealthCheck = require('../models/HealthCheck');
const Incident = require('../models/Incident');
const { checkService } = require('../services/monitorService');
const { validateServiceUrl, isValidObjectId, sanitizeNumber } = require('../utils/validators');

async function listServices(req, res, next) {
  try {
    const { search = '', status = '', criticality = '' } = req.query;
    const filter = {};

    if (search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      filter.$or = [{ name: rx }, { url: rx }];
    }
    if (['Online', 'Degraded', 'Offline', 'Unknown'].includes(status)) {
      filter.status = status;
    }
    if (['critical', 'high', 'medium', 'low'].includes(criticality)) {
      filter.criticality = criticality;
    }

    const [services, stats, activeIncidentCounts] = await Promise.all([
      Service.find(filter).sort({ createdAt: -1 }).lean(),
      HealthCheck.aggregate([
        {
          $group: {
            _id: '$service',
            totalChecks: { $sum: 1 },
            successfulChecks: { $sum: { $cond: ['$success', 1, 0] } },
            avgResponseTimeMs: { $avg: '$responseTimeMs' },
          },
        },
      ]),
      Incident.aggregate([
        { $match: { status: { $in: ['Open', 'In Progress'] } } },
        { $group: { _id: '$service', count: { $sum: 1 } } },
      ]),
    ]);

    const statsMap = new Map(stats.map((s) => [s._id.toString(), s]));
    const incidentMap = new Map(activeIncidentCounts.map((i) => [i._id.toString(), i.count]));

    const enriched = services.map((svc) => {
      const st = statsMap.get(svc._id.toString());
      const uptimePercent =
        st && st.totalChecks > 0
          ? Number(((st.successfulChecks / st.totalChecks) * 100).toFixed(2))
          : null;

      return {
        ...svc,
        totalChecks: st ? st.totalChecks : 0,
        uptimePercent,
        avgResponseTimeMs: st ? Math.round(st.avgResponseTimeMs) : null,
        activeIncidents: incidentMap.get(svc._id.toString()) || 0,
      };
    });

    return res.json({ services: enriched });
  } catch (err) {
    return next(err);
  }
}

async function getServiceById(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid service ID.' });
    }

    const service = await Service.findById(id).lean();
    if (!service) {
      return res.status(404).json({ message: 'Service not found.' });
    }

    const [agg, recentIncidents] = await Promise.all([
      HealthCheck.aggregate([
        { $match: { service: service._id } },
        {
          $group: {
            _id: null,
            totalChecks: { $sum: 1 },
            successfulChecks: { $sum: { $cond: ['$success', 1, 0] } },
            avgResponseTimeMs: { $avg: '$responseTimeMs' },
          },
        },
      ]),
      Incident.find({ service: service._id })
        .populate('assignedTo', 'name email')
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
    ]);

    const summary = agg[0] || { totalChecks: 0, successfulChecks: 0, avgResponseTimeMs: null };
    const uptimePercent =
      summary.totalChecks > 0
        ? Number(((summary.successfulChecks / summary.totalChecks) * 100).toFixed(2))
        : null;

    return res.json({
      service: {
        ...service,
        totalChecks: summary.totalChecks,
        uptimePercent,
        avgResponseTimeMs:
          summary.avgResponseTimeMs !== null ? Math.round(summary.avgResponseTimeMs) : null,
      },
      recentIncidents,
    });
  } catch (err) {
    return next(err);
  }
}

async function createService(req, res, next) {
  try {
    const {
      name,
      url,
      description = '',
      criticality = 'medium',
      expectedStatus = null,
      checkIntervalSeconds = 60,
      timeoutMs = 5000,
      degradedThresholdMs = 1500,
      failureThreshold = process.env.DEFAULT_FAILURE_THRESHOLD || 3,
      monitoringEnabled = true,
    } = req.body;

    if (!name || name.trim().length < 2) {
      return res.status(400).json({ message: 'Service name must be at least 2 characters.' });
    }
    const urlValidation = await validateServiceUrl(url);
    if (!urlValidation.valid) {
      return res.status(400).json({ message: urlValidation.message });
    }

    const parsedExpected =
      expectedStatus === null || expectedStatus === '' || expectedStatus === undefined
        ? null
        : sanitizeNumber(expectedStatus, 200, 100, 599);

    const service = await Service.create({
      name: name.trim(),
      url: url.trim(),
      description: String(description || '').trim(),
      criticality: ['critical', 'high', 'medium', 'low'].includes(criticality)
        ? criticality
        : 'medium',
      expectedStatus: parsedExpected,
      checkIntervalSeconds: sanitizeNumber(checkIntervalSeconds, 60, 15, 3600),
      timeoutMs: sanitizeNumber(timeoutMs, 5000, 1000, 30000),
      degradedThresholdMs: sanitizeNumber(degradedThresholdMs, 1500, 100, 30000),
      failureThreshold: sanitizeNumber(failureThreshold, 3, 1, 20),
      monitoringEnabled: Boolean(monitoringEnabled),
      createdBy: req.user._id,
    });

    return res.status(201).json({ service });
  } catch (err) {
    return next(err);
  }
}

async function updateService(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid service ID.' });
    }

    const service = await Service.findById(id);
    if (!service) {
      return res.status(404).json({ message: 'Service not found.' });
    }

    const {
      name,
      url,
      description,
      criticality,
      expectedStatus,
      checkIntervalSeconds,
      timeoutMs,
      degradedThresholdMs,
      failureThreshold,
      monitoringEnabled,
    } = req.body;

    if (name !== undefined) {
      if (String(name).trim().length < 2) {
        return res.status(400).json({ message: 'Service name must be at least 2 characters.' });
      }
      service.name = String(name).trim();
    }
    if (url !== undefined) {
      const urlValidation = await validateServiceUrl(url);
      if (!urlValidation.valid) {
        return res.status(400).json({ message: urlValidation.message });
      }
      service.url = String(url).trim();
    }
    if (description !== undefined) service.description = String(description).trim();
    if (['critical', 'high', 'medium', 'low'].includes(criticality)) {
      service.criticality = criticality;
    }
    if (expectedStatus !== undefined) {
      service.expectedStatus =
        expectedStatus === null || expectedStatus === ''
          ? null
          : sanitizeNumber(expectedStatus, 200, 100, 599);
    }
    if (checkIntervalSeconds !== undefined) {
      service.checkIntervalSeconds = sanitizeNumber(checkIntervalSeconds, 60, 15, 3600);
    }
    if (timeoutMs !== undefined) {
      service.timeoutMs = sanitizeNumber(timeoutMs, 5000, 1000, 30000);
    }
    if (degradedThresholdMs !== undefined) {
      service.degradedThresholdMs = sanitizeNumber(degradedThresholdMs, 1500, 100, 30000);
    }
    if (failureThreshold !== undefined) {
      service.failureThreshold = sanitizeNumber(failureThreshold, 3, 1, 20);
    }
    if (monitoringEnabled !== undefined) {
      service.monitoringEnabled = Boolean(monitoringEnabled);
    }

    await service.save();
    return res.json({ service });
  } catch (err) {
    return next(err);
  }
}

async function toggleService(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid service ID.' });
    }

    const service = await Service.findById(id);
    if (!service) {
      return res.status(404).json({ message: 'Service not found.' });
    }

    service.monitoringEnabled = !service.monitoringEnabled;
    await service.save();

    return res.json({ service });
  } catch (err) {
    return next(err);
  }
}

async function deleteService(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid service ID.' });
    }

    const service = await Service.findByIdAndDelete(id);
    if (!service) {
      return res.status(404).json({ message: 'Service not found.' });
    }

    await HealthCheck.deleteMany({ service: service._id });
    return res.json({ message: `Deleted service "${service.name}" and its check history.` });
  } catch (err) {
    return next(err);
  }
}

async function getServiceChecks(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid service ID.' });
    }

    const limit = sanitizeNumber(req.query.limit, 40, 5, 200);
    const checks = await HealthCheck.find({ service: id })
      .sort({ checkedAt: -1 })
      .limit(limit)
      .lean();

    return res.json({ checks });
  } catch (err) {
    return next(err);
  }
}

async function checkNow(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid service ID.' });
    }

    const service = await Service.findById(id);
    if (!service) {
      return res.status(404).json({ message: 'Service not found.' });
    }

    const result = await checkService(service);
    return res.json({
      service: result.service,
      check: result.check,
      incidentAction: result.incidentAction,
      incidentId: result.incident ? result.incident._id : null,
      incidentCode: result.incident ? result.incident.incidentCode : null,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listServices,
  getServiceById,
  createService,
  updateService,
  toggleService,
  deleteService,
  getServiceChecks,
  checkNow,
};
