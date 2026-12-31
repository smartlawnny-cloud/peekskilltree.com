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
const lastDay = (t, o) => new Date(t - 1).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'America/New_York', ...o });
const pagesOf = p => p.from === p.to ? 'Page ' + p.from : 'Pages ' + p.from + ' to ' + p.to;
const cap = t => t[0].toUpperCase() + t.slice(1);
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
  home = await api('home'); if (home.blank && !blank) blank = await fetchFile(home.blank, key, 'blank'); const s = home.signed, n = home.downloads.length, off = home.gone, who = blank && blank.info.receiver || 'the other side';
  $('tag').textContent = s ? 'Signed' : off ? 'Off the page' : 'Ready to sign'; $('tag').classList.toggle('ok', !!s); $('hname').textContent = blank ? blank.info.name : 'No forms here'; $('hsub').textContent = s ? 'Signed and saved here ' + when(s.at) + '. ' + (n ? '' : 'It’s ready for ' + who + ' to pick up.') : off ? (off.what === 'confirmed' ? cap(who) + ' confirmed having the signed forms ' + when(off.at) + ', so' : 'The 7 days are up, so') + ' the signed copy is off this page.' : 'Fill in your numbers, sign once, and it’s ready for ' + who + ' to pick up here.';
  $('hparts').textContent = ''; (blank ? blank.info.parts : []).forEach(p => { const li = el('li', p.name); li.append(el('small', pagesOf(p))); $('hparts').append(li); });
  show('keep', s); if (s) { $('keept').textContent = 'The signed copy comes off this page after ' + lastDay(s.until, { weekday: 'long' }) + ', or sooner if ' + who + ' confirms having it.'; }
  show('got', s); $('got').textContent = n ? 'Opened with the pick-up passcode ' + (n > 1 ? n + (n > 9 ? ' times or more' : ' times') + ', last on ' : 'on ') + when(home.downloads[0]) + '.': 'Not opened with the pick-up passcode yet.';
  $('go').textContent = s || off ? 'Sign again' : 'Sign now'; $('go').classList.toggle('alt', !!(s || off)); show('go', blank); show('mine', s); show('downbox', s); $('cwr').textContent = blank && blank.info.receiver ? blank.info.receiver + '’s, for picking up' : 'The pick-up passcode'; drawPapers(); $('psub').textContent = who + ' can download each one as soon as you add it.'; view('home');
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

