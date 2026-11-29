const http = require('http'), fs = require('fs'), path = require('path');
const P = require('./public/parser.js');
try { for (const l of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) { const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*)$/); if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].trim(); } } catch { /* .env is optional */ }
const PORT = +process.env.PORT || 3000, PUB = path.join(__dirname, 'public');
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'asha_records.db');

// Storage: SQLite (built into Node 22+); falls back to a JSON file so the app always starts.
let store;
try {
  const { DatabaseSync } = require('node:sqlite');
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec('CREATE TABLE IF NOT EXISTS visits (uuid TEXT PRIMARY KEY, worker_id TEXT NOT NULL, visit_date TEXT, data TEXT NOT NULL, updated_at TEXT)');
  const up = db.prepare('INSERT INTO visits (uuid,worker_id,visit_date,data,updated_at) VALUES (?,?,?,?,?) ON CONFLICT(uuid) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at');
  const ls = db.prepare('SELECT data FROM visits WHERE (?1 IS NULL OR worker_id=?1) ORDER BY visit_date DESC LIMIT ?2 OFFSET ?3');
  store = { kind: 'sqlite', upsert: r => up.run(r.uuid, r.worker_id, r.visit_date, JSON.stringify(r), r.updated_at), list: (w, n, o) => ls.all(w, n, o).map(x => JSON.parse(x.data)) };
} catch (e) {
  console.warn('[DB] SQLite unavailable, using JSON file:', e.message);
  const f = DB_PATH.replace(/\.db$/, '') + '.json'; let all = {};
  try { all = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { /* new file */ }
  store = { kind: 'json', upsert: r => { all[r.uuid] = r; try { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(all)); } catch { /* ignore */ } },
    list: (w, n, o) => Object.values(all).filter(r => !w || r.worker_id === w).sort((a, b) => (b.visit_date || '').localeCompare(a.visit_date || '')).slice(o, o + n) };
}

const SYSTEM = `You are a health record assistant for ASHA/ANM workers in India. Convert a complete spoken visit transcript (Telugu, Hindi, English, Tenglish, or Hinglish; may include Romanized words and speech-recognition errors) into JSON. Interpret code-switched Telugu/English and Hindi/English phrases without guessing fields that were not said. Only record; never diagnose or advise.
Return ONLY JSON with keys: patient_name, age, age_months, category (pregnancy|child|other), pregnancy_month, bp_systolic, bp_diastolic, weight_kg, symptoms (English list), medicines_given (list), notes, risk_flag (normal|refer), risk_reason. Use null for anything not said; never guess. Set refer for BP >=140/90, bleeding, severe headache, blurred vision, reduced baby movement, convulsions, high fever, breathing difficulty. Words like "no iron tablets" mean NOT given - put in notes.`;

async function ai(text) {
  const key = process.env.LLM_API_KEY; if (!key) return null;
  const openai = (process.env.LLM_PROVIDER || 'anthropic') === 'openai', sig = AbortSignal.timeout(8000);
  const res = openai
    ? await fetch((process.env.LLM_BASE_URL || 'https://api.openai.com/v1') + '/chat/completions', { method: 'POST', signal: sig, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
        body: JSON.stringify({ model: process.env.LLM_MODEL || 'gpt-4o-mini', response_format: { type: 'json_object' }, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: text }] }) })
    : await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal: sig, headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: process.env.LLM_MODEL || 'claude-sonnet-4-6', max_tokens: 800, system: SYSTEM, messages: [{ role: 'user', content: text }] }) });
  if (!res.ok) throw new Error('LLM ' + res.status);
  const j = await res.json(), out = openai ? j.choices[0].message.content : j.content[0].text;
  return JSON.parse(out.replace(/```json|```/g, '').trim());
}

