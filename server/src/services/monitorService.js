const axios = require('axios');
const net = require('net');
const Service = require('../models/Service');
const HealthCheck = require('../models/HealthCheck');
const { handleCheckResult } = require('./incidentDetector');
const { validateServiceUrl } = require('../utils/validators');

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const MAX_REDIRECTS = 5;

function createPinnedLookup(hostname, addresses) {
  const resolved = addresses.map((address) => ({
    address,
    family: net.isIP(address),
  }));

  return (requestedHostname, options, callback) => {
    if (requestedHostname.toLowerCase() !== hostname.toLowerCase()) {
      const error = new Error('Request attempted to resolve an unexpected hostname.');
      error.code = 'ERR_UNSAFE_URL';
      callback(error);
      return;
    }

    if (options && options.all) {
      callback(null, resolved);
      return;
    }
    callback(null, resolved[0].address, resolved[0].family);
  };
}

async function getWithSafeRedirects(initialUrl, timeout) {
  let currentUrl = new URL(initialUrl);
  let redirectCount = 0;

  while (true) {
    const validation = await validateServiceUrl(currentUrl.toString());
    if (!validation.valid) {
      const error = new Error(`Unsafe monitor destination: ${validation.message}`);
      error.code = 'ERR_UNSAFE_URL';
      throw error;
    }

    const hostname = currentUrl.hostname.replace(/^\[|\]$/g, '');
    const response = await axios.get(currentUrl.toString(), {
      timeout,
      maxRedirects: 0,
      proxy: false,
      lookup: createPinnedLookup(hostname, validation.addresses),
      // Accept all HTTP codes so health status can inspect them.
      validateStatus: () => true,
      headers: {
        'User-Agent': 'OpsPilot-HealthMonitor/1.0',
      },
    });

    if (!REDIRECT_STATUSES.has(response.status) || !response.headers.location) {
      return response;
    }
    if (redirectCount >= MAX_REDIRECTS) {
      const error = new Error(`Too many redirects (maximum ${MAX_REDIRECTS}).`);
      error.code = 'ERR_TOO_MANY_REDIRECTS';
      throw error;
    }

    currentUrl = new URL(response.headers.location, currentUrl);
    redirectCount += 1;
  }
}

function formatAxiosError(err) {
  if (err.code === 'ERR_UNSAFE_URL' || err.code === 'ERR_TOO_MANY_REDIRECTS') {
    return err.message;
  }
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
    const response = await getWithSafeRedirects(service.url, service.timeoutMs || 5000);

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
