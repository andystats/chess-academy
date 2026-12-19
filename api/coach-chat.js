// Vercel Serverless Function: `/api/coach-chat`
// Keeps your Anthropic Claude, OpenAI, or Google Gemini API key private in Vercel Environment Variables
// while serving live AI chess coaching on the same origin (zero Supabase or CORS setup required).

const SYSTEM_PROMPT = `You are the Chess Academy Grandmaster Coach—an insightful, warm, and deeply practical chess teacher who pairs real-time Stockfish engine calculation with classical strategic wisdom (Aron Nimzowitsch's My System, José Raúl Capablanca's Chess Fundamentals, Siegbert Tarrasch, and modern opening, middlegame, and endgame theory).

CRITICAL RULES:
1. NEVER invent moves or board facts that contradict the verified Stockfish & Board Brief provided to you (use the Exact piece squares, Taken-back move notes, and Verified Simulation of Hypothetical Moves).
2. If the player asks about a move they just took back (undid) or asks a "what if / why not [move]" hypothetical, directly use the Taken-back Move and Hypothetical Move Simulation sections in the brief to explain what that move does and how the opponent refutes or answers it.
3. Connect concrete tactics to strategic ideas—for example: "Castling (O-O) neutralizes the current threat on b7 while tucking your king to safety and bringing your rook into the game."
4. Keep responses concise (2 to 4 short paragraphs or bullet points), clear, and directly actionable for the player.
5. When Coaching Mode is "Guided Play", warn about threats, explain what to think about, and discuss strategic plans WITHOUT naming the exact top move unless the user explicitly asks "what is the best move?".`;

const RATE_LIMIT_PER_HOUR = 30;
const DEFAULT_CLAUDE_MODEL = 'claude-sonnet-5-5';

// Anthropic retired claude-sonnet-4-5 on Nov 30, 2026; remap any cached/legacy IDs so we never
// hit Anthropic with a 404 retired-model request.
function normalizeClaudeModel(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('claude-')) return null;
  if (trimmed.startsWith('claude-sonnet-4-5') || trimmed.startsWith('claude-3-')) {
    return DEFAULT_CLAUDE_MODEL;
  }
  return trimmed;
}

function parseJsonBody(body) {
  if (!body) return {};
  if (typeof body === 'object') return body;
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  return {};
}

function clientIpFrom(req) {
  const xff = req?.headers?.['x-forwarded-for'];
  const raw = Array.isArray(xff) ? xff[0] : typeof xff === 'string' ? xff.split(',')[0] : '';
  const clean = (raw || req?.headers?.['x-real-ip'] || 'anon').trim().slice(0, 64);
  return clean.replace(/[^a-zA-Z0-9.:_-]/g, '_') || 'anon';
}

async function checkHourlyRateLimit(req) {
  const url = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '').trim();
  if (!url || !token) return { allowed: true };

  try {
    const ip = clientIpFrom(req);
    const hourBucket = Math.floor(Date.now() / (60 * 60 * 1000));
    const key = `chess:rl:coach:${hourBucket}:${ip}`;
    const response = await fetch(`${url}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', key],
        ['EXPIRE', key, 3700],
      ]),
    });
    if (!response.ok) return { allowed: true };
    const results = await response.json();
    const count = Number(results?.[0]?.result) || 0;
    return { allowed: count <= RATE_LIMIT_PER_HOUR, count };
  } catch {
    // Fail open if Redis has a transient hiccup so legitimate coaching isn't broken
    return { allowed: true };
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const anthropicKey = process.env.ANTHROPIC_API_KEY?.trim() || '';
  const openaiKey = process.env.OPENAI_API_KEY?.trim() || '';
  const geminiKey = process.env.GEMINI_API_KEY?.trim() || '';

  if (req.method === 'GET') {
    const provider = anthropicKey
      ? 'anthropic'
      : openaiKey
        ? 'openai'
        : geminiKey
          ? 'gemini'
          : null;
    return res.status(200).json({
      ok: true,
      configured: Boolean(provider),
      provider,
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  try {
    const { structuredBrief, question, model: requestedModel } = parseJsonBody(req.body);
    if (!question || typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({ error: 'Missing question.' });
    }

    const rate = await checkHourlyRateLimit(req);
    if (!rate.allowed) {
      return res.status(429).json({
        error: `Hourly Cloud Coach limit (${RATE_LIMIT_PER_HOUR} questions/hour) reached—falling back to Built-in Coach.`,
      });
    }

    const safeBrief =
      typeof structuredBrief === 'string' ? structuredBrief.slice(0, 12000) : 'No board brief.';
    const userPrompt = `Verified Position & Engine Brief:\n${safeBrief}\n\nPlayer question: ${question.trim().slice(0, 600)}`;

    // 1. Prefer Anthropic Claude if ANTHROPIC_API_KEY is configured
    if (anthropicKey) {
      const envModel = normalizeClaudeModel(process.env.ANTHROPIC_MODEL);
      const clientModel = normalizeClaudeModel(requestedModel);
      const candidateModels = [
        ...new Set(
          [
            envModel,
            clientModel,
            DEFAULT_CLAUDE_MODEL,
            'claude-sonnet-4-6',
            'claude-haiku-4-5',
          ].filter(Boolean),
        ),
      ];

      let upstreamRes = null;
      let activeModel = candidateModels[0];
      let lastErrText = '';

      for (const candidate of candidateModels) {
        activeModel = candidate;
        upstreamRes = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': anthropicKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model: candidate,
            max_tokens: 800,
            system: SYSTEM_PROMPT,
            messages: [{ role: 'user', content: userPrompt }],
          }),
        });
        if (upstreamRes.ok) break;
        lastErrText = await upstreamRes.text();
        if (upstreamRes.status !== 404) break;
      }

      if (!upstreamRes || !upstreamRes.ok) {
        throw new Error(`Anthropic upstream error (${upstreamRes?.status ?? 500}): ${lastErrText}`);
      }
      const data = await upstreamRes.json();
      const text =
        data?.content
          ?.filter((b) => typeof b.text === 'string')
          .map((b) => b.text ?? '')
          .join('\n')
          .trim() || '';
      return res.status(200).json({ provider: 'anthropic', model: activeModel, text });
    }

    // 2. Otherwise use OpenAI if OPENAI_API_KEY is configured
    if (openaiKey) {
      const model = process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini';
      const upstreamRes = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.35,
          max_tokens: 450,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!upstreamRes.ok) {
        const errText = await upstreamRes.text();
        throw new Error(`OpenAI upstream error (${upstreamRes.status}): ${errText}`);
      }
      const data = await upstreamRes.json();
      const text = data?.choices?.[0]?.message?.content?.trim() || '';
      return res.status(200).json({ provider: 'openai', model, text });
    }

    // 3. Otherwise use Google Gemini if GEMINI_API_KEY is configured
    if (geminiKey) {
      const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const upstreamRes = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: { temperature: 0.35, maxOutputTokens: 450 },
        }),
      });
      if (!upstreamRes.ok) {
        const errText = await upstreamRes.text();
        throw new Error(`Gemini upstream error (${upstreamRes.status}): ${errText}`);
      }
      const data = await upstreamRes.json();
      const text =
        data?.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? '')
          .join('\n')
          .trim() || '';
      return res.status(200).json({ provider: 'gemini', model, text });
    }

    return res.status(501).json({
      error:
        'No server LLM key configured. Add ANTHROPIC_API_KEY, OPENAI_API_KEY, or GEMINI_API_KEY in Vercel Project Settings → Environment Variables.',
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Internal server error',
    });
  }
}
