const axios = require('axios');
const Service = require('../models/Service');
const HealthCheck = require('../models/HealthCheck');
const { handleCheckResult } = require('./incidentDetector');

function formatAxiosError(err) {
  if (err.code === 'ECONNABORTED') {
    return `Request timed out (${err.message})`;
  }
  if (err.code === 'ECONNREFUSED') {
    return 'Connection refused (ECONNREFUSED)';
  }
  if (err.code === 'ENOTFOUND') {
    return 'DNS lookup failed — host not found (ENOTFOUND)';
  }
  if (err.code === 'ECONNRESET') {
    return 'Connection reset by remote server (ECONNRESET)';
  }
  if (err.code && err.code.includes('CERT')) {
    return `SSL/TLS certificate error (${err.code})`;
  }
  return err.message || 'Network error while reaching endpoint';
}

/**
 * Performs a real HTTP GET health check against a single Service document,
 * records the HealthCheck entry in MongoDB, and triggers incident detection.
 */
async function checkService(service) {
  const start = Date.now();
  let httpStatus = null;
  let success = false;
  let status = 'Offline';
  let errorMessage = null;

  try {
    const response = await axios.get(service.url, {
      timeout: service.timeoutMs || 5000,
      maxRedirects: 5,
      // Accept all HTTP codes so we can inspect 4xx/5xx cleanly instead of throwing
      validateStatus: () => true,
      headers: {
        'User-Agent': 'OpsPilot-HealthMonitor/1.0',
      },
    });

    const responseTimeMs = Date.now() - start;
    httpStatus = response.status;

    const isExpected = service.expectedStatus
      ? httpStatus === service.expectedStatus
      : httpStatus >= 200 && httpStatus < 400;

    if (isExpected) {
      success = true;
      status = responseTimeMs > (service.degradedThresholdMs || 1500) ? 'Degraded' : 'Online';
    } else {
      success = false;
      status = 'Offline';
      errorMessage = `Unexpected HTTP ${httpStatus}${response.statusText ? ` ${response.statusText}` : ''}`;
    }

    const checkRecord = await HealthCheck.create({
      service: service._id,
      status,
      httpStatus,
      responseTimeMs,
      success,
      errorMessage,
      checkedAt: new Date(),
    });

    const detection = await handleCheckResult(service, {
      status,
      httpStatus,
      responseTimeMs,
      success,
      errorMessage,
    });

    return {
      service,
      check: checkRecord,
      incidentAction: detection.incidentAction,
      incident: detection.incident,
    };
  } catch (err) {
    const responseTimeMs = Date.now() - start;
    errorMessage = formatAxiosError(err);

    const checkRecord = await HealthCheck.create({
      service: service._id,
      status: 'Offline',
      httpStatus: null,
      responseTimeMs,
      success: false,
      errorMessage,
      checkedAt: new Date(),
    });

    const detection = await handleCheckResult(service, {
      status: 'Offline',
      httpStatus: null,
      responseTimeMs,
      success: false,
      errorMessage,
    });

    return {
      service,
      check: checkRecord,
      incidentAction: detection.incidentAction,
      incident: detection.incident,
    };
  }
}

/**
 * Checks all enabled services whose configured interval has elapsed.
 */
async function runDueChecks() {
  const services = await Service.find({ monitoringEnabled: true });
  const now = Date.now();

  const dueServices = services.filter((svc) => {
    if (!svc.lastCheckedAt) return true;
    const elapsedMs = now - new Date(svc.lastCheckedAt).getTime();
    return elapsedMs >= (svc.checkIntervalSeconds || 60) * 1000;
  });

  if (!dueServices.length) return [];

  const results = await Promise.allSettled(dueServices.map((svc) => checkService(svc)));
  return results;
}

module.exports = { checkService, runDueChecks };
