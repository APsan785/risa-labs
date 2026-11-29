import { env, aiProvider, send } from './_lib.js';
// Tells the page which server features exist. Never returns secrets.
export default function handler(req, res) {
  const ai = aiProvider();
  send(res, 200, {
    db: !!(env('SUPABASE_URL') && env('SUPABASE_SERVICE_ROLE_KEY')),
    ai,
    model: ai === 'anthropic' ? (env('ANTHROPIC_MODEL') || 'claude-sonnet-5-5') : ai === 'gemini' ? (env('GEMINI_MODEL') || 'gemini-2.5-flash') : null,
  });
}