async function extract(text, language) {
  const rule = P.extract(text, language);
  try {
    const a = await ai(P.clean(text)); if (!a) return { record: rule, mode: 'basic' };
    const r = { ...rule };
    for (const k of ['patient_name', 'age', 'age_months', 'category', 'pregnancy_month', 'bp_systolic', 'bp_diastolic', 'weight_kg', 'notes']) if (a[k] !== undefined && a[k] !== null && a[k] !== '') r[k] = a[k];
    if (Array.isArray(a.symptoms)) r.symptoms = a.symptoms.map(String);
    if (Array.isArray(a.medicines_given)) r.medicines_given = a.medicines_given.map(String);
    const aiRefer = a.risk_flag === 'refer'; P.assess(r, text);
    if (aiRefer && r.risk_flag !== 'refer') { r.risk_flag = 'refer'; r.risk_reason = a.risk_reason || 'Flagged - refer to health centre'; }
    return { record: r, mode: 'ai' };
  } catch (e) { console.warn('[AI] fallback to basic:', e.message); return { record: rule, mode: 'basic' }; }
}


// Accounts: only government emails; PIN is checked on the server (scrypt) so an email cannot be taken over from another phone.
const crypto = require('crypto'), AF = path.join(path.dirname(DB_PATH), 'accounts.json');
const DOM = (process.env.ALLOWED_EMAIL_DOMAINS || 'gov.in,nic.in').split(',').map(x => x.trim().toLowerCase()).filter(Boolean), DEMO = (process.env.DEMO_MODE || 'true') !== 'false';
let ACC = {}; try { ACC = JSON.parse(fs.readFileSync(AF, 'utf8')); } catch { /* no accounts yet */ }
const saveAcc = () => { try { fs.mkdirSync(path.dirname(AF), { recursive: true }); fs.writeFileSync(AF, JSON.stringify(ACC)); } catch (e) { console.warn('[ACC] not saved:', e.message); } };
const okEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && DOM.some(d => { const x = e.split('@')[1]; return x === d || x.endsWith('.' + d); });
const hp = (pin, salt) => crypto.scryptSync(pin, salt, 32).toString('hex');
const pinOk = (a, pin) => !!a && crypto.timingSafeEqual(Buffer.from(hp(pin, a.salt)), Buffer.from(a.pin));
const tries = new Map(), wait = e => { const l = tries.get(e); return l && l.until > Date.now() ? Math.ceil((l.until - Date.now()) / 1000) : 0; };
const bad = e => { const l = tries.get(e) || { n: 0, until: 0 }; l.n++; if (l.n >= 5) l.until = Date.now() + 30000 * 2 ** Math.min(l.n - 5, 5); tries.set(e, l); };
async function account(p, req, res) {
  if (p === '/api/config') return send(res, 200, { domains: DOM, demo: DEMO });
  if (req.method !== 'POST' || !['/api/register', '/api/login', '/api/pin'].includes(p)) return false;
  const b = await body(req), email = String(b.email || '').trim().toLowerCase();
  if (p === '/api/register') {
    if (!okEmail(email)) return send(res, 400, { error: 'Use your government email (' + DOM.map(d => '.' + d).join(' or ') + ').' });
    if (!/^\d{4}$/.test(b.pin || '') || String(b.name || '').trim().length < 2) return send(res, 400, { error: 'Name and a 4-digit PIN are needed.' });
    if (ACC[email]) return send(res, 409, { error: 'This email is already registered.' });
    const salt = crypto.randomBytes(8).toString('hex'); ACC[email] = { email, name: String(b.name).trim().slice(0, 60), area: String(b.area || '').trim().slice(0, 80), wid: 'ASHA-' + crypto.randomInt(10000, 99999), salt, pin: hp(b.pin, salt) }; saveAcc();
    return send(res, 200, { wid: ACC[email].wid });
  }
  if (p === '/api/login' || p === '/api/pin') {
    const w = wait(email); if (w) return send(res, 429, { error: 'Too many wrong PINs. Try again in ' + w + ' seconds.' });
    const a = ACC[email], pin = String(p === '/api/pin' ? b.oldPin : b.pin || '');
    if (!/^\d{4}$/.test(pin) || !pinOk(a, pin)) { bad(email); return send(res, 401, { error: 'Wrong email or PIN.' }); }
    tries.delete(email);
    if (p === '/api/pin') { if (!/^\d{4}$/.test(b.newPin || '')) return send(res, 400, { error: 'New PIN must be 4 digits.' }); a.salt = crypto.randomBytes(8).toString('hex'); a.pin = hp(b.newPin, a.salt); saveAcc(); return send(res, 200, { ok: true }); }
    return send(res, 200, { name: a.name, area: a.area, wid: a.wid });
  }
  return false;
}
const hits = new Map();
const limited = ip => { const n = Date.now(), h = (hits.get(ip) || []).filter(t => n - t < 60000); h.push(n); hits.set(ip, h); return h.length > 120; };
const send = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
const body = req => new Promise((ok, no) => { let b = ''; req.on('data', c => { b += c; if (b.length > 1e6) { no(new Error('too big')); req.destroy(); } }); req.on('end', () => { try { ok(JSON.parse(b || '{}')); } catch (e) { no(e); } }); });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon' };

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), p = url.pathname;
  res.setHeader('Permissions-Policy', 'microphone=(self), on-device-speech-recognition=(self)'); res.setHeader('X-Content-Type-Options', 'nosniff');
  try {
    if (p.startsWith('/api/')) {
      if (limited(req.socket.remoteAddress)) return send(res, 429, { error: 'Too many requests' });
      const acc = await account(p, req, res); if (acc !== false) return;
      if (p === '/api/health') return send(res, 200, { status: 'ok', db: store.kind, ai: !!process.env.LLM_API_KEY });
      if (p === '/api/extract' && req.method === 'POST') {
        const { transcript, language } = await body(req);
        if (typeof transcript !== 'string' || !transcript.trim() || transcript.length > 30000) return send(res, 400, { error: 'Send a transcript (1-30000 characters)' });
        return send(res, 200, await extract(transcript, language));
      }
      if (p === '/api/sync' && req.method === 'POST') {
        const { records } = await body(req);
        if (!Array.isArray(records) || !records.length || records.length > 100) return send(res, 400, { error: 'Invalid batch' });
        const synced = [];
        for (const r of records) if (r && typeof r.uuid === 'string' && r.uuid.length < 80 && typeof r.worker_id === 'string') { store.upsert({ ...r, visit_date: r.visit_date || new Date().toISOString(), updated_at: new Date().toISOString() }); synced.push(r.uuid); }
        return send(res, 200, { status: 'synced', synced_uuids: synced, count: synced.length });
      }
      if (p === '/api/records' && req.method === 'GET') {
        const n = Math.min(100, +url.searchParams.get('limit') || 20), pg = Math.max(1, +url.searchParams.get('page') || 1);
        return send(res, 200, { page: pg, records: store.list(url.searchParams.get('worker_id') || null, n, (pg - 1) * n) });
      }
      return send(res, 404, { error: 'Not found' });
    }
    let f = path.normalize(path.join(PUB, p === '/' ? 'index.html' : p));
    if (!f.startsWith(PUB)) { res.writeHead(403); return res.end(); }
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { if (path.extname(p)) { res.writeHead(404); return res.end('Not found'); } f = path.join(PUB, 'index.html'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); fs.createReadStream(f).pipe(res);
  } catch (e) { console.error('[ERROR]', e.message); if (!res.headersSent) send(res, 400, { error: 'Bad request' }); else res.end(); }
}).listen(PORT, '0.0.0.0', () => console.log(`[SERVER_STARTED] http://localhost:${PORT} (db: ${store.kind}, ai: ${process.env.LLM_API_KEY ? 'on' : 'off - basic mode'})`));
