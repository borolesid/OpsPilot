/**
 * Optional seed script (`npm run seed`).
 * Creates:
 *  - 1 Admin account
 *  - 2 Engineer accounts
 *  - Starter Knowledge Base articles (tagged isDemoData: true)
 *
 * Safe to run multiple times (idempotent — skips existing emails/titles).
 * Does NOT insert fake live incidents or fake analytics statistics.
 */
const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4']);
require('dotenv').config();
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const KnowledgeArticle = require('../models/KnowledgeArticle');

const SALT_ROUNDS = 10;

const STARTER_ARTICLES = [
  {
    title: 'Troubleshooting HTTP 502 / 503 / 504 Gateway Errors',
    category: 'HTTP 5xx',
    tags: ['502', '503', '504', 'gateway', 'unavailable', 'upstream', 'nginx'],
    content:
      '1. Confirm whether the upstream application container or server process is running.\n' +
      '2. Inspect reverse-proxy (Nginx/load balancer) logs for upstream timeouts or connection resets.\n' +
      '3. Check database connection pool saturation and memory/CPU usage.\n' +
      '4. Restart unresponsive workers or roll back the latest deployment if the outage followed a release.',
  },
  {
    title: 'Diagnosing HTTP 500 Internal Server Errors',
    category: 'HTTP 5xx',
    tags: ['500', 'internal', 'exception', 'crash', 'stack'],
    content:
      '1. Review backend stack traces captured at the exact timestamp of the failure.\n' +
      '2. Check for missing environment variables or expired third-party API credentials.\n' +
      '3. Verify database query compatibility and recent schema migrations.\n' +
      '4. Add defensive validation and structured logging around the failing route.',
  },
  {
    title: 'Fixing Request Timeout & High Latency Incidents',
    category: 'Performance',
    tags: ['timeout', 'econnaborted', 'slow', 'latency', 'degraded'],
    content:
      '1. Measure DNS, TCP connect, TLS handshake, and response timing using curl.\n' +
      '2. Inspect slow database queries and add missing indexes where appropriate.\n' +
      '3. Check external API dependencies for throttling or slow responses.\n' +
      '4. Consider caching hot read endpoints and tuning OpsPilot timeout thresholds.',
  },
  {
    title: 'Resolving ECONNREFUSED Connection Refused Errors',
    category: 'Network',
    tags: ['econnrefused', 'refused', 'port', 'connection', 'down'],
    content:
      '1. Verify the target service process is running and listening on the expected port.\n' +
      '2. Ensure containerized services bind to 0.0.0.0 instead of only 127.0.0.1.\n' +
      '3. Confirm firewall rules and security groups permit inbound requests on the port.\n' +
      '4. Review startup logs for fatal boot errors.',
  },
  {
    title: 'Resolving DNS Lookup Failures (ENOTFOUND)',
    category: 'DNS',
    tags: ['enotfound', 'dns', 'hostname', 'domain', 'resolve'],
    content:
      '1. Double-check the registered service URL for typos.\n' +
      '2. Run nslookup or dig to confirm A/CNAME records resolve properly.\n' +
      '3. Check domain registration expiry and DNS provider status pages.\n' +
      '4. Wait for TTL propagation after recent DNS record changes.',
  },
  {
    title: 'Fixing HTTP 404 Not Found on Health Endpoints',
    category: 'Routing',
    tags: ['404', 'notfound', 'route', 'path', 'missing'],
    content:
      '1. Confirm the endpoint URL path matches the deployed application router.\n' +
      '2. Check whether an API version prefix (e.g., /api/v1/health) was recently introduced.\n' +
      '3. Verify reverse-proxy rewrite rules are not stripping the health-check path.\n' +
      '4. Update the monitored URL in OpsPilot if the route moved permanently.',
  },
];

async function upsertUser({ name, email, password, role }) {
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    console.log(`- User already exists (skipped): ${email}`);
    return existing;
  }
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const created = await User.create({
    name,
    email: email.toLowerCase(),
    passwordHash,
    role,
  });
  console.log(`+ Created ${role}: ${email}`);
  return created;
}

async function runSeed() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const engineerPassword = process.env.SEED_ENGINEER_PASSWORD;

  if (!adminEmail || !adminPassword || !engineerPassword) {
    console.error(
      'Seed failed: set SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, and SEED_ENGINEER_PASSWORD before running the seed script.'
    );
    process.exitCode = 1;
    return;
  }

  try {
    await connectDB();

    const admin = await upsertUser({
      name: 'OpsPilot Admin',
      email: adminEmail,
      password: adminPassword,
      role: 'admin',
    });

    await upsertUser({
      name: 'Ravi Kumar',
      email: 'ravi.engineer@opspilot.local',
      password: engineerPassword,
      role: 'engineer',
    });

    await upsertUser({
      name: 'Ananya Sharma',
      email: 'ananya.engineer@opspilot.local',
      password: engineerPassword,
      role: 'engineer',
    });

    for (const art of STARTER_ARTICLES) {
      const exists = await KnowledgeArticle.findOne({ title: art.title });
      if (exists) {
        console.log(`- KB article already exists (skipped): ${art.title}`);
        continue;
      }
      await KnowledgeArticle.create({
        ...art,
        createdBy: admin._id,
        isDemoData: true,
      });
      console.log(`+ Created starter KB article: ${art.title}`);
    }

    console.log('\nSeed complete! No fake live incidents or fake metrics were added.');
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
}

runSeed();
