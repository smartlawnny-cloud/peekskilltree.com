// Onboarding documents: log-in, locking and unlocking. Files are scrambled here in the browser before they're stored,
// so the storage never sees what's in them. No names, form details or passcodes belong in this file.
(() => {
const $ = i => document.getElementById(i), show = (i, v) => $(i).classList.toggle('hide', !v), API = document.body.dataset.api, IDLE = 20 * 60e3, PIECE = 900000;
const enc = new TextEncoder(), dec = new TextDecoder(), rnd = n => crypto.getRandomValues(new Uint8Array(n));
const VIEWS = ['wait', 'closed', 'lock', 'setup', 'home', 'get', 'sign'];
let role = null, token = null, key = null, salts = null, setup = null, home = null, blank = null, picked = null, last = Date.now(), pinged = 0, asking = null;

/* ---------- bytes and locking ---------- */
function b64(u) { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }
function un(s) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
const join = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; a.forEach(x => { o.set(x, i); i += x.length; }); return o; };
const aes = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
async function lock(raw, bytes, what) { const iv = rnd(12); return join(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(what) }, await aes(raw), bytes))); }
async function unlock(raw, u, what) { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12), additionalData: enc.encode(what) }, await aes(raw), u.subarray(12))); }
// passcode -> 64 bytes: the first half proves it to the storage, the second half unlocks the file key and never leaves this browser
async function stretch(pass, salt) { const k = await crypto.subtle.importKey('raw', enc.encode(pass.normalize('NFKC').trim()), 'PBKDF2', false, ['deriveBits']), b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, k, 512)); return { proof: b64(b.slice(0, 32)), wrap: b.slice(32) }; }
async function person(pass, who, fileKey) { const salt = rnd(16), s = await stretch(pass, salt); return { salt: b64(salt), proof: s.proof, wrapped: b64(await lock(s.wrap, fileKey, 'key|' + who)) }; }
async function fromCode(code) { const k = await crypto.subtle.importKey('raw', enc.encode(code), 'HKDF', false, ['deriveBits']), d = async info => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('onboarding-setup'), info: enc.encode(info) }, k, 256)); return { proof: b64(await d('proof')), key: await d('key') }; }
// a package is the details (names, parts, spots) followed by the PDF
const pack = (info, pdf) => { const j = enc.encode(JSON.stringify(info)), n = new Uint8Array(4); new DataView(n.buffer).setUint32(0, j.length); return join(n, j, pdf); };
const unpack = u => { const n = new DataView(u.buffer, u.byteOffset).getUint32(0); return { info: JSON.parse(dec.decode(u.subarray(4, 4 + n))), pdf: u.slice(4 + n) }; };

/* ---------- talking to the storage ---------- */
class Fail extends Error { constructor(msg, code, d) { super(msg); this.code = code; this.d = d || {}; } }
async function call(path, body, raw) {
  let r; try { r = await fetch(API + '/' + path, { method: 'POST', headers: { 'Content-Type': raw ? 'text/plain' : 'application/json', ...(token ? { 'X-Session': token } : {}) }, body: raw ? body : JSON.stringify(body || {}) }); } catch (e) { throw new Fail('No connection. Check your signal and try again.', 0); }
  if (path === 'get' && r.ok) return r.text(); let d = {}; try { d = await r.json(); } catch (e) {}
  if (!r.ok) throw new Fail(r.status === 429 ? 'Too many wrong tries. Try again in ' + (d.wait > 90 ? Math.ceil(d.wait / 60) + ' hours.' : d.wait + (d.wait === 1 ? ' minute.' : ' minutes.')) : (d.e || 'Something went wrong') + '.', r.status, d); return d;
}
// like call, but if the log-in has run out it asks for the passcode again and carries on, so nothing typed is lost
async function api(path, body, raw) { try { return await call(path, body, raw); } catch (e) { if (e.code !== 401 || !key || !role) throw e; await askAgain(); return call(path, body, raw); } }
async function fetchFile(f, k, what) { const t = []; for (let n = 0; n < f.pieces; n++) t.push(await api('get', { id: f.id, n })); let u; try { u = await unlock(k, un(t.join('')), what); } catch (e) { throw new Fail('The file arrived damaged. Try again.', 0); } return unpack(u); }
async function sendFile(kind, k, info, pdf) { const s = b64(await lock(k, pack(info, pdf), kind)), pieces = Math.ceil(s.length / PIECE), { id } = await api('start', { kind, pieces }); for (let n = 0; n < pieces; n++) await api('put?id=' + id + '&n=' + n, s.slice(n * PIECE, (n + 1) * PIECE), true); await api('finish', { id }); return id; }

