// Shared helpers for the API routes (files starting with _ are not routes on Vercel).
const buckets = new Map();
export function rateLimit(req, key, perMinute) {
  // Best-effort per-instance limiter: enough to stop casual abuse of a public demo.
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'anon').split(',')[0].trim();
  const k = key + ':' + ip, now = Date.now();
  const b = buckets.get(k) || { start: now, n: 0 };
  if (now - b.start > 60000) { b.start = now; b.n = 0; }
  b.n++; buckets.set(k, b);
  return b.n <= perMinute;
}
export function env(name) { const v = process.env[name]; return v && String(v).trim() ? String(v).trim() : null; }
export function aiProvider() {
  const pref = (env('AI_PROVIDER') || '').toLowerCase();
  if (pref === 'gemini' && env('GEMINI_API_KEY')) return 'gemini';
  if (env('ANTHROPIC_API_KEY')) return 'anthropic';
  if (env('GEMINI_API_KEY')) return 'gemini';
  return null;
}
export function supa(path, init = {}) {
  const url = env('SUPABASE_URL').replace(/\/$/, '') + '/rest/v1/' + path;
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  return fetch(url, { ...init, headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', ...(init.headers || {}) } });
}
export async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
  const chunks = []; for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { return {}; }
}
export function send(res, status, obj) { res.statusCode = status; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(obj)); }
