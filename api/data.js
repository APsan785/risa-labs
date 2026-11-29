import { env, supa, rateLimit, readBody, send } from './_lib.js';
// Shared store: one Supabase table gc_docs(coll, id, data jsonb). The service-role key stays on the server.
const COLLS = ['deals', 'invoices', 'tasks', 'campaigns', 'team', 'config', 'log'];
const ID = /^[A-Za-z0-9_.:-]{1,64}$/;
export default async function handler(req, res) {
  if (!env('SUPABASE_URL') || !env('SUPABASE_SERVICE_ROLE_KEY')) return send(res, 503, { error: 'Shared database not configured' });
  try {
    if (req.method === 'GET') {
      if (!rateLimit(req, 'read', 120)) return send(res, 429, { error: 'Too many requests' });
      const r = await supa('gc_docs?select=coll,id,data&limit=20000');
      const rows = await r.json(); if (!r.ok) return send(res, 502, { error: rows.message || 'Supabase read failed' });
      return send(res, 200, { rows });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'GET or POST only' });
    const b = await readBody(req);
    if (b.action === 'put') {
      if (!rateLimit(req, 'write', 120)) return send(res, 429, { error: 'Too many saves; wait a minute' });
      if (!COLLS.includes(b.coll) || !ID.test(String(b.id || ''))) return send(res, 400, { error: 'Bad collection or id' });
      if (b.data === null) {
        const r = await supa(`gc_docs?coll=eq.${b.coll}&id=eq.${encodeURIComponent(b.id)}`, { method: 'DELETE' });
        return r.ok ? send(res, 200, { ok: true }) : send(res, 502, { error: 'Delete failed' });
      }
      if (typeof b.data !== 'object' || JSON.stringify(b.data).length > 20000) return send(res, 400, { error: 'Document missing or too large' });
      const r = await supa('gc_docs?on_conflict=coll,id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify([{ coll: b.coll, id: b.id, data: b.data, updated_at: new Date().toISOString() }]) });
      return r.ok ? send(res, 200, { ok: true }) : send(res, 502, { error: 'Save failed: ' + (await r.text()).slice(0, 200) });
    }
    if (b.action === 'seed') {
      if (!rateLimit(req, 'seed', 3)) return send(res, 429, { error: 'Too many resets' });
      const cnt = await supa('gc_docs?select=id&coll=eq.deals&limit=1'); const has = (await cnt.json()).length > 0;
      const token = env('RESET_TOKEN'); if (has && token && b.token !== token) return send(res, 403, { error: 'Reset token required' });
      const docs = (Array.isArray(b.docs) ? b.docs : []).filter(d => COLLS.includes(d.coll) && ID.test(String(d.id)) && d.data && typeof d.data === 'object');
      if (!docs.length || docs.length > 5000) return send(res, 400, { error: 'No valid documents' });
      const del = await supa('gc_docs?coll=not.is.null', { method: 'DELETE' }); if (!del.ok) return send(res, 502, { error: 'Clear failed' });
      for (let i = 0; i < docs.length; i += 500) {
        const r = await supa('gc_docs', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(docs.slice(i, i + 500).map(d => ({ coll: d.coll, id: d.id, data: d.data }))) });
        if (!r.ok) return send(res, 502, { error: 'Seed failed: ' + (await r.text()).slice(0, 200) });
      }
      return send(res, 200, { ok: true, count: docs.length });
    }
    return send(res, 400, { error: 'Unknown action' });
  } catch (e) { return send(res, 500, { error: String(e.message || e) }); }
}