/* ---------- screens ---------- */
function view(v) { VIEWS.forEach(x => show('v-' + x, x === v)); show('out', ['home', 'get'].includes(v)); show('foot', v !== 'sign'); $('h').textContent = v === 'sign' && blank ? 'Sign: ' + blank.info.name : 'Onboarding documents'; scrollTo(0, 0); }
function note(t, bad) { $('note').textContent = t || ''; $('note').className = 'note' + (t ? '' : ' hide') + (bad ? ' err' : ''); }
const when = t => new Date(t).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const pagesOf = p => p.from === p.to ? 'Page ' + p.from : 'Pages ' + p.from + ' to ' + p.to;
const el = (t, x, c) => { const e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; return e; };
async function busy(b, t, f) { const o = b.textContent; b.disabled = true; b.textContent = t; try { return await f(); } finally { b.disabled = false; b.textContent = o; } }
let libs = null; const loadLibs = () => libs || (libs = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'pdf.js?v=1'; s.onload = ok; s.onerror = () => { libs = null; s.remove(); no(new Fail('The signing tool didn’t load. Check your signal and try again.', 0)); }; document.body.append(s); }));
const weak = p => { p = p.normalize('NFKC').trim(); return p.length < 8 ? 'Use 8 characters or more.' : new Set(p.toLowerCase()).size < 4 || /^(password|passcode|qwerty|abcd|letmein|1234|2345|8765|9876)/i.test(p) || /^\d+$/.test(p) && p.length < 10 ? 'That one is too easy to guess. Try something longer, or mix in some letters.' : ''; };
function make() { const A = 'abcdefghjkmnpqrstuvwxyz23456789', c = []; while (c.length < 12) { const n = rnd(1)[0]; if (n < 248) c.push(A[n % 31]); } return [0, 4, 8].map(i => c.slice(i, i + 4).join('')).join('-'); }

async function start() {
  const m = /^#setup=([A-Z2-9]{20,40})$/.exec(location.hash);
  if (m) try { const c = await fromCode(m[1]); token = (await call('setup', { proof: c.proof })).token; const f = (await call('home')).file; if (!f) throw new Fail('The blank forms aren’t here yet.', 0); setup = { ...(await fetchFile(f, c.key, 'setup')), key: c.key }; $('p2l').textContent = setup.info.receiver ? setup.info.receiver + '’s' : 'The one you’ll give out'; return view('setup'); }
  catch (e) { token = null; if (e.code !== 410) { $('closedt').textContent = e.message; note(e.message, 1); return view('closed'); } history.replaceState(null, '', location.pathname); note('That set-up link was already used. Log in with your passcode.'); }
  try { const s = await call('state'); if (!s.set) return view('closed'); salts = s.salts; } catch (e) { $('closedt').textContent = e.message; return view('closed'); }
  view('lock');
}
$('p2m').onclick = () => { $('p2').value = make(); }; 
$('setf').onsubmit = async e => {
  e.preventDefault(); const a = $('p1').value, b = $('p2').value, m = $('setm'); m.textContent = '';
  const bad = weak(a) ? 'Yours: ' + weak(a) : a !== $('p1b').value ? 'Yours doesn’t match the second time. Type it again.' : weak(b) ? 'The other one: ' + weak(b) : a.trim() === b.trim() ? 'Use two different passcodes.' : ''; if (bad) { m.textContent = bad; return; }
  await busy($('setb'), 'Locking…', async () => { try {
    const k = rnd(32), id = await sendFile('blank', k, setup.info, setup.pdf), who = setup.info.receiver;
    await call('open', { blank: id, signer: await person(a, 'signer', k), receiver: await person(b, 'receiver', k) });
    history.replaceState(null, '', location.pathname); setup = null; token = null; ['p1', 'p1b', 'p2'].forEach(i => $(i).value = '');
    salts = (await call('state')).salts; await logIn('signer', a); give(who, b.trim()); await goHome(); note('Locked. Both passcodes are set.');
  } catch (x) { m.textContent = x.message; } });
};
function give(who, pass) { $('giveh').textContent = who ? 'For ' + who + ', once you’ve signed' : 'To give out, once you’ve signed'; $('g1').textContent = location.origin + location.pathname; $('g2').textContent = pass; show('give', 1); }
document.querySelectorAll('[data-c]').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText($(b.dataset.c).textContent); b.textContent = 'Copied'; } catch (e) { getSelection().selectAllChildren($(b.dataset.c)); b.textContent = 'Selected'; } setTimeout(() => b.textContent = 'Copy', 1800); });

