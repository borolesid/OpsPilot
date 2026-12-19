const Service = require('../models/Service');
const HealthCheck = require('../models/HealthCheck');
const Incident = require('../models/Incident');

function parseRange(range) {
  const now = new Date();
  if (range === '24h') {
    return { key: '24h', since: new Date(now.getTime() - 24 * 60 * 60 * 1000) };
  }
  if (range === '30d') {
    return { key: '30d', since: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) };
  }
  return { key: '7d', since: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) };
}

async function getOverview(req, res, next) {
  try {
    const { key, since } = parseRange(req.query.range);

    const [
      serviceCounts,
      incidentCounts,
      healthAgg,
      mttrAgg,
    ] = await Promise.all([
      Service.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Incident.aggregate([
        { $match: { createdAt: { $gte: since } } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            active: {
              $sum: { $cond: [{ $in: ['$status', ['Open', 'In Progress']] }, 1, 0] },
            },
            resolved: {
              $sum: { $cond: [{ $in: ['$status', ['Resolved', 'Closed']] }, 1, 0] },
            },
            criticalActive: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $in: ['$status', ['Open', 'In Progress']] },
                      { $eq: ['$severity', 'Critical'] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
      HealthCheck.aggregate([
        { $match: { checkedAt: { $gte: since } } },
        {
          $group: {
            _id: null,
            totalChecks: { $sum: 1 },
            successfulChecks: { $sum: { $cond: ['$success', 1, 0] } },
            avgResponseTimeMs: { $avg: '$responseTimeMs' },
          },
        },
      ]),
      Incident.aggregate([
        {
          $match: {
            status: { $in: ['Resolved', 'Closed'] },
            resolvedAt: { $ne: null },
            createdAt: { $gte: since },
          },
        },
        {
          $project: {
            resolutionMinutes: {
              $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 60000],
            },
          },
        },
        { $group: { _id: null, avgMinutes: { $avg: '$resolutionMinutes' } } },
      ]),
    ]);

    const statusMap = { Online: 0, Degraded: 0, Offline: 0, Unknown: 0 };
    let totalServices = 0;
    for (const row of serviceCounts) {
      statusMap[row._id] = row.count;
      totalServices += row.count;
    }

    const inc = incidentCounts[0] || { total: 0, active: 0, resolved: 0, criticalActive: 0 };
    const hc = healthAgg[0] || { totalChecks: 0, successfulChecks: 0, avgResponseTimeMs: null };
    const availabilityPercent =
      hc.totalChecks > 0
        ? Number(((hc.successfulChecks / hc.totalChecks) * 100).toFixed(2))
        : null;

    const avgResolutionTimeMinutes =
      mttrAgg[0]?.avgMinutes !== undefined ? Math.round(mttrAgg[0].avgMinutes) : null;

    return res.json({
      range: key,
      totalServices,
      onlineServices: statusMap.Online,
      degradedServices: statusMap.Degraded,
      offlineServices: statusMap.Offline,
      unknownServices: statusMap.Unknown,
      totalIncidents: inc.total,
      activeIncidents: inc.active,
      resolvedIncidents: inc.resolved,
      criticalActiveIncidents: inc.criticalActive,
      totalChecks: hc.totalChecks,
      availabilityPercent,
      avgResponseTimeMs: hc.avgResponseTimeMs !== null ? Math.round(hc.avgResponseTimeMs) : null,
      avgResolutionTimeMinutes,
    });
  } catch (err) {
    return next(err);
  }
}

async function getTrends(req, res, next) {
  try {
    const { key, since } = parseRange(req.query.range);

    const [dailyIncidents, bySeverity, byStatus, failingServices, responseTrend] =
      await Promise.all([
        Incident.aggregate([
          { $match: { createdAt: { $gte: since } } },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
              incidents: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
          { $project: { _id: 0, date: '$_id', incidents: 1 } },
        ]),
        Incident.aggregate([
          { $match: { createdAt: { $gte: since } } },
          { $group: { _id: '$severity', count: { $sum: 1 } } },
          { $project: { _id: 0, name: '$_id', value: '$count' } },
        ]),
        Incident.aggregate([
          { $match: { createdAt: { $gte: since } } },
          { $group: { _id: '$status', count: { $sum: 1 } } },
          { $project: { _id: 0, name: '$_id', value: '$count' } },
        ]),
        Incident.aggregate([
          { $match: { createdAt: { $gte: since } } },
          { $group: { _id: '$service', incidents: { $sum: 1 } } },
          { $sort: { incidents: -1 } },
          { $limit: 6 },
          {
            $lookup: {
              from: 'services',
              localField: '_id',
              foreignField: '_id',
              as: 'serviceDoc',
            },
          },
          { $unwind: { path: '$serviceDoc', preserveNullAndEmptyArrays: true } },
          {
            $project: {
              _id: 0,
              serviceName: { $ifNull: ['$serviceDoc.name', 'Deleted Service'] },
              incidents: 1,
            },
          },
        ]),
        HealthCheck.aggregate([
          { $match: { checkedAt: { $gte: since } } },
          {
            $group: {
              _id: {
                $dateToString: {
                  format: key === '24h' ? '%H:00' : '%Y-%m-%d',
                  date: '$checkedAt',
                },
              },
              avgResponseTimeMs: { $avg: '$responseTimeMs' },
            },
          },
          { $sort: { _id: 1 } },
          {
            $project: {
              _id: 0,
              label: '$_id',
              avgResponseTimeMs: { $round: ['$avgResponseTimeMs', 0] },
            },
          },
        ]),
      ]);

    return res.json({
      range: key,
      dailyIncidents,
      bySeverity,
      byStatus,
      failingServices,
      responseTrend,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getOverview, getTrends };