/* ---------- other papers: certificates the signer adds, picked up with the forms ---------- */
const PAPERS = [['extra1', 'General liability insurance'], ['extra2', 'Auto insurance'], ['extra3', 'Workers’ comp insurance']], day = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
let slot = null;
function drawPapers() {
  show('papers', home.extras); $('plist').textContent = ''; if (!home.extras) return;
  PAPERS.forEach(([kind, name]) => {
    const f = home.extras.find(x => x.kind === kind), d = el('div', null, 'get'), t = el('div'), a = el('div', null, 'acts'), add = el('button', f ? 'Replace' : 'Add PDF', 'alt'); t.append(el('b', name), el('small', f ? 'Added ' + day(f.at) : 'Not added yet'));
    add.type = 'button'; add.setAttribute('aria-label', (f ? 'Replace ' : 'Add ') + name); add.onclick = () => { slot = { kind, name, b: add }; $('pfile').value = ''; $('pfile').click(); }; a.append(add);
    if (f) { const x = el('button', 'Remove', 'alt red'); x.type = 'button'; x.setAttribute('aria-label', 'Remove ' + name); x.onclick = () => { if (confirm('Remove ' + name + '?')) busy(x, 'Removing…', async () => { try { await api('remove', { kind }); home = await api('home'); drawPapers(); note('Removed: ' + name + '.'); } catch (e) { note(e.message, 1); } }); }; a.append(x); }
    d.append(t, a); $('plist').append(d);
  });
}
$('pfile').onchange = () => {
  const f = $('pfile').files[0], s = slot; if (!f || !s) return;
  busy(s.b, 'Adding…', async () => { try {
    note(); if (f.size > 8e6) throw new Fail('That file is over 8 MB. Pick a smaller PDF.', 0); await loadLibs(); const raw = new Uint8Array(await f.arrayBuffer()), flat = await joinable(raw), info = { name: s.name, sender: blank ? blank.info.sender : '' }; if (flat !== raw) info.own = raw.length;
    if (raw.length + (flat === raw ? 0 : flat.length) > 19e6) throw new Fail('That file is too big for this page. Pick a smaller PDF.', 0);
    await sendFile(s.kind, key, info, flat === raw ? raw : join(raw, flat)); home = await api('home'); drawPapers(); note('Added: ' + s.name + '.');
  } catch (e) { note(e instanceof Fail ? e.message : 'That file couldn’t be added: ' + e.message, 1); scrollTo(0, 0); } });
};
// A version of the PDF that can be joined to the others. Most go in as they are; locked ones and fill-in forms are fixed onto plain pages first.
async function joinable(raw) {
  const { PDFDocument, PDFName } = PDFLib; let see, d; try { see = await PDFJS.getDocument({ data: raw.slice(), isEvalSupported: false, useSystemFonts: true, verbosity: 0 }).promise; } catch (e) { throw new Fail(/password/i.test(e.message) ? 'That PDF needs a password to open. Pick a copy without one.' : 'That file isn’t a PDF this page can read.', 0); }
  try { d = await PDFDocument.load(raw, { updateMetadata: false }); if (d.catalog.has(PDFName.of('AcroForm'))) { const f = d.getForm(); if (!f.getFields().length) return raw; f.flatten(); return await d.save(); } return raw; } catch (e) { return pictures(see); }
}
async function pictures(see) {
  const o = await PDFLib.PDFDocument.create(); for (let i = 1; i <= see.numPages; i++) { const g = await see.getPage(i), one = g.getViewport({ scale: 1 }), v = g.getViewport({ scale: 2.4 }), c = document.createElement('canvas'); c.width = Math.ceil(v.width); c.height = Math.ceil(v.height); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); await g.render({ canvasContext: x, viewport: v }).promise; const im = await o.embedJpg(un(c.toDataURL('image/jpeg', .88).split(',')[1])); const pg = o.addPage(); pg.setSize(one.width, one.height); pg.drawImage(im, { x: 0, y: 0, width: one.width, height: one.height }); c.width = c.height = 0; }
  return o.save();
}