async function logIn(r, pass) { const s = await stretch(pass, un(salts[r])), d = await call('login', { role: r, proof: s.proof }); key = await unlock(s.wrap, un(d.wrapped), 'key|' + r); token = d.token; role = r; last = pinged = Date.now(); }
const wrong = e => e.code === 401 ? 'That passcode isn’t right.' + (e.d.left != null && e.d.left < 4 ? ' ' + (e.d.left ? e.d.left + (e.d.left === 1 ? ' try' : ' tries') + ' left for now.' : 'That was the last try for now.') : '') : e.message;
document.querySelectorAll('input[name=role]').forEach(i => i.onchange = () => { $('user').value = i.value === 'signer' ? 'signing' : 'pick-up'; $('lockm').textContent = ''; $('pass').focus(); });
$('lockf').onsubmit = async e => {
  e.preventDefault(); const r = document.querySelector('input[name=role]:checked'), p = $('pass').value; $('lockm').textContent = ''; note();
  if (!r) { $('lockm').textContent = 'Pick one of the two first.'; return; } if (!p.trim()) { $('lockm').textContent = 'Enter the passcode.'; $('pass').focus(); return; }
  await busy($('lockb'), 'Checking…', async () => { try { salts = (await call('state')).salts || salts; await logIn(r.value, p); $('pass').value = ''; await (role === 'signer' ? goHome() : goGet()); } catch (x) { $('lockm').textContent = wrong(x); $('pass').select(); } });
};
function gone(msg) { if (msg) sessionStorage.setItem('said', msg); location.reload(); }
$('out').onclick = async () => { try { await call('logout'); } catch (e) {} gone(); };

/* ---------- the signer's side ---------- */
async function goHome() {
  home = await api('home'); if (home.blank && !blank) blank = await fetchFile(home.blank, key, 'blank'); const s = home.signed, n = home.downloads.length, who = blank && blank.info.receiver || 'the other side';
  $('tag').textContent = s ? 'Signed' : 'Ready to sign'; $('tag').classList.toggle('ok', !!s); $('hname').textContent = blank ? blank.info.name : 'No forms here'; $('hsub').textContent = s ? 'Signed and saved here ' + when(s.at) + '. ' + (n ? '' : 'It’s ready for ' + who + ' to pick up.') : 'Fill in your numbers, sign once, and it’s ready for ' + who + ' to pick up here.';
  $('hparts').textContent = ''; (blank ? blank.info.parts : []).forEach(p => { const li = el('li', p.name); li.append(el('small', pagesOf(p))); $('hparts').append(li); });
  show('got', s); $('got').textContent = n ? 'Opened with the pick-up passcode ' + (n > 1 ? n + (n > 9 ? ' times or more' : ' times') + ', last on ' : 'on ') + when(home.downloads[0]) + '.': 'Not opened with the pick-up passcode yet.';
  $('go').textContent = s ? 'Sign again' : 'Sign now'; $('go').classList.toggle('alt', !!s); show('go', blank); show('mine', s); show('downbox', s); $('cwr').textContent = blank && blank.info.receiver ? blank.info.receiver + '’s, for picking up' : 'The pick-up passcode'; view('home');
}
$('go').onclick = () => busy($('go'), 'Opening…', async () => { try { note(); await loadLibs(); $('signnote').textContent = blank.info.note || ''; view('sign'); await SIGN.open(blank.pdf.slice(), blank.info.name + '.pdf', blank.info.spots, save); } catch (e) { view('home'); note(e.message, 1); } });
async function save(pdf) { const { spots, note: _, ...info } = blank.info; await sendFile('signed', key, info, pdf); picked = null; setTimeout(async () => { SIGN.close(); try { await goHome(); note('Signed and saved to this page.'); } catch (e) { note('It’s saved, but this page didn’t refresh: ' + e.message, 1); view('home'); } }, 0); }
$('back').onclick = () => { if (SIGN.unsaved() && !confirm('Leave without saving? What you entered will be cleared.')) return; SIGN.close(); view('home'); };
$('mine').onclick = () => busy($('mine'), 'Getting it…', async () => { try { const f = await fetchFile(home.signed, key, 'signed'); hand(f.pdf, title(f.info)); } catch (e) { note(e.message, 1); } });
$('down').onclick = () => { if (confirm('Take the signed copy off this page?')) busy($('down'), 'Taking it down…', async () => { try { await api('takedown'); await goHome(); note('The signed copy is off this page.'); } catch (e) { note(e.message, 1); } }); };
$('chf').onsubmit = async e => {
  e.preventDefault(); const r = $('cw').value, p = $('cn').value, w = weak(p); $('chm').textContent = w; if (w) return;
  await busy($('chb'), 'Changing…', async () => { try { await api('passcode', { role: r, ...(await person(p, r, key)) }); salts = (await call('state')).salts; $('cn').value = ''; $('opt').open = false; if (r === 'receiver') give(blank && blank.info.receiver, p.trim()); note(r === 'receiver' ? 'Changed. The old one no longer works.' : 'Your passcode is changed.'); scrollTo(0, 0); } catch (x) { $('chm').textContent = x.message; } });
};

