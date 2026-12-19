/**
 * Predefined rule-based troubleshooting suggestions used ONLY when the Gemini API
 * is unavailable or unconfigured. Responses are always explicitly labeled as
 * fallback suggestions and never presented as AI-generated output.
 */
function buildFallbackAnalysis(incident, reason) {
  const text = `${incident.errorMessage || ''} ${incident.description || ''} ${incident.httpStatus || ''}`.toLowerCase();

  let profile = {
    summary:
      'The endpoint failed automated health checks. Review server availability, network reachability, and application logs to isolate the failure.',
    possibleCauses: [
      'Application service crashed or is undergoing an unplanned restart.',
      'Upstream dependency (database, cache, or external API) is unavailable.',
      'Recent deployment introduced a configuration error or unhandled exception.',
    ],
    troubleshootingSteps: [
      'Verify the endpoint directly using curl or a browser to confirm the current error response.',
      'Inspect recent application and reverse-proxy logs around the incident creation timestamp.',
      'Check CPU, memory, and disk utilization on the host or container platform.',
      'Confirm whether any recent code deployment or environment variable change occurred.',
    ],
    recommendedSolutions: [
      'Restart the affected service instance if it is unresponsive and monitor recovery.',
      'Roll back the most recent deployment if failures started immediately after release.',
      'Add readiness checks and automated alerts for dependent services.',
    ],
  };

  if (/\b(502|503|504)\b/.test(text) || text.includes('gateway') || text.includes('service unavailable')) {
    profile = {
      summary: `HTTP ${incident.httpStatus || '5xx'} indicates the server or upstream gateway is temporarily unavailable or overloaded.`,
      possibleCauses: [
        'Backend application process crashed or is restarting during deployment.',
        'Reverse proxy (Nginx/load balancer) cannot reach the upstream app container.',
        'Traffic spike, thread exhaustion, or database connection pool saturation.',
      ],
      troubleshootingSteps: [
        'Check upstream app container/service status and health endpoints.',
        'Review Nginx/load-balancer error logs for upstream connection failures.',
        'Check active database connections and slow query logs.',
        'Re-test the endpoint once upstream processes report healthy.',
      ],
      recommendedSolutions: [
        'Restart unhealthy worker instances or scale up replicas if CPU/memory is maxed.',
        'Increase connection pool limits or optimize blocking queries.',
        'Configure graceful shutdown and zero-downtime rolling deployments.',
      ],
    };
  } else if (/\b500\b/.test(text) || text.includes('internal server error')) {
    profile = {
      summary: 'HTTP 500 indicates an unhandled server-side exception occurred while processing the health-check request.',
      possibleCauses: [
        'Unhandled runtime exception or missing null check in the endpoint handler.',
        'Missing or invalid environment variable or expired API credential.',
        'Database query failure or schema mismatch after a recent change.',
      ],
      troubleshootingSteps: [
        'Inspect server stack traces generated around the incident timestamp.',
        'Verify required environment variables and database connectivity.',
        'Reproduce the GET request against the failing route in staging or locally.',
      ],
      recommendedSolutions: [
        'Fix the root exception or roll back the offending release.',
        'Add defensive input validation and structured error logging.',
        'Keep the health endpoint lightweight with explicit dependency checks.',
      ],
    };
  } else if (/\b404\b/.test(text) || text.includes('not found')) {
    profile = {
      summary: 'HTTP 404 indicates the monitored URL path no longer exists or routing configuration changed.',
      possibleCauses: [
        'Health-check endpoint path was renamed or removed in a recent deployment.',
        'Incorrect URL registered in OpsPilot monitoring settings.',
        'Reverse-proxy route prefix mismatch.',
      ],
      troubleshootingSteps: [
        'Verify the registered service URL for typos or missing path prefixes.',
        'Confirm the route is mounted in the backend router configuration.',
        'Check if the site expects a different HTTP status code or redirect.',
      ],
      recommendedSolutions: [
        'Update the monitored URL in OpsPilot or restore the health route on the service.',
        'Version API routes carefully so monitoring endpoints remain stable.',
      ],
    };
  } else if (text.includes('timeout') || text.includes('econnaborted')) {
    profile = {
      summary: 'The endpoint failed to respond before the configured timeout threshold elapsed.',
      possibleCauses: [
        'Slow database query, lock contention, or unresponsive third-party dependency.',
        'Server CPU saturation or memory garbage-collection pauses.',
        'Network latency or firewall packet dropping between monitor and target.',
      ],
      troubleshootingSteps: [
        'Run a timed curl request to inspect DNS, connect, TLS, and time-to-first-byte.',
        'Inspect application APM metrics or slow-request logs.',
        'Verify whether the timeout threshold in OpsPilot is appropriate for this service.',
      ],
      recommendedSolutions: [
        'Optimize slow queries, add caching, or offload heavy work to background queues.',
        'Add strict timeouts and circuit breakers for external API calls.',
        'Tune service latency thresholds if the endpoint is legitimately slow.',
      ],
    };
  } else if (text.includes('econnrefused') || text.includes('connection refused')) {
    profile = {
      summary: 'Connection was actively refused — nothing is listening on the target host and port.',
      possibleCauses: [
        'Target server process is stopped or crashed on startup.',
        'Service is bound to the wrong port or only listening on localhost/127.0.0.1.',
        'Firewall or security group is blocking inbound traffic on that port.',
      ],
      troubleshootingSteps: [
        'Confirm the service process is running and inspect startup logs.',
        'Verify the configured port matches the process listening port.',
        'Check firewall rules and container port mappings.',
      ],
      recommendedSolutions: [
        'Start/restart the service and ensure a process manager (e.g., systemd/PM2) auto-restarts crashes.',
        'Fix bind address (0.0.0.0 inside containers) and port mappings.',
      ],
    };
  } else if (text.includes('enotfound') || text.includes('dns')) {
    profile = {
      summary: 'DNS resolution failed — the hostname could not be resolved to an IP address.',
      possibleCauses: [
        'Typo in the registered domain name.',
        'Expired domain registration or missing/misconfigured DNS A/CNAME record.',
        'Local DNS resolver outage.',
      ],
      troubleshootingSteps: [
        'Verify the hostname spelling in the Service settings.',
        'Run nslookup or dig against the domain to check DNS propagation.',
        'Verify domain registrar and DNS provider status.',
      ],
      recommendedSolutions: [
        'Correct the domain URL or restore the missing DNS record.',
        'Enable auto-renewal on domain registrations to prevent accidental expiry.',
      ],
    };
  }

  return {
    source: 'fallback',
    label: 'Rule-Based Fallback (Not AI-Generated)',
    modelOrReason: reason || 'Gemini API unavailable',
    summary: profile.summary,
    possibleCauses: profile.possibleCauses,
    troubleshootingSteps: profile.troubleshootingSteps,
    recommendedSolutions: profile.recommendedSolutions,
    analyzedAt: new Date(),
  };
}

module.exports = { buildFallbackAnalysis };
