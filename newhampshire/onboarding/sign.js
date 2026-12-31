// The signing tool, from easy-sign. SIGN.open(bytes, name, spots, save) shows a form; save(bytes) stores the finished PDF.
window.SIGN = (() => {
const $ = i => document.getElementById(i), INK = '#12296b', NS = 'http://www.w3.org/2000/svg';
let given = null, onsave = null;
// A spot is {type, page, x, y, w, h} in points from the top left of the page as it is seen on screen.
// mine: he added it himself. on: signed / ticked. val: text or date.
let raw = null, fname = '', pages = [], spots = [], tool = null, mode = 'T', sel = null, out = null, ran = 0;
const ink = { cs: [], ci: [] };
const isSig = s => s.type === 'sign' || s.type === 'initial';
const MON = 'January,February,March,April,May,June,July,August,September,October,November,December'.split(',');
const nth = n => n + (n > 10 && n < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
// a date spot can hold one part of the date, for lines like "this 1st day of January, 2027"
const dated = s => { const n = new Date(); return s.fmt === 'day' ? nth(n.getDate()) : s.fmt === 'month' ? MON[n.getMonth()] : s.fmt === 'yy' ? String(n.getFullYear()).slice(2) : today(); };
const today = () => { const n = new Date(); return (n.getMonth() + 1) + '/' + n.getDate() + '/' + n.getFullYear(); };
const NAME = { sign: 'Signature', initial: 'Initials', date: 'Date', text: 'Text', check: 'X mark' };
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const show = (i, v) => $(i).classList.toggle('hide', !v);
const say = (t, k) => { $('status').textContent = t; $('status').className = k || ''; };
const filled = s => isSig(s) || s.type === 'check' ? !!s.on : !!(s.val || '').trim();
const need = s => s.mine ? !filled(s) : s.required !== false && !filled(s);

/* ---------- opening a PDF ---------- */
function b64(s) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
async function open(bytes, name, given_, save_) {
  const run = ++ran; given = given_; onsave = save_; $('openmsg').textContent = '';
  try {
    let lib;
    try { lib = await PDFLib.PDFDocument.load(bytes, { updateMetadata: false }); }
    catch (e) { throw new Error(/encrypt/i.test(e.message) ? 'This PDF is locked by whoever made it, so it can’t be signed here. Ask them for an unlocked copy.' : 'This file couldn’t be read as a PDF. Try downloading it again.'); }
    const doc = await PDFJS.getDocument({ data: bytes.slice(), isEvalSupported: false, useSystemFonts: true, verbosity: 0 }).promise;
    const np = [], ns = given ? given.map(s => ({ ...s })) : []; let sealed = false;
    for (let i = 1; i <= doc.numPages; i++) {
      const pg = await doc.getPage(i), vp = pg.getViewport({ scale: 1 });
      np.push({ pg, vp, w: vp.width, h: vp.height });
      const an = (await pg.getAnnotations()).filter(a => a.subtype === 'Widget' && !a.hidden && !a.readOnly);
      for (const a of an) {
        if (a.fieldType === 'Sig' && a.hasAppearance && lib.getPages()[i - 1]) sealed = sealed || isSealed(lib, a.fieldName);
        if (given) continue;
        const r = vp.convertToViewportRectangle(a.rect), b = { page: i, x: Math.min(r[0], r[2]), y: Math.min(r[1], r[3]), w: Math.abs(r[2] - r[0]), h: Math.abs(r[3] - r[1]), required: false, found: true };
        if (b.w < 4 || b.h < 4) continue;
        if (a.fieldType === 'Sig' && !isSealed(lib, a.fieldName)) ns.push({ ...b, type: 'sign' });
        else if (a.fieldType === 'Tx' && !(a.fieldValue || '').trim()) ns.push({ ...b, type: 'text', comb: a.comb && a.maxLen || 0 });
        else if (a.checkBox && (a.fieldValue === 'Off' || !a.fieldValue)) ns.push({ ...b, type: 'check' });
      }
    }
    if (run !== ran) return;
    raw = bytes; fname = name.replace(/\.pdf$/i, ''); pages = np; spots = ns; out = null; sel = null; setTool(null); $('sheet').classList.add('hide');
    $('warn').textContent = 'This PDF already has a digital seal from an earlier signing. Signing it here makes a changed copy, and that seal won’t check out on the copy.'; show('warn', sealed);
    build();
  } catch (e) { if (run === ran) { $('openmsg').textContent = /locked|couldn’t be read/.test(e.message) ? e.message : /password/i.test(e.message) ? 'This PDF needs a password, so it can’t be signed here. Ask for a copy without one.' : 'This PDF didn’t open: ' + e.message; } }
}
function isSealed(lib, field) {
  try { const f = lib.getForm().getFields().find(f => f.getName() === field); return !!(f && f.acroField.dict.get(PDFLib.PDFName.of('V'))); } catch (e) { return false; }
}
function build() {
  show('work', 1); show('bar', 1);
  // labelled entries become plain boxes at the top; one key can fill several spots
  const keys = new Map(); spots.forEach(s => { if (s.type === 'text' && s.label) { s.key = s.key || s.label; if (!keys.has(s.key)) keys.set(s.key, s); } });
  $('fills').textContent = ''; show('fillcard', keys.size);
  keys.forEach((s, k) => {
    const id = 'f' + $('fills').children.length, d = document.createElement('div'), l = document.createElement('label'), i = document.createElement('input'), m = document.createElement('div');
    l.htmlFor = id; l.textContent = s.label + ' '; const h = [s.hint, s.required === false ? 'optional' : ''].filter(Boolean).join(', '); if (h) { const q = document.createElement('small'); q.textContent = h; l.append(q); }
    Object.assign(i, { id, type: 'text', autocomplete: 'off', spellcheck: false, value: s.val || '' }); if (s.digits || s.min) i.inputMode = 'numeric'; i.dataset.key = k; m.className = 'msg'; i.oninput = () => { i.classList.remove('bad'); m.textContent = ''; setKey(k, i.value); };
    d.append(l, i, m); $('fills').append(d);
  });
  $('pages').textContent = '';
  pages.forEach((p, n) => {
    const c = document.createElement('p'); c.className = 'cap'; c.textContent = 'Page ' + (n + 1) + ' of ' + pages.length;
    p.el = document.createElement('div'); p.el.className = 'pg'; p.el.style.aspectRatio = p.w + '/' + p.h; p.canvas = p.task = null;
    p.svg = document.createElementNS(NS, 'svg'); p.svg.setAttribute('viewBox', '0 0 ' + p.w + ' ' + p.h); p.svg.dataset.p = n + 1;
    p.el.append(p.svg); $('pages').append(c, p.el); hook(p, n + 1); seen.observe(p.el);
  });
  const pre = spots.some(s => !s.found);
  show('tools', !pre); show('more', pre); show('next', 0);
  $('look').textContent = pre ? 'Yellow boxes still need you, and you can tap any of them. Your entries show in blue.' : spots.length ? 'This form has boxes marked in yellow. Tap one to fill it in, or pick something from the bar at the bottom and tap the page to add it.' : 'Pick Signature, Initials, Date, Text or X in the bar at the bottom, then tap the page where it goes. Drag to move it.';
  say(''); both(); draw();
}
const seen = new IntersectionObserver(es => es.forEach(e => { const p = pages.find(p => p.el === e.target); if (!p) return; e.isIntersecting ? render(p) : drop(p); }), { rootMargin: '1200px 0px' });
function drop(p) { if (p.task) p.task.cancel(); p.task = null; if (p.canvas) { p.canvas.width = p.canvas.height = 0; p.canvas.remove(); p.canvas = null; } }
async function render(p) {
  if (p.canvas) return; const c = p.canvas = document.createElement('canvas');
  const k = Math.min(3, Math.max(1.5, p.el.clientWidth / p.w * (devicePixelRatio || 1) * 1.2)), vp = p.pg.getViewport({ scale: k });
  c.width = vp.width; c.height = vp.height; p.el.prepend(c);
  try { p.task = p.pg.render({ canvasContext: c.getContext('2d'), viewport: vp }); await p.task.promise; } catch (e) { if (e.name !== 'RenderingCancelledException') console.error(e); }
}

/* ---------- signature and initials ---------- */
function size(c) { const r = c.getBoundingClientRect(); c.width = r.width * 3; c.height = r.height * 3; const x = c.getContext('2d'); x.scale(3, 3); x.strokeStyle = x.fillStyle = INK; x.lineWidth = 2.6; x.lineCap = x.lineJoin = 'round'; return x; }
function paint(id) {
  const c = $(id), x = size(c), W = c.width / 3, H = c.height / 3;
  if (mode === 'T') { const t = $(id === 'cs' ? 'sg' : 'in').value.trim(); if (!t) return; let z = 62; x.font = z + 'px Sig'; while (x.measureText(t).width > W - 30 && z > 14) x.font = --z + 'px Sig'; x.textBaseline = 'middle'; x.fillText(t, 15, H / 2); }
  else ink[id].forEach(s => { x.beginPath(); x.moveTo(s[0][0], s[0][1]); if (s.length === 1) x.lineTo(s[0][0] + .1, s[0][1]); for (let i = 1; i < s.length; i++) { const a = s[i - 1], b = s[i]; x.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } x.stroke(); });
}
const both = () => { paint('cs'); paint('ci'); };
function trim(id) {
  const c = $(id); if (!c.width || !c.height) return null; const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data; let a = 1e9, b = 1e9, e = -1, f = -1;
  for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) if (d[(j * c.width + i) * 4 + 3] > 20) { if (i < a) a = i; if (i > e) e = i; if (j < b) b = j; if (j > f) f = j; }
  if (e < 0) return null; const o = document.createElement('canvas'); o.width = e - a + 1; o.height = f - b + 1; o.getContext('2d').drawImage(c, -a, -b); return { u: o.toDataURL('image/png'), w: o.width, h: o.height };
}
function unsign() { let n = 0; spots.forEach(s => { if (isSig(s) && s.on) { s.on = null; n++; } }); if (n) say('You changed your signature or initials, so they came off the pages. Press the button to put the new ones in.'); draw(); }
['cs', 'ci'].forEach(id => {
  const c = $(id); let on = 0; const at = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  c.onpointerdown = e => { if (mode !== 'D') return; e.preventDefault(); on = 1; c.setPointerCapture(e.pointerId); ink[id].push([at(e)]); paint(id); unsign(); };
  c.onpointermove = e => { if (on) { ink[id].at(-1).push(at(e)); paint(id); } }; c.onpointerup = c.onpointercancel = () => on = 0;
});
function setMode(m) {
  if (m === mode) return; mode = m; const d = m === 'D';
  $('mT').classList.toggle('on', !d); $('mD').classList.toggle('on', d); $('mT').setAttribute('aria-pressed', !d); $('mD').setAttribute('aria-pressed', d);
  show('typed', !d); show('clr', d); $('cs').classList.toggle('draw', d); $('ci').classList.toggle('draw', d);
  $('l1').textContent = d ? 'Draw your signature here' : 'How it will look'; $('l2').textContent = d ? 'Draw your initials here' : 'How it will look'; both(); unsign();
}
$('mT').onclick = () => setMode('T'); $('mD').onclick = () => setMode('D'); $('clear').onclick = () => { ink.cs = []; ink.ci = []; both(); unsign(); };
$('sg').oninput = () => { paint('cs'); unsign(); }; $('in').oninput = () => { paint('ci'); unsign(); };
const pic = s => trim(s.type === 'sign' ? 'cs' : 'ci');
function askSig(s) { say(s.type === 'sign' ? 'Add your signature here first.' : 'Add your initials here first.', 'err'); $('sigcard').scrollIntoView({ block: 'start', behavior: 'smooth' }); if (mode === 'T') $(s.type === 'sign' ? 'sg' : 'in').focus({ preventScroll: true }); }
$('place').onclick = () => {
  const a = spots.filter(s => isSig(s) && !s.on), S = a.some(s => s.type === 'sign'), I = a.some(s => s.type === 'initial'), si = trim('cs'), ii = trim('ci');
  if (S && !si) return askSig({ type: 'sign' }); if (I && !ii) return askSig({ type: 'initial' });
  let n = [0, 0, 0]; a.forEach(s => { s.on = s.type === 'sign' ? si : ii; n[s.type === 'sign' ? 0 : 1]++; });
  spots.forEach(s => { if (s.type === 'date' && !filled(s)) { s.val = dated(s); n[2]++; } });
  draw(); const parts = [n[0] && plural(n[0], 'signature'), n[1] && (n[1] === 1 ? '1 set of initials' : n[1] + ' sets of initials'), n[2] && plural(n[2], 'date')].filter(Boolean);
  say('Done: ' + parts.join(', ') + ' in. Look over the pages below, then save.', 'ok');
};

/* ---------- drawing the spots ---------- */
const mk = (t, a, x) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (x != null) e.textContent = x; return e; };
const mc = document.createElement('canvas').getContext('2d');
const tw = (t, z) => { mc.font = z + 'px Helvetica,Arial,sans-serif'; return mc.measureText(t).width; };
function fit(s) { const k = Math.min(s.w / s.on.w, s.h / s.on.h); return { x: s.x, y: s.y + s.h - s.on.h * k, w: s.on.w * k, h: s.on.h * k }; }
// where each piece of text goes: [text, x of its left edge, baseline y, size]
function lines(s, width) {
  const t = (s.val || '').trim(); if (!t) return []; let z = s.size || Math.max(6, Math.min(12, s.h * .72));
  if (s.xs) return [...t.replace(/\D/g, '')].slice(0, s.xs.length).map((ch, i) => [ch, s.xs[i] - width(ch, z) / 2, s.y + s.h / 2 + z * .35, z]);
  if (s.comb) { const c = [...t.replace(s.digits ? /\D/g : /$^/, '')], cw = s.w / s.comb; z = Math.min(z, cw * 1.3); return c.slice(0, s.comb).map((ch, i) => [ch, s.x + cw * (i + .5) - width(ch, z) / 2, s.y + s.h / 2 + z * .35, z]); }
  if (!s.mine) { const w = width(t, z); if (w > s.w - 3) z = Math.max(4, z * (s.w - 3) / w); }
  return [[t, s.x + (s.mine ? 0 : s.center ? (s.w - width(t, z)) / 2 : 1.5), s.y + s.h / 2 + z * .35, z]];
}
const cross = s => { const m = Math.min(s.w, s.h) * .72 / 2, x = s.x + s.w / 2, y = s.y + s.h / 2; return [[x - m, y - m, x + m, y + m], [x - m, y + m, x + m, y - m]]; };
function draw() {
  out = null;
  pages.forEach((p, n) => {
    const foc = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.i : null; p.svg.textContent = '';
    spots.forEach((s, i) => {
      if (s.page !== n + 1) return; const ok = filled(s), lab = s.label || NAME[s.type];
      const g = mk('g', { class: 'spot' + (ok ? ' done' : '') + (s.mine ? ' mine' : '') + (sel === s ? ' sel' : ''), tabindex: 0, role: 'button', 'data-i': i, 'aria-label': lab + ', page ' + s.page + (ok ? ', filled in' : ', empty') });
      const px = s.mine ? 3 : 0; g.append(mk('rect', { class: 'b', x: s.x - px, y: s.y - px, width: s.w + 2 * px, height: s.h + 2 * px, rx: 2 }));
      if (s.w < 26 || s.h < 20) { const a = Math.max(0, 26 - s.w) / 2, b = Math.max(0, 20 - s.h) / 2; g.append(mk('rect', { x: s.x - a, y: s.y - b, width: s.w + 2 * a, height: s.h + 2 * b, fill: 'transparent' })); }
      if (isSig(s) && s.on) { const f = fit(s); g.append(mk('image', { href: s.on.u, x: f.x, y: f.y, width: f.w, height: f.h })); }
      else if (s.type === 'check') { if (s.on) cross(s).forEach(l => g.append(mk('line', { x1: l[0], y1: l[1], x2: l[2], y2: l[3], stroke: INK, 'stroke-width': 1.5, 'stroke-linecap': 'round' }))); }
      else if (ok) lines(s, tw).forEach(l => g.append(mk('text', { x: l[1], y: l[2], 'font-size': l[3], 'font-family': 'Helvetica,Arial,sans-serif', fill: INK }, l[0])));
      else if (!s.found && s.h > 7 && tw(lab, 8) < s.w - 4) g.append(mk('text', { class: 't', x: s.x + 2, y: s.y + s.h / 2 + 3 }, lab));
      p.svg.append(g); if (foc === String(i)) g.focus({ preventScroll: true });
    });
  });
  const un = spots.filter(s => isSig(s) && !s.on), ns = un.filter(s => s.type === 'sign').length, ni = un.length - ns, nd = spots.filter(s => s.type === 'date' && !filled(s)).length;
  show('placebox', un.length || nd); const bits = [ns && 'puts your signature in ' + plural(ns, 'spot'), ni && 'puts your initials in ' + plural(ni, 'spot'), nd && 'puts today’s date, ' + today() + ', in ' + plural(nd, 'spot')].filter(Boolean);
  $('placenote').textContent = 'The button ' + bits.join(bits.length > 2 ? ', ' : ' and ').replace(/, (puts today)/, ' and $1') + '.'; $('place').textContent = un.length ? (ns && ni ? 'Sign and initial every spot' : ns ? 'Sign every spot' : 'Initial every spot') : 'Put in the date';
  const n = spots.filter(need).length; show('next', n > 0 && !tool);
  $('left').textContent = tool ? 'Tap the page where the ' + NAME[tool].toLowerCase().replace('x mark', 'X') + ' should go.' : n ? plural(n, 'thing') + ' left to do' : spots.some(filled) ? 'Ready to save' : 'Nothing on it yet';
}
function setKey(k, v) { spots.forEach(s => { if (s.key === k) s.val = v; }); draw(); document.querySelectorAll('#fills input').forEach(i => { if (i.dataset.key === k && i.value !== v) i.value = v; }); }

/* ---------- tapping and dragging on a page ---------- */
function hook(p, n) {
  let d = null; const at = e => { const r = p.svg.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * p.w, (e.clientY - r.top) / r.height * p.h]; };
  const spotAt = e => { const g = e.target.closest && e.target.closest('.spot'); return g ? spots[+g.dataset.i] : null; };
  p.svg.onpointerdown = e => { const s = spotAt(e); if (s && s.mine && e.button === 0) { const a = at(e); d = { s, dx: a[0] - s.x, dy: a[1] - s.y, x: e.clientX, y: e.clientY, moved: false }; try { p.svg.setPointerCapture(e.pointerId); } catch (x) {} } };
  p.svg.onpointermove = e => { if (!d) return; if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return; d.moved = true; const a = at(e); put(d.s, a[0] - d.dx, a[1] - d.dy); draw(); };
  p.svg.onpointerup = () => { if (d && !d.moved) act(d.s); p.skip = !!d; d = null; setTimeout(() => p.skip = false, 60); };
  p.svg.onpointercancel = () => d = null;
  p.svg.onclick = e => { if (p.skip) return; const s = spotAt(e); if (s) return act(s); if (tool) add(n, at(e)); else closeSheet(); };
  p.svg.onkeydown = e => { const s = spotAt(e); if (!s) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(s); } const m = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key]; if (m && s.mine) { e.preventDefault(); put(s, s.x + m[0], s.y + m[1]); draw(); } };
}
function put(s, x, y) { const p = pages[s.page - 1]; s.x = Math.max(0, Math.min(p.w - s.w, x)); s.y = Math.max(0, Math.min(p.h - s.h, y)); }
function act(s) {
  if (!s.mine && isSig(s)) { if (s.on) s.on = null; else { const i = pic(s); if (!i) return askSig(s); s.on = i; } return draw(); }
  if (!s.mine && s.type === 'check') { s.on = !s.on; return draw(); }
  if (s.type === 'date' && !filled(s)) s.val = dated(s);
  if (s.mine && isSig(s) && !s.on) { const i = pic(s); if (!i) return askSig(s); s.on = i; }
  sheet(s);
}
function add(n, a) {
  const s = { type: tool, page: n, mine: true };
  if (isSig(s)) { const i = pic(s); if (!i) return askSig(s); s.on = i; s.h = s.type === 'sign' ? 28 : 18; s.w = s.h * i.w / i.h; if (s.w > 190) { s.h *= 190 / s.w; s.w = 190; } put(s, a[0] - s.w / 2, a[1] - s.h + 3); }
  else if (s.type === 'check') { s.on = true; s.w = s.h = 13; put(s, a[0] - 6.5, a[1] - 6.5); }
  else { s.size = 11; s.val = s.type === 'date' ? today() : ''; s.h = 14; widen(s); put(s, a[0], a[1] - 7); }
  spots.push(s); if (s.type === 'text') { setTool(null); sheet(s); } else draw();
}
function widen(s) { s.w = Math.max(s.val ? 12 : 60, tw(s.val || '', s.size)); s.h = s.size * 1.27; }
function sheet(s) {
  sel = s; const t = s.type === 'text' || s.type === 'date'; show('sheet', 1);
  $('shl').textContent = t ? (s.label || (s.type === 'date' ? 'Date' : 'Type what goes here')) : NAME[s.type] + ': drag it to move it'; show('shi', t); show('shs', s.mine); show('shb', s.mine); show('shr', s.mine);
  draw(); if (t) { $('shi').value = s.val || ''; $('shi').focus({ preventScroll: true }); $('shi').select(); }
}
function closeSheet() { if (!sel) return; const s = sel; sel = null; show('sheet', 0); if (s.mine && s.type !== 'check' && !isSig(s) && !filled(s)) spots.splice(spots.indexOf(s), 1); draw(); }
$('shi').oninput = () => { if (!sel) return; const v = $('shi').value; if (sel.key) return setKey(sel.key, v); sel.val = v; if (sel.mine) { widen(sel); put(sel, sel.x, sel.y); } draw(); };
$('shi').onkeydown = e => { if (e.key === 'Enter') closeSheet(); };
$('shd').onclick = closeSheet; addEventListener('keydown', e => { if (e.key === 'Escape') { closeSheet(); setTool(null); draw(); } });
$('shr').onclick = () => { const i = spots.indexOf(sel); if (i >= 0) spots.splice(i, 1); sel = null; show('sheet', 0); draw(); };
function scale(k) { const s = sel; if (!s) return; if (s.size) { s.size = Math.max(5, Math.min(40, s.size * k)); const b = s.y + s.h; widen(s); s.y = b - s.h; } else { const w = s.w * k, h = s.h * k; if (h < 6 || h > 150 || w > pages[s.page - 1].w) return; s.y += s.h - h; s.w = w; s.h = h; } put(s, s.x, s.y); draw(); }
$('shs').onclick = () => scale(1 / 1.15); $('shb').onclick = () => scale(1.15);
function setTool(t) { tool = t; document.querySelectorAll('#tools button').forEach(b => { b.classList.toggle('on', b.dataset.t === t); b.setAttribute('aria-pressed', b.dataset.t === t); }); pages.forEach(p => p.el && p.el.classList.toggle('place', !!t)); }
document.querySelectorAll('#tools button').forEach(b => b.onclick = () => { closeSheet(); const t = b.dataset.t === tool ? null : b.dataset.t; if (t && isSig({ type: t }) && !pic({ type: t })) { setTool(null); draw(); return askSig({ type: t }); } setTool(t); draw(); });
$('more').onclick = () => { show('tools', 1); show('more', 0); };
$('next').onclick = () => {
  const s = spots.find(need); if (!s) return; const box = s.label && s.type === 'text' && [...document.querySelectorAll('#fills input')].find(i => i.dataset.key === s.key);
  if (box) { box.scrollIntoView({ block: 'center', behavior: 'smooth' }); box.focus({ preventScroll: true }); return; }
  if (isSig(s) && !pic(s)) return askSig(s);
  const r = pages[s.page - 1].svg.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + r.height * (s.y / pages[s.page - 1].h) - innerHeight * .35, behavior: 'smooth' });
  const g = pages[s.page - 1].svg.querySelector('[data-i="' + spots.indexOf(s) + '"]'); if (g) g.focus({ preventScroll: true });
};