/* ---------- the pick-up side ---------- */
const GOT = 'onboarding-got'; let have = null;
// The button to confirm shows only once every signed form in this copy was downloaded here
function offer() { show('have', have && have.done); show('havebox', 0); show('haveb', 1); $('havec').checked = false; $('havey').disabled = true; $('havem').textContent = ''; }
function took(id, name) { if (!have || have.id !== id) return; if (name) have.left.delete(name); if (name && have.left.size || have.done) return; have.done = true; try { localStorage.setItem(GOT, id); } catch (e) {} offer(); }
$('haveb').onclick = () => { show('havebox', 1); show('haveb', 0); $('havec').focus(); };
$('haven').onclick = offer; $('havec').onchange = () => { $('havey').disabled = !$('havec').checked; };
$('havey').onclick = () => { if (!have || !$('havec').checked) return; const id = have.id; busy($('havey'), 'Taking them off…', async () => { try { await api('confirm', { id }); have = null; try { localStorage.removeItem(GOT); } catch (e) {} await goGet(); note('Thank you. The signed forms are off this page.'); } catch (e) { $('havem').textContent = e.message; } }); };
// The certificates still to come. Each one drops out once its PDF is here.
const SOON = [['extra1', 'general liability'], ['extra2', 'auto']], BACK = Date.parse('2027-01-05T05:00:00Z');
function soon(more) {
  const w = SOON.filter(x => !more.some(m => m.kind === x[0])).map(x => x[1]), two = w.length > 1, it = two ? 'them' : 'it';
  const news = two ? 'My liability agent is back Monday, January 4, and I’m working with my auto agent on that one now. ' : w[0] === 'auto' ? 'I’m working with my agent on it now. ' : 'My agent is back Monday, January 4. ';
  show('soon', w.length); $('soon').textContent = w.length ? 'Still to come: my ' + w.join(' and ') + ' insurance certificate' + (two ? 's' : '') + '. ' + (Date.now() < BACK ? news : '') + 'I’ll add ' + it + ' here once I have ' + it + '.' : '';
}
const title = i => [i.sender, i.name, 'signed'].filter(Boolean).join(' - ') + '.pdf';
function hand(bytes, name) { const u = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 120000); }
async function goGet() {
  home = await api('home'); const s = home.signed, off = home.gone, more = home.extras || [], why = !off ? '' : off.what === 'confirmed' ? 'The signed forms came off this page ' + when(off.at) + ', once you confirmed you have them.' : 'The signed forms came off this page because the 7 days are up. If you still need them, ask to have them signed again.'; have = null; soon(more); $('glist').textContent = ''; show('all', s || more.length);
  if (!s && !more.length) { offer(); $('gname').textContent = off ? 'Forms are off this page' : 'Not signed yet'; $('gsub').textContent = why || 'The signed forms will be here once they’re ready.'; return view('get'); }
  picked = s ? await fetchFile(s, key, 'signed') : null; const papers = []; for (const m of more) { const f = await fetchFile(m, key, m.kind), own = f.info.own; papers.push({ name: f.info.name, sender: f.info.sender, own: own ? f.pdf.slice(0, own) : f.pdf, flat: own ? f.pdf.slice(own) : f.pdf }); }
  const i = picked && picked.info, parts = i ? i.parts : [], from = i ? i.sender : papers[0].sender, n = parts.length, k = papers.length, count = (x, w) => x + ' ' + w + (x === 1 ? '' : 's');
  $('gname').textContent = (from ? from + ': ' : '') + (s ? k ? 'signed forms and insurance' : 'signed forms' : 'insurance'); $('gsub').textContent = s ? 'Signed ' + new Date(s.at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) + '. Save a copy by ' + lastDay(s.until) + ', when the signed forms come off this page.' : why || 'The forms aren’t signed yet.';
  if (s) { let was = null; try { was = localStorage.getItem(GOT); } catch (e) {} have = { id: s.id, left: new Set(parts.map(p => p.name)), done: was === s.id }; } offer();
  const wire = (x, f) => { x.onclick = () => busy(x, 'Downloading…', async () => { try { note(); await f(); } catch (e) { note(e.message, 1); } }); };
  const row = (name, f) => { const d = el('div', null, 'get'), x = el('button', 'Download', 'alt'); x.type = 'button'; x.setAttribute('aria-label', 'Download ' + name); d.append(el('b', name), x); $('glist').append(d); wire(x, f); };
  $('allsub').textContent = [n && count(n, 'form'), k && count(k, 'insurance certificate')].filter(Boolean).join(' and ') + ' in one PDF'; let whole = null;
  wire($('allb'), async () => {
    if (!k) { hand(picked.pdf, title(i)); return took(s.id); }
    if (!whole) { await loadLibs(); const { PDFDocument } = PDFLib, o = await PDFDocument.create(); for (const b of [picked && picked.pdf, ...papers.map(p => p.flat)]) if (b) { const a = await PDFDocument.load(b); (await o.copyPages(a, a.getPageIndices())).forEach(y => o.addPage(y)); } whole = await o.save(); }
    hand(whole, [from, s ? i.name : 'Insurance', s ? 'signed, with insurance' : ''].filter(Boolean).join(' - ') + '.pdf'); if (s) took(s.id);
  });
  if (n > 1) parts.forEach(p => row(p.name, async () => { await loadLibs(); const { PDFDocument } = PDFLib, a = await PDFDocument.load(picked.pdf), o = await PDFDocument.create(); (await o.copyPages(a, Array.from({ length: p.to - p.from + 1 }, (_, k) => p.from - 1 + k))).forEach(y => o.addPage(y)); hand(await o.save(), title({ sender: i.sender, name: p.name })); took(s.id, p.name); }));
  papers.forEach(p => row(p.name, async () => hand(p.own, [p.sender, p.name].filter(Boolean).join(' - ') + '.pdf')));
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
