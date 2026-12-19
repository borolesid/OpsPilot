import React from 'react';
import { AlertTriangle, Sparkles } from 'lucide-react';

export default function AiAnalysisCard({ analysis, analyzing, onAnalyze }) {
  const isFallback = analysis?.source === 'fallback';

  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <div className="card-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sparkles size={17} style={{ color: isFallback ? '#fbbf24' : '#60a5fa' }} />
          <h3 className="card-title">AI Incident Analysis &amp; Troubleshooting</h3>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onAnalyze}
          disabled={analyzing}
        >
          <Sparkles size={14} />
          {analyzing ? 'Analyzing...' : analysis ? 'Re-analyze' : 'Analyze with AI'}
        </button>
      </div>

      {!analysis ? (
        <p className="muted" style={{ margin: 0 }}>
          Click <strong>Analyze with AI</strong> to send this incident&apos;s error message and
          recent failed health-check logs to the Gemini API for root-cause suggestions and a
          troubleshooting checklist. (If the API key is unavailable, OpsPilot will display clearly
          labeled rule-based fallback suggestions.)
        </p>
      ) : (
        <div>
          {isFallback ? (
            <div className="banner banner-warning" style={{ marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                <AlertTriangle size={16} style={{ marginTop: 2, flexShrink: 0 }} />
                <div>
                  <strong>Rule-Based Fallback Mode — NOT AI-Generated</strong>
                  <div style={{ fontSize: 12, marginTop: 2 }}>
                    {analysis.modelOrReason ||
                      'Gemini API is unavailable. Showing predefined troubleshooting rules.'}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="banner banner-info" style={{ marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sparkles size={15} />
                <span>
                  <strong>AI-Generated via Gemini</strong> ({analysis.modelOrReason})
                </span>
              </div>
              <span className="subtle">
                {new Date(analysis.analyzedAt).toLocaleTimeString()}
              </span>
            </div>
          )}

          {analysis.summary && (
            <div style={{ marginBottom: 14 }}>
              <div className="subtle" style={{ textTransform: 'uppercase', fontWeight: 600 }}>
                Summary
              </div>
              <p style={{ margin: '4px 0 0' }}>{analysis.summary}</p>
            </div>
          )}

          {analysis.possibleCauses?.length > 0 && (
            <>
              <div className="subtle" style={{ textTransform: 'uppercase', fontWeight: 600 }}>
                Possible Causes
              </div>
              <ul className="ai-section-list">
                {analysis.possibleCauses.map((c, idx) => (
                  <li key={idx}>{c}</li>
                ))}
              </ul>
            </>
          )}

          {analysis.troubleshootingSteps?.length > 0 && (
            <>
              <div className="subtle" style={{ textTransform: 'uppercase', fontWeight: 600 }}>
                Troubleshooting Steps
              </div>
              <ol className="ai-section-list">
                {analysis.troubleshootingSteps.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ol>
            </>
          )}

          {analysis.recommendedSolutions?.length > 0 && (
            <>
              <div className="subtle" style={{ textTransform: 'uppercase', fontWeight: 600 }}>
                Recommended Solutions
              </div>
              <ul className="ai-section-list" style={{ marginBottom: 0 }}>
                {analysis.recommendedSolutions.map((sol, idx) => (
                  <li key={idx}>{sol}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}
