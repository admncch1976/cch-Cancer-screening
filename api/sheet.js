// Vercel serverless function: browser -> /api/sheet -> Google Apps Script -> Google Sheet
// Env vars (Vercel > Settings > Environment Variables):
//   APPS_SCRIPT_URL  the Apps Script web app URL ending in /exec
//   SCRIPT_SECRET    same secret as CONFIG.SECRET in Code.gs
//   ACCESS_CODE      (optional) if set, staff must enter this code to use the app

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const need = process.env.ACCESS_CODE;
  if (need && req.headers['x-access-code'] !== need) {
    return res.status(401).json({ error: 'Access code required', auth: true });
  }

  const url = process.env.APPS_SCRIPT_URL, secret = process.env.SCRIPT_SECRET;
  if (!url || !secret) {
    return res.status(500).json({ error: 'Server not configured: set APPS_SCRIPT_URL and SCRIPT_SECRET in Vercel.' });
  }

  let body = req.body || {};
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  if (body.action === 'ping') return res.status(200).json({ ok: true });
  if (!['list', 'get', 'save', 'doctors', 'saveDoctor'].includes(body.action)) return res.status(400).json({ error: 'Unknown action' });

  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({}, body, { secret })),
      redirect: 'follow'
    });
    const text = await r.text();
    let json;
    try { json = JSON.parse(text); } catch (e) {
      return res.status(502).json({ error: 'Google Sheet service returned an unexpected reply. Check the Apps Script deployment ("Anyone" access, latest version).' });
    }
    if (json.error === 'Unauthorised') {
      return res.status(502).json({ error: 'The Google script rejected the secret. SCRIPT_SECRET in Vercel must exactly match SECRET in Code.gs, and Code.gs must be re-deployed (Deploy > Manage deployments > Edit > New version).' });
    }
    if (json.error === 'Unknown action') {
      return res.status(502).json({ error: 'Your Google script is an OLD version. Paste the latest Code.gs into Apps Script, then Deploy > Manage deployments > Edit > New version.' });
    }
    return res.status(json.error ? 400 : 200).json(json);
  } catch (e) {
    return res.status(502).json({ error: 'Could not reach Google Sheet service: ' + e.message });
  }
};
