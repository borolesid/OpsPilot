const Incident = require('../models/Incident');
const { notifyAdmins, notifyUser } = require('./notificationService');

/**
 * Determine incident severity using clear, predictable IT ops rules.
 */
function determineSeverity(service, checkResult) {
  const criticality = service.criticality || 'medium';
  const httpStatus = checkResult.httpStatus;

  if (criticality === 'critical') return 'Critical';
  if (criticality === 'high') return 'High';
  if (criticality === 'medium' && httpStatus && httpStatus >= 500) return 'High';
  if (criticality === 'medium') return 'Medium';
  return 'Low';
}

async function generateIncidentCode() {
  for (let i = 0; i < 5; i += 1) {
    const randomPart = Math.floor(1000 + Math.random() * 9000);
    const code = `INC-${randomPart}`;
    const exists = await Incident.exists({ incidentCode: code });
    if (!exists) return code;
  }
  return `INC-${Date.now().toString().slice(-6)}`;
}

/**
 * Updates service status based on the latest check, prevents duplicate incidents,
 * creates a new incident after consecutive failures reach the threshold, and
 * records automatic recovery when an Offline service comes back up.
 */
async function handleCheckResult(service, checkResult) {
  const now = new Date();
  let incidentAction = 'none';
  let incidentDoc = null;

  const wasOffline = service.status === 'Offline';

  service.lastCheckedAt = now;
  service.lastResponseTimeMs = checkResult.responseTimeMs;
  service.lastHttpStatus = checkResult.httpStatus;
  service.lastErrorMessage = checkResult.errorMessage;

  if (checkResult.success) {
    service.consecutiveFailures = 0;
    service.status = checkResult.status; // 'Online' or 'Degraded'
    await service.save();

    // Detect automatic recovery
    if (wasOffline) {
      const activeIncident = await Incident.findOne({
        service: service._id,
        status: { $in: ['Open', 'In Progress'] },
      });

      if (activeIncident) {
        activeIncident.serviceRecovered = true;
        activeIncident.recoveredAt = now;
        activeIncident.history.push({
          action: 'service_recovered',
          message: `Service automatically recovered (${checkResult.status}, ${checkResult.responseTimeMs} ms). Please verify and record resolution.`,
          by: 'System Monitor',
          at: now,
        });
        await activeIncident.save();
        incidentDoc = activeIncident;
        incidentAction = 'recovered';

        const alertPayload = {
          type: 'service_recovered',
          severity: 'Info',
          title: `Recovered: ${service.name}`,
          message: `${service.name} is back ${checkResult.status} (${checkResult.responseTimeMs} ms). Incident ${activeIncident.incidentCode} is flagged as recovered.`,
          relatedIncident: activeIncident._id,
          relatedService: service._id,
        };

        await notifyAdmins(alertPayload);
        if (activeIncident.assignedTo) {
          await notifyUser({ recipient: activeIncident.assignedTo, ...alertPayload });
        }
      }
    }

    return { incidentAction, incident: incidentDoc };
  }

  // Handle failure
  service.consecutiveFailures += 1;

  if (service.consecutiveFailures < service.failureThreshold) {
    // Keep previous non-offline status until threshold is crossed to avoid flapping
    await service.save();
    return { incidentAction: 'failure_counted', incident: null };
  }

  // Failure threshold reached -> mark Offline
  service.status = 'Offline';
  await service.save();

  // Deduplication: check for an already active incident for this service
  const existingIncident = await Incident.findOne({
    service: service._id,
    status: { $in: ['Open', 'In Progress'] },
  });

  if (existingIncident) {
    const previouslyRecovered = existingIncident.serviceRecovered;
    existingIncident.occurrenceCount += 1;
    existingIncident.lastDetectedAt = now;
    existingIncident.errorMessage = checkResult.errorMessage || existingIncident.errorMessage;
    existingIncident.httpStatus = checkResult.httpStatus;
    existingIncident.serviceRecovered = false;

    if (previouslyRecovered || existingIncident.occurrenceCount % 5 === 0) {
      existingIncident.history.push({
        action: 'failure_repeated',
        message: previouslyRecovered
          ? `Service failed again after earlier recovery: ${checkResult.errorMessage}`
          : `Ongoing outage confirmed (${existingIncident.occurrenceCount} failed checks recorded).`,
        by: 'System Monitor',
        at: now,
      });
    }

    await existingIncident.save();
    return { incidentAction: 'deduplicated', incident: existingIncident };
  }

  // Create a brand new incident
  const severity = determineSeverity(service, checkResult);
  const incidentCode = await generateIncidentCode();

  const newIncident = await Incident.create({
    incidentCode,
    service: service._id,
    title: `${service.name} is offline`,
    description: `Automated monitor detected ${service.consecutiveFailures} consecutive health-check failures for ${service.url}.`,
    errorMessage: checkResult.errorMessage || 'Endpoint health check failed',
    httpStatus: checkResult.httpStatus,
    severity,
    status: 'Open',
    occurrenceCount: service.consecutiveFailures,
    lastDetectedAt: now,
    history: [
      {
        action: 'incident_created',
        message: `Auto-created with ${severity} severity after ${service.consecutiveFailures} consecutive failures. Last error: ${checkResult.errorMessage}`,
        by: 'System Monitor',
        at: now,
      },
    ],
  });

  await notifyAdmins({
    type: severity === 'Critical' ? 'critical_alert' : 'incident_created',
    severity,
    title: `${severity === 'Critical' ? 'CRITICAL: ' : ''}${incidentCode} — ${service.name} down`,
    message: `${service.name} failed ${service.consecutiveFailures} consecutive checks (${checkResult.errorMessage}).`,
    relatedIncident: newIncident._id,
    relatedService: service._id,
  });

  return { incidentAction: 'created', incident: newIncident };
}

module.exports = { handleCheckResult, determineSeverity };