/* ---------- saving ---------- */
const aba = v => { const d = [...v].map(Number); return v !== '000000000' && (3 * (d[0] + d[3] + d[6]) + 7 * (d[1] + d[4] + d[7]) + d[2] + d[5] + d[8]) % 10 === 0; };
function check() {
  const bad = []; document.querySelectorAll('#fills input').forEach(i => {
    const s = spots.find(s => s.key === i.dataset.key), v = i.value.trim(), m = i.nextElementSibling; let t = '';
    if (!v) { if (s.required !== false) t = 'This one still needs an answer.'; } else if (s.digits && !new RegExp('^\\d{' + s.digits + '}$').test(v.replace(/[\s-]/g, ''))) t = 'This needs ' + s.digits + ' digits.';
    else if (s.check === 'aba' && !aba(v.replace(/\D/g, ''))) t = 'That isn’t a real routing number. Check it against a check or your bank’s app.';
    else if (s.min && !new RegExp('^\\d{' + s.min + ',' + s.max + '}$').test(v.replace(/[\s-]/g, ''))) t = 'This needs ' + s.min + ' to ' + s.max + ' digits.';
    m.textContent = t; i.classList.toggle('bad', !!t); if (t) bad.push(i);
  });
  return bad;
}
// Fixes the form's own boxes onto the page, so what he sees is what is saved and nothing can be typed over later.
function flatten(d) {
  const { PDFName: N, PDFDict: D, PDFStream: S, PDFArray: A, PDFNumber: U, PDFRef: R, pushGraphicsState: q, popGraphicsState: Q, concatTransformationMatrix: cm, drawObject } = PDFLib, X = d.context, n = s => N.of(s), root = d.catalog;
  const af = root.lookup(n('AcroForm')); if (!(af instanceof D)) return;
  const na = af.lookup(n('NeedAppearances')); if (na && String(na) === 'true') { try { d.getForm().updateFieldAppearances(); } catch (e) {} }
  const nums = a => a instanceof A ? a.asArray().map(v => { v = X.lookup(v); return v instanceof U ? v.asNumber() : 0; }) : null;
  d.getPages().forEach(p => {
    const an = p.node.Annots(); if (!an) return; const keep = [];
    for (let i = 0; i < an.size(); i++) {
      const a = an.lookup(i); if (!(a instanceof D) || String(a.lookup(n('Subtype'))) !== '/Widget') { keep.push(an.get(i)); continue; }
      const F = a.lookup(n('F')), fl = F instanceof U ? F.asNumber() : 0, ap = a.lookup(n('AP')); if (fl & 2 || !(ap instanceof D)) continue;
      let ref = ap.get(n('N')), o = X.lookup(ref); if (o instanceof D) { const as = a.lookup(n('AS')); if (!as) continue; ref = o.get(as); o = X.lookup(ref); } if (!(o instanceof S)) continue;
      if (!(ref instanceof R)) ref = X.register(o); o.dict.set(n('Type'), n('XObject')); o.dict.set(n('Subtype'), n('Form'));
      const b = nums(o.dict.lookup(n('BBox'))), r = nums(a.lookup(n('Rect'))), m = nums(o.dict.lookup(n('Matrix'))) || [1, 0, 0, 1, 0, 0]; if (!b || !r) continue;
      const xs = [], ys = []; [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].forEach(([x, y]) => { xs.push(m[0] * x + m[2] * y + m[4]); ys.push(m[1] * x + m[3] * y + m[5]); });
      const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0; if (!w || !h) continue;
      const rx = Math.min(r[0], r[2]), ry = Math.min(r[1], r[3]), kx = Math.abs(r[2] - r[0]) / w, ky = Math.abs(r[3] - r[1]) / h;
      p.pushOperators(q(), cm(kx, 0, 0, ky, rx - x0 * kx, ry - y0 * ky), drawObject(p.node.newXObject('EasyFm', ref)), Q());
    }
    p.node.set(n('Annots'), X.obj(keep));
  });
  root.delete(n('AcroForm')); root.delete(n('Perms'));
}
async function make() {
  const { PDFDocument, StandardFonts, rgb, degrees } = PDFLib, d = await PDFDocument.load(raw), f = await d.embedFont(StandardFonts.Helvetica), color = rgb(18 / 255, 41 / 255, 107 / 255), ims = new Map(), pg = d.getPages();
  flatten(d);
  const img = async u => { if (!ims.has(u)) ims.set(u, await d.embedPng(u)); return ims.get(u); };
  const can = t => { try { f.encodeText(t); f.widthOfTextAtSize(t, 10); return true; } catch (e) { return false; } };
  for (const s of spots) {
    if (!filled(s)) continue; const P = pages[s.page - 1], vp = P.vp, page = pg[s.page - 1], at = (x, y) => vp.convertToPdfPoint(x, y), o = at(0, 0), e = at(100, 0), k = Math.hypot(e[0] - o[0], e[1] - o[1]) / 100, rotate = degrees(vp.rotation);
    const pic = async (u, x, y, w, h) => { const [X, Y] = at(x, y + h); page.drawImage(await img(u), { x: X, y: Y, width: w * k, height: h * k, rotate }); };
    if (isSig(s)) { const q = fit(s); await pic(s.on.u, q.x, q.y, q.w, q.h); }
    else if (s.type === 'check') cross(s).forEach(l => { const a = at(l[0], l[1]), b = at(l[2], l[3]); page.drawLine({ start: { x: a[0], y: a[1] }, end: { x: b[0], y: b[1] }, thickness: 1.5 * k, color, lineCap: 1 }); });
    else { const ok = can(s.val.trim()); for (const [t, x, y, z] of lines(s, ok ? (t, z) => f.widthOfTextAtSize(t, z) : tw)) {
      if (ok) { const [X, Y] = at(x, y); page.drawText(t, { x: X, y: Y, size: z * k, font: f, color, rotate }); }
      else { const c = document.createElement('canvas'), w = tw(t, z) + 2, h = z * 1.5; c.width = Math.ceil(w * 6); c.height = Math.ceil(h * 6); const g = c.getContext('2d'); g.scale(6, 6); g.fillStyle = INK; g.font = z + 'px Helvetica,Arial,sans-serif'; g.fillText(t, 0, z * 1.05); await pic(c.toDataURL('image/png'), x, y - z * 1.05, c.width / 6, c.height / 6); }
    } }
  }
  return d.save();
}
$('save').onclick = async () => {
  closeSheet(); setTool(null); draw(); const bad = check(), n = spots.filter(need);
  if (bad.length) { bad[0].scrollIntoView({ block: 'center' }); bad[0].focus(); $('left').textContent = 'Not saved yet: ' + plural(bad.length, 'answer') + ' to fix above.'; return; }
  if (n.length) { $('next').click(); $('left').textContent = 'Not saved yet: ' + plural(n.length, 'spot') + ' left.'; return; }
  if (!spots.some(filled)) { $('left').textContent = 'There’s nothing on it yet, so nothing was saved.'; return; }
  const B = $('save'); B.disabled = true; B.textContent = 'Saving…';
  try {
    const by = await make(); $('left').textContent = 'Locking it and saving it to the page…'; await onsave(by); out = true;
  } catch (e) { $('left').textContent = 'It didn’t save: ' + e.message + ' Everything you entered is still here, so try again.'; }
  B.disabled = false; B.textContent = 'Save to this page';
};
const unsaved = () => !!raw && !out && spots.some(s => s.mine || isSig(s) && s.on || !s.mine && filled(s));
addEventListener('beforeunload', e => { if (unsaved()) { e.preventDefault(); e.returnValue = ''; } });

/* ---------- start ---------- */
let rw = innerWidth; addEventListener('resize', () => { if (innerWidth !== rw) { rw = innerWidth; if (!raw) return; both(); pages.forEach(p => { if (p.canvas) { drop(p); render(p); } }); } });
document.fonts.load('60px Sig').then(() => { if (raw) both(); });
function close() { ran++; pages.forEach(drop); raw = null; pages = []; spots = []; sel = null; out = null; ink.cs = []; ink.ci = []; setTool(null); ['fills', 'pages', 'status', 'left', 'openmsg'].forEach(i => $(i).textContent = ''); ['sg', 'in', 'shi'].forEach(i => $(i).value = ''); ['work', 'bar', 'sheet'].forEach(i => show(i, 0)); }
return { open, close, unsaved };
})();