/* ---------- the pick-up side ---------- */
const title = i => [i.sender, i.name, 'signed'].filter(Boolean).join(' - ') + '.pdf';
function hand(bytes, name) { const u = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 120000); }
async function goGet() {
  home = await api('home'); const s = home.signed; $('glist').textContent = ''; $('gtag').textContent = s ? 'Signed' : 'Not signed yet'; $('gtag').classList.toggle('ok', !!s);
  if (!s) { $('gname').textContent = 'Nothing to pick up yet'; $('gsub').textContent = 'The signed copies will show here once they’re saved. Log in again later to check.'; return view('get'); }
  picked = await fetchFile(s, key, 'signed'); const i = picked.info, last = Math.max(...i.parts.map(p => p.to)); $('gname').textContent = (i.sender ? i.sender + ': ' : '') + i.name; $('gsub').textContent = 'Signed and saved here ' + when(s.at) + '.';
  const line = (name, sub, b, f) => { const d = el('div', null, 'get'), t = el('div'); t.append(el('b', name), el('small', sub)); const x = el('button', 'Download', b); x.type = 'button'; x.setAttribute('aria-label', 'Download ' + name); x.onclick = () => busy(x, 'Getting it…', async () => { try { await f(); note('Downloaded: ' + name + '.'); } catch (e) { note(e.message, 1); } }); d.append(t, x); $('glist').append(d); };
  line('Everything in one PDF', last + ' pages', '', async () => hand(picked.pdf, title(i)));
  if (i.parts.length > 1) i.parts.forEach(p => line(p.name, pagesOf(p), 'alt', async () => { await loadLibs(); const { PDFDocument } = PDFLib, a = await PDFDocument.load(picked.pdf), o = await PDFDocument.create(); (await o.copyPages(a, Array.from({ length: p.to - p.from + 1 }, (_, n) => p.from - 1 + n))).forEach(x => o.addPage(x)); hand(await o.save(), title({ sender: i.sender, name: p.name })); }));
  view('get');
}

/* ---------- locking up after a while ---------- */
['pointerdown', 'keydown', 'scroll'].forEach(t => addEventListener(t, () => { if (asking) return; const n = Date.now(); if (key && n - last > IDLE) return idle(); last = n; if (key && n - pinged > 4 * 60e3) { pinged = n; call('extend').catch(() => {}); } }, { passive: true, capture: true }));
function idle() { if (!key || asking) return; if (SIGN.unsaved()) askAgain().catch(() => {}); else gone('You were logged out after a while with nothing happening.'); }
setInterval(() => { if (key && Date.now() - last > IDLE) idle(); }, 15000); document.addEventListener('visibilitychange', () => { if (!document.hidden && key && Date.now() - last > IDLE) idle(); });
function askAgain() {
  if (asking) return asking.p; const a = asking = {}; a.p = new Promise(ok => a.ok = ok); show('again', 1); document.querySelectorAll('main,#bar,#sheet').forEach(x => x.inert = true); $('agp').value = ''; $('agm').textContent = ''; $('agp').focus(); return a.p;
}
$('agf').onsubmit = async e => { e.preventDefault(); $('agm').textContent = ''; await busy($('agb'), 'Checking…', async () => { try { salts = (await call('state')).salts || salts; await logIn(role, $('agp').value); $('agp').value = ''; show('again', 0); document.querySelectorAll('main,#bar,#sheet').forEach(x => x.inert = false); const a = asking; asking = null; a.ok(); } catch (x) { $('agm').textContent = wrong(x); $('agp').select(); } }); };
$('agx').onclick = () => { if (!SIGN.unsaved() || confirm('Log out? What you entered will be cleared.')) { SIGN.close(); gone(); } };

const said = sessionStorage.getItem('said'); if (said) { sessionStorage.removeItem('said'); note(said); }
addEventListener('hashchange', () => { if (/^#setup=/.test(location.hash) && !key) location.reload(); });
start();
})();
