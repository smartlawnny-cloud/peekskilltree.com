// A private page. The content comes from the storage only after the password is checked there. Nothing private belongs in this file.
(() => {
const $ = i => document.getElementById(i), show = (i, v) => $(i).classList.toggle('hide', !v), API = document.body.dataset.api, IDLE = 20 * 60e3, enc = new TextEncoder(), rnd = n => crypto.getRandomValues(new Uint8Array(n));
const b64 = u => btoa(String.fromCharCode(...u)), un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
let cols = [], salt = null, code = null, proof = null, last = Date.now();
async function stretch(p, s) { const k = await crypto.subtle.importKey('raw', enc.encode(p.normalize('NFKC').trim()), 'PBKDF2', false, ['deriveBits']); return b64(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: s, iterations: 600000 }, k, 256))); }
class Fail extends Error { constructor(m, c, d) { super(m); this.code = c; this.d = d || {}; } }
async function call(p, b) {
  let r, d = {}; try { r = await fetch(API + '/' + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) }); } catch (e) { throw new Fail('No connection. Check your signal and try again.', 0); } try { d = await r.json(); } catch (e) {}
  if (!r.ok) throw new Fail(r.status === 429 ? 'Too many wrong tries. Try again in ' + (d.wait > 90 ? Math.ceil(d.wait / 60) + ' hours.' : d.wait + (d.wait === 1 ? ' minute.' : ' minutes.')) : (d.e || 'Something went wrong') + '.', r.status, d); return d;
}
const view = v => { ['wait', 'closed', 'setup', 'lock', 'page'].forEach(x => show('v-' + x, x === v)); scrollTo(0, 0); }, note = t => { $('note').textContent = t || ''; show('note', t); };
async function busy(b, t, f) { const o = b.textContent; b.disabled = true; b.textContent = t; try { return await f(); } finally { b.disabled = false; b.textContent = o; } }
const weak = (a, b) => { a = a.normalize('NFKC').trim(); return a.length < 8 ? 'Use 8 characters or more.' : new Set(a.toLowerCase()).size < 4 || /^(password|passcode|qwerty|abcd|letmein|1234|2345|8765|9876)/i.test(a) || /^\d+$/.test(a) && a.length < 10 ? 'That one is too easy to guess. Make it longer, or mix in some letters.' : a !== b.normalize('NFKC').trim() ? 'The two don’t match. Type it again.' : ''; };
const el = (t, x, c, ...k) => { const e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; e.append(...k); return e; };
const nums = x => { const d = el('dl'); [[cols[0], x.hours], [cols[1], x.gross], [cols[2], '-' + x.less_10], [cols[3], x.net, 'net']].forEach(([a, b, c]) => d.append(el('div', null, '', el('dt', a), el('dd', b, c)))); return d; };
// content: {title, intro, cols[4], rows[], totals{}, blocks[], receipts{}, fine[]}
function draw(c) {
  const B = $('body'); B.textContent = ''; cols = c.cols || ['Hours', 'Gross', 'Less', 'Net']; $('title').textContent = c.title || 'Private page'; if (c.intro) B.append(el('p', c.intro, 'sub'));
  const ol = el('ol', null, 'pay'); (c.rows || []).forEach(r => { const w = el('p', null, 'when', el('b', r.start + ' to ' + r.end)); if (r.tag) w.append(el('em', r.tag)); ol.append(el('li', null, '', el('h3', r.what, '', el('span', r.day)), w, el('p', r.note, 'nt'), nums(r))); }); B.append(ol);
  if (c.totals) { B.append(el('h2', 'Totals', 'next tot')); const u = el('ul', null, 'sum'); c.totals.forEach((t, i) => u.append(el('li', null, i === c.totals.length - 1 ? 'all' : '', el('h3', t.name), nums(t)))); B.append(u); }
  (c.blocks || []).forEach(b => B.append(el('h2', b.name, 'next'), el('div', null, 'cash', el('b', b.text))));
  if (c.receipts) { const t = el('table', null, 'rt'), tb = el('tbody'), tf = el('tfoot'); c.receipts.rows.forEach(r => tb.append(el('tr', null, '', el('td', r[0]), el('td', null, '', el('b', r[1]))))); tf.append(el('tr', null, '', el('td', 'Total'), el('td', c.receipts.total))); t.append(tb, tf); B.append(el('h2', c.receipts.name, 'next'), el('p', c.receipts.note, 'sub'), t); }
  if (c.fine) B.append(el('div', null, 'fine', ...c.fine.map(x => el('p', x))));
}
async function openWith(p) { const s = await stretch(p, un(salt)), c = await call('open', { proof: s }); proof = s; last = Date.now(); draw(c); view('page'); }
async function start() {
  const m = /^#setup=([A-Z2-9]{20,40})$/.exec(location.hash);
  if (m) try { await call('setup', { code: m[1] }); code = m[1]; return view('setup'); } catch (e) { if (e.code !== 410) { $('closedt').textContent = e.message; return view('closed'); } history.replaceState(null, '', location.pathname); note('That set-up link was already used.'); }
  try { const s = await call('state'); if (!s.set) return view('closed'); salt = s.salt; view('lock'); } catch (e) { $('closedt').textContent = e.message; view('closed'); }
}
$('setf').onsubmit = async e => { e.preventDefault(); const a = $('p1').value, w = weak(a, $('p2').value); $('setm').textContent = w; if (w) return; await busy($('setb'), 'Setting it…', async () => { try { const s = rnd(16); await call('setup', { code, salt: b64(s), proof: await stretch(a, s) }); history.replaceState(null, '', location.pathname); code = null; salt = b64(s); $('p1').value = $('p2').value = ''; await openWith(a); note('Your password is set. Come back to this same address to open it.'); } catch (x) { $('setm').textContent = x.message; } }); };
$('lockf').onsubmit = async e => { e.preventDefault(); $('lockm').textContent = ''; note(); const p = $('pass').value; if (!p.trim()) { $('lockm').textContent = 'Enter the password.'; return; } await busy($('lockb'), 'Checking…', async () => { try { salt = (await call('state')).salt; await openWith(p); $('pass').value = ''; } catch (x) { $('lockm').textContent = x.code === 401 ? 'That password isn’t right.' + (x.d.left < 4 ? x.d.left ? ' ' + x.d.left + (x.d.left === 1 ? ' try' : ' tries') + ' left for now.' : ' That was the last try for now.' : '') : x.message; $('pass').select(); } }); };
$('chf').onsubmit = async e => { e.preventDefault(); const a = $('n1').value, w = weak(a, $('n2').value); $('chm').textContent = w; if (w) return; await busy($('chb'), 'Changing…', async () => { try { const s = rnd(16), n = await stretch(a, s); await call('change', { proof, salt: b64(s), next: n }); proof = n; salt = b64(s); $('n1').value = $('n2').value = ''; document.querySelector('.opt').open = false; note('Your password is changed.'); scrollTo(0, 0); } catch (x) { $('chm').textContent = x.message; } }); };
$('print').onclick = () => print(); $('out').onclick = () => location.reload();
['pointerdown', 'keydown', 'scroll'].forEach(t => addEventListener(t, () => { if (proof && Date.now() - last > IDLE) return location.reload(); last = Date.now(); }, { passive: true, capture: true }));
const idle = () => { if (proof && Date.now() - last > IDLE) location.reload(); }; setInterval(idle, 15000); document.addEventListener('visibilitychange', () => document.hidden || idle()); addEventListener('pageshow', e => e.persisted && location.reload());
addEventListener('hashchange', () => { if (/^#setup=/.test(location.hash) && !proof) location.reload(); });
start();
})();
