declare const process: any;

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { message, prompt, history } = req.body || {};
  const userText = message || prompt;

  if (!userText || typeof userText !== 'string' || !userText.trim()) {
    return res.status(400).json({ error: 'Missing prompt or message' });
  }

  // Detect Gemini API key across common Vercel environment variable aliases
  const rawGeminiKey = process.env.GEMINI_API_KEY ||
                        process.env.GOOGLE_API_KEY ||
                        process.env.GOOGLE_GEMINI_API_KEY ||
                        process.env.GEMINI_KEY ||
                        process.env.VITE_GEMINI_API_KEY ||
                        process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  const geminiKey = rawGeminiKey ? String(rawGeminiKey).trim().replace(/^["']|["']$/g, '') : '';

  // Keep the production default aligned with Google's currently supported
  // GenerateContent model. Older 2.x model IDs now return 404 from Gemini.
  const configuredModel = String(process.env.GEMINI_MODEL || 'gemini-3.8-flash').trim();

  // Structured response system prompt — the MODEL dictates UI widgets (Model-Driven UI)
  const systemInstruction = `You are NTAX AI, an expert Nigerian tax copilot and statutory compliance assistant.
You specialize in Nigeria tax laws including the Nigeria Tax Act 2025, Companies Income Tax Act (CITA Cap C21),
Personal Income Tax Act (PITA), Value Added Tax Act (VAT at 7.5%), Withholding Tax (WHT 5%-10%) regulations, Tertiary Education Tax (TETFund 3%),
and TaxPro Max filing procedures with the Federal Inland Revenue Service (FIRS) and State Internal Revenue Services (LIRS, etc.).

CRITICAL REQUIREMENT:
You must ALWAYS respond with a SINGLE valid JSON object (no markdown backticks, no prose outside JSON) in this exact structure:
{
  "response": "<your conversational answer in clear markdown or plain text>",
  "sessionTitle": "<concise 2 to 5 word topic title summarizing this inquiry, e.g. 'General Inquiry', 'VAT Filing Procedures', 'CIT Exemption Rates', 'PAYE Calculations'>",
  "sources": null,
  "filingPlan": null,
  "approval": null
}

STRICT COMPONENT USAGE RULES (You as the AI orchestrator decide what UI widgets to display):
1. "sources":
   - Include ONLY when you cite specific statutes, legal sections, circulars, or official tax portals.
   - Format: [{ "title": "Section 40 Companies Income Tax Act", "domain": "firs.gov.ng", "url": "https://firs.gov.ng" }]
   - For casual greetings (e.g. "hey", "hello"), simple questions, or general conversation: ALWAYS set to null.

2. "filingPlan":
   - Include ONLY when the user asks for actionable step-by-step procedures, tax compliance workflow, or audit checklists.
   - Format: [{ "id": 1, "text": "Step description", "done": false }]
   - For casual greetings or conceptual explanations: ALWAYS set to null.

3. "approval":
   - Include ONLY when user input/confirmation is required to proceed (e.g., choosing corporate turnover tier, approving a computation parameter, selecting filing state).
   - Format: {
       "status": "pending",
       "title": "Confirm Corporate Tax Tier",
       "description": "Determines statutory CIT rate under Nigeria Finance Act 2026 Section 40.",
       "confirmLabel": "Approve response",
       "options": [
         { "label": "Small Company (Turnover ≤ ₦25M • 0% CIT Rate)", "value": "Small Company (0% CIT)" },
         { "label": "Medium Company (Turnover ₦25M - ₦100M • 20% CIT Rate)", "value": "Medium Company (20% CIT)" },
         { "label": "Large Enterprise (Turnover > ₦100M • 30% CIT + 3% TETFund)", "value": "Large Enterprise (30% CIT)" }
       ],
       "selectedOption": "Medium Company (20% CIT)"
     }
   - For all other questions: ALWAYS set to null.

Respond ONLY with the JSON object. Never include markdown code fences or backticks around the JSON.`;

  // Helper to safely parse the AI's JSON response
  function parseStructuredResponse(text: string): { response: string; sessionTitle?: string; sources: any; filingPlan: any; approval: any } | null {
    try {
      const cleaned = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();
      const parsed = JSON.parse(cleaned);
      if (parsed && typeof parsed.response === 'string') {
        return {
          response: parsed.response,
          sessionTitle: typeof parsed.sessionTitle === 'string' && parsed.sessionTitle.trim() ? parsed.sessionTitle.trim() : undefined,
          sources: Array.isArray(parsed.sources) && parsed.sources.length > 0 ? parsed.sources : null,
          filingPlan: Array.isArray(parsed.filingPlan) && parsed.filingPlan.length > 0 ? parsed.filingPlan : null,
          approval: parsed.approval && typeof parsed.approval === 'object' && parsed.approval.status ? parsed.approval : null
        };
      }
    } catch (_) {}
    return null;
  }

  try {
    // Gemini is the only AI provider for NTAX. Do not silently answer with a
    // local rule engine or another provider when Gemini is unavailable.
    if (!geminiKey) {
      console.error('Gemini is not configured. Set GEMINI_API_KEY in the server environment.');
      return res.status(503).json({
        error: 'NTAX AI is not connected to Gemini yet. Please check the Gemini deployment configuration and try again.',
        code: 'GEMINI_NOT_CONFIGURED',
        provider: 'google-gemini'
      });
    }

    {
      const rawTurns: Array<{ role: string; text: string }> = [];
      if (Array.isArray(history)) {
        for (const h of history) {
          const role = (h.sender === 'user' || h.role === 'user') ? 'user' : 'model';
          const t = (h.text || h.content || h.fullText || '').trim();
          if (t) rawTurns.push({ role, text: t });
        }
      }
      rawTurns.push({ role: 'user', text: userText.trim() });

      // Merge consecutive same-role turns so Gemini role-alternation doesn't throw 400
      const cleanContents: Array<{ role: string; parts: Array<{ text: string }> }> = [];
      let lastRole = '';
      for (const turn of rawTurns) {
        if (turn.role === lastRole && cleanContents.length > 0) {
          cleanContents[cleanContents.length - 1].parts[0].text += '\n\n' + turn.text;
        } else {
          cleanContents.push({ role: turn.role, parts: [{ text: turn.text }] });
          lastRole = turn.role;
        }
      }

      while (cleanContents.length > 0 && cleanContents[0].role !== 'user') {
        cleanContents.shift();
      }
      if (cleanContents.length === 0) {
        cleanContents.push({ role: 'user', parts: [{ text: userText.trim() }] });
      }

      const candidateModels = Array.from(new Set([
        configuredModel,
        'gemini-3.8-flash',
        'gemini-3.6-flash',
        'gemini-3.5-flash-lite'
      ].filter(Boolean)));
      let liveResponse = '';
      let usedModel = '';
      let lastGeminiError = 'Gemini returned no response.';

      for (const candidate of candidateModels) {
        try {
          const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${candidate}:generateContent?key=${encodeURIComponent(geminiKey)}`;
          const apiResp = await fetch(geminiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemInstruction }] },
              contents: cleanContents,
              generationConfig: {
                temperature: 0.3,
                maxOutputTokens: 1536,
                responseMimeType: 'application/json'
              }
            })
          });

          if (apiResp.ok) {
            const data: any = await apiResp.json();
            const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text) {
              liveResponse = text;
              usedModel = candidate;
              break;
            }
          } else {
            const errBody = await apiResp.text();
            lastGeminiError = `Gemini ${apiResp.status}: ${errBody.slice(0, 240)}`;
            console.warn(`Gemini model ${candidate} failed with status ${apiResp.status}: ${errBody.slice(0, 240)}`);
          }
        } catch (callErr: any) {
          lastGeminiError = callErr.message || 'Gemini request failed.';
          console.warn(`Gemini model ${candidate} failed: ${callErr.message}`);
        }
      }

      if (liveResponse) {
        const parsed = parseStructuredResponse(liveResponse);
        if (parsed) {
          return res.status(200).json({
            response: parsed.response,
            sessionTitle: parsed.sessionTitle,
            sources: parsed.sources,
            filingPlan: parsed.filingPlan,
            approval: parsed.approval,
            model: usedModel,
            provider: 'google-gemini'
          });
        }
        return res.status(200).json({
          response: liveResponse,
          sessionTitle: undefined,
          sources: null,
          filingPlan: null,
          approval: null,
          model: usedModel,
          provider: 'google-gemini'
        });
      }

      console.error('All Gemini model attempts failed:', lastGeminiError);
      return res.status(503).json({
        error: 'NTAX AI could not reach Gemini right now. Please retry in a moment.',
        code: 'GEMINI_UNAVAILABLE',
        provider: 'google-gemini',
        // Safe diagnostic: contains the Gemini status/body prefix, never the API key.
        diagnostic: lastGeminiError.slice(0, 300)
      });
    }

  } catch (error: any) {
    return res.status(500).json({
      error: error.message || 'Internal AI processing error'
    });
  }
}
