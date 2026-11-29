import { env, aiProvider, rateLimit, readBody, send } from './_lib.js';
// Model proxy: the page runs the tools over its own data; this route only adds the API key and forwards one round.
export const config = { maxDuration: 60 };
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  if (!rateLimit(req, 'chat', Number(env('CHAT_ROUNDS_PER_MINUTE') || 40))) return send(res, 429, { error: 'Rate limit reached. Try again in a minute.' });
  const b = await readBody(req);
  if (JSON.stringify(b).length > 600000) return send(res, 413, { error: 'Conversation too long; clear the chat.' });
  const provider = aiProvider();
  try {
    if (provider === 'anthropic' && b.provider === 'anthropic') {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': env('ANTHROPIC_API_KEY'), 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: env('ANTHROPIC_MODEL') || 'claude-sonnet-5-5', max_tokens: 4096, system: String(b.system || ''), messages: b.messages, tools: b.tools }),
      });
      const j = await r.json(); return send(res, r.status, j);
    }
    if (provider === 'gemini' && b.provider === 'gemini') {
      const model = env('GEMINI_MODEL') || 'gemini-2.5-flash';
      const body = b.body || {};
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env('GEMINI_API_KEY') },
        body: JSON.stringify({ systemInstruction: body.systemInstruction, contents: body.contents, tools: body.tools }),
      });
      const j = await r.json(); return send(res, r.status, j);
    }
    return send(res, 400, { error: 'No AI provider configured on the server (set ANTHROPIC_API_KEY or GEMINI_API_KEY).' });
  } catch (e) { return send(res, 502, { error: 'Model call failed: ' + (e.message || e) }); }
}
