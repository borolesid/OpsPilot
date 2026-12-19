const axios = require('axios');
const Incident = require('../models/Incident');
const KnowledgeArticle = require('../models/KnowledgeArticle');
const { buildFallbackAnalysis } = require('../utils/fallbackRules');

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'have', 'been', 'was',
  'are', 'not', 'error', 'failed', 'check', 'health', 'service', 'endpoint',
  'http', 'unexpected', 'request', 'consecutive', 'failures', 'offline', 'status',
]);

function extractKeywords(incident) {
  const raw = `${incident.title || ''} ${incident.errorMessage || ''} ${incident.httpStatus || ''} ${incident.description || ''}`;
  const tokens = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));

  return [...new Set(tokens)].slice(0, 12);
}

/**
 * Find up to 3 resolved/closed historical incidents similar to the current one.
 */
async function findSimilarIncidents(incident) {
  const orConditions = [{ service: incident.service?._id || incident.service }];
  if (incident.httpStatus) {
    orConditions.push({ httpStatus: incident.httpStatus });
  }

  const similar = await Incident.find({
    _id: { $ne: incident._id },
    status: { $in: ['Resolved', 'Closed'] },
    $or: orConditions,
  })
    .populate('service', 'name')
    .sort({ resolvedAt: -1, createdAt: -1 })
    .limit(3)
    .select('incidentCode title severity httpStatus errorMessage resolution resolvedAt service isDemoData');

  return similar;
}

/**
 * Match starter or custom knowledge-base articles using extracted error keywords.
 */
async function findMatchingArticles(incident) {
  const keywords = extractKeywords(incident);
  if (!keywords.length) {
    return KnowledgeArticle.find().sort({ createdAt: -1 }).limit(3);
  }

  const exactMatches = await KnowledgeArticle.find({
    tags: { $in: keywords },
  }).limit(3);

  if (exactMatches.length > 0) return exactMatches;

  return KnowledgeArticle.find({
    $or: keywords.slice(0, 5).map((kw) => ({
      title: { $regex: kw, $options: 'i' },
    })),
  }).limit(3);
}

function parseJsonResponse(text) {
  const cleaned = text
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

/**
 * Analyze an incident using the Gemini REST API. Falls back cleanly to clearly
 * labeled rule-based suggestions if the API key is missing or the call fails.
 */
async function analyzeIncidentWithAI(incident, recentChecks = []) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const model = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();

  if (!apiKey) {
    return buildFallbackAnalysis(
      incident,
      'GEMINI_API_KEY is not configured in server/.env'
    );
  }

  const logsSummary = recentChecks.length
    ? recentChecks
        .map(
          (c) =>
            `- [${new Date(c.checkedAt).toISOString()}] status=${c.status} http=${c.httpStatus ?? 'N/A'} latency=${c.responseTimeMs}ms error=${c.errorMessage || 'none'}`
        )
        .join('\n')
    : 'No recent health-check logs available.';

  const prompt = [
    'You are an experienced Site Reliability Engineer (SRE) helping triage an IT operations incident.',
    'Analyze the incident details below and respond ONLY with a valid JSON object matching this exact schema:',
    '{',
    '  "summary": "2-3 sentence concise root-cause overview",',
    '  "possibleCauses": ["cause 1", "cause 2", "cause 3"],',
    '  "troubleshootingSteps": ["step 1", "step 2", "step 3", "step 4"],',
    '  "recommendedSolutions": ["solution 1", "solution 2", "solution 3"]',
    '}',
    '',
    `Service: ${incident.service?.name || 'Unknown Service'} (${incident.service?.url || 'N/A'})`,
    `Criticality: ${incident.service?.criticality || 'medium'}`,
    `Incident: ${incident.incidentCode} - ${incident.title}`,
    `Severity: ${incident.severity}`,
    `HTTP Status: ${incident.httpStatus ?? 'N/A'}`,
    `Error Message: ${incident.errorMessage || 'None provided'}`,
    `Description: ${incident.description || 'None provided'}`,
    `Occurrences: ${incident.occurrenceCount}`,
    'Recent Health-Check Logs:',
    logsSummary,
  ].join('\n');

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;

    const response = await axios.post(
      endpoint,
      {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json',
        },
      },
      {
        timeout: 15000,
        headers: {
          'Content-Type': 'application/json',
          // Pass API key in header rather than URL query string so it never leaks into logs
          'x-goog-api-key': apiKey,
        },
      }
    );

    const candidateText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!candidateText) {
      throw new Error('Empty response received from Gemini API');
    }

    const parsed = parseJsonResponse(candidateText);
    const toStringArray = (arr) =>
      Array.isArray(arr) ? arr.map((item) => String(item).trim()).filter(Boolean).slice(0, 6) : [];

    return {
      source: 'gemini',
      label: 'AI-Generated via Gemini',
      modelOrReason: model,
      summary: String(parsed.summary || '').trim() || 'AI analysis completed.',
      possibleCauses: toStringArray(parsed.possibleCauses),
      troubleshootingSteps: toStringArray(parsed.troubleshootingSteps),
      recommendedSolutions: toStringArray(parsed.recommendedSolutions),
      analyzedAt: new Date(),
    };
  } catch (err) {
    const status = err.response?.status;
    const reason = status
      ? `Gemini API returned HTTP ${status} — using fallback suggestions`
      : `Gemini API unavailable (${err.code || err.message}) — using fallback suggestions`;
    console.warn('[AI Analysis]', reason);
    return buildFallbackAnalysis(incident, reason);
  }
}

module.exports = {
  analyzeIncidentWithAI,
  findSimilarIncidents,
  findMatchingArticles,
};
