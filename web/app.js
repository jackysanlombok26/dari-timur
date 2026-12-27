{
const $ = id => document.getElementById(id), C = Core;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('dt-' + k)) ?? d } catch { return d } }, set(k, v) { try { localStorage.setItem('dt-' + k, JSON.stringify(v)) } catch {} } };
const DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
// Bawaan netral. Punya masing-masing orang disimpan di data pribadinya (dokumen "links"), bukan di kode.
const LINKS0 = { brands: ['Kerja', 'Rumah', 'Pribadi'], doors: [{ n: 'Gmail', u: 'https://mail.google.com' }, { n: 'Kalender', u: 'https://calendar.google.com' }, { n: 'Google Drive', u: 'https://drive.google.com' }, { n: 'Claude', u: 'https://claude.ai' }], apps: [{ n: 'WhatsApp', u: 'https://web.whatsapp.com', a: 'WhatsApp' }, { n: 'Spotify', u: 'https://open.spotify.com', a: 'Spotify' }, { n: 'Kalender', u: 'https://calendar.google.com' }, { n: 'Gmail', u: 'https://mail.google.com' }] };
const cleanUrl = v => { try { const u = new URL(/^https?:\/\//i.test(v.trim()) ? v.trim().replace(/^http:/i, 'https:') : 'https://' + v.trim()); const s = u.href.replace(/'/g, '%27').replace(/\$/g, '%24'); return u.hostname.includes('.') && !/["`\\\s<>]/.test(s) ? s : null } catch { return null } };
const okApp = v => /^[\w .+-]{1,60}$/.test(v || '') ? v : null;
const S = { cfg: { place: 'Mataram, Lombok', lat: -8.583, lon: 116.117 }, routine: null, checks: {}, tasks: null, drives: null, claude: null, links: null, gcal: null, day: 0 };
const put = (id, html) => { const e = $(id); if (e._h !== html) { e._h = html; e.innerHTML = html } };
const wall = window.DT_WALL || null; // terisi cuma di versi wallpaper (bridge.js)
// nat: peran halaman di app Mac: isle, dash, atau wall. lead: satu halaman yang ngurus alarm dan jadwal.
const nat = wall?.native || null, lead = nat === 'isle', isWall = !!wall && (!nat || nat === 'wall');
let prefs = { isle: true, wall: true, click: false, rem: true }, fake = null, desk = null, root = null, full = false, online = new Set(), readOnce = false;
const now = () => fake || new Date();
const key = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const hours = d => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
const span = m => (m >= 60 ? (m / 60 | 0) + ' jam ' : '') + (m % 60 || m < 60 ? m % 60 + ' menit' : '');
const when = t => { const d = new Date(t), today = key(d) === key(new Date()); return (today ? '' : d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' }) + ' ') + C.hm(d.getHours() + d.getMinutes() / 60) };
const fail = e => { $('warn').hidden = false; $('warnText').textContent = 'Perubahan terakhir belum kesimpan. Cek koneksi, lalu ulangi. (' + (e?.code || e?.message || 'gangguan') + ')' };
const save = p => Promise.resolve(p).then(() => { $('warn').hidden = true; return true }, e => { fail(e); return false });

/* ---------- Pemandangan ---------- */
const svg = $('sky');
const SKY = [ // tinggi matahari, langit atas, langit bawah, laut atas, laut bawah, gunung jauh, gunung dekat
  [-18, '#070c20', '#1c2a4f', '#12304a', '#082a33', '#142240', '#0a1329'],
  [-9, '#151a45', '#6b4468', '#33385c', '#0b2f3a', '#2b2749', '#14152f'],
  [-1, '#33427a', '#ff9466', '#a2636a', '#0e3a45', '#5a4566', '#262440'],
  [6, '#3f7cab', '#ffcf94', '#6f9a9c', '#0c414c', '#6d7a94', '#2c4358'],
  [22, '#1f77b0', '#a9dbe0', '#2f8f9c', '#0a4854', '#5e92ab', '#25556a'],
  [70, '#0f67ab', '#8fd3e2', '#23909f', '#0a4b58', '#5795b0', '#235c70']];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => 'rgb(' + rgb(a).map((x, i) => Math.round(x + (rgb(b)[i] - x) * t)) + ')';
function palette(alt) {
  let i = 0; while (i < SKY.length - 2 && alt > SKY[i + 1][0]) i++;
  const a = SKY[i], b = SKY[i + 1], t = Math.max(0, Math.min(1, (alt - a[0]) / (b[0] - a[0])));
  return a.slice(1).map((c, k) => mix(c, b[k + 1], t));
}
let W = 0, H = 0, hz = 0, sunY, pad = 0;
const wide = matchMedia('(min-width:1180px) and (min-height:640px)'), isHome = () => wide.matches && document.body.classList.contains('home');
function build() {
  const box = $('scene').getBoundingClientRect(); W = box.width; H = box.height; if (!isHome()) document.body.style.removeProperty('--hz');
  if (isHome()) { const room = innerHeight - pad; hz = Math.round(room * (room < 900 ? .49 : .56)); document.body.style.setProperty('--hz', hz + 'px') } else hz = parseFloat(getComputedStyle($('now')).paddingTop) - 34;
  if (!W) return;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const top = hz * .13; sunY = a => hz - Math.sin(Math.max(-90, a) * Math.PI / 180) * (hz - top);
  // Rinjani: lereng panjang, puncak lancip, kaldera cekung di kiri puncak.
  const k = Math.max(.62, Math.min(1.25, W / 1100)), mh = Math.min(hz * .52, 215), x = f => (f - .495) * 570 * k + W * .12, y = f => hz - f * mh;
  const rin = `M${x(-.2)} ${hz + 2}L${x(-.1)} ${y(.2)}C${x(.06)} ${y(.3)} ${x(.16)} ${y(.5)} ${x(.25)} ${y(.66)}L${x(.29)} ${y(.7)}C${x(.33)} ${y(.6)} ${x(.38)} ${y(.58)} ${x(.42)} ${y(.65)}C${x(.45)} ${y(.76)} ${x(.47)} ${y(.93)} ${x(.495)} ${y(1)}C${x(.52)} ${y(.95)} ${x(.54)} ${y(.8)} ${x(.6)} ${y(.62)}C${x(.68)} ${y(.4)} ${x(.82)} ${y(.2)} ${x(1.12)} ${hz + 2}Z`;
  const shade = `M${x(.495)} ${y(1)}C${x(.52)} ${y(.95)} ${x(.54)} ${y(.8)} ${x(.6)} ${y(.62)}C${x(.68)} ${y(.4)} ${x(.82)} ${y(.2)} ${x(1.12)} ${hz + 2}L${x(.62)} ${hz + 2}C${x(.6)} ${y(.3)} ${x(.5)} ${y(.42)} ${x(.53)} ${y(.68)}Z`;
  const far = `M${W * .3} ${hz + 1}Q${W * .5} ${hz - mh * .24} ${W * .62} ${hz - mh * .1}T${W * .82} ${hz - mh * .19}Q${W * .93} ${hz - mh * .26} ${W + 4} ${hz - mh * .12}V${hz + 1}Z`;
  const gili = `M${W * .74} ${hz + 2}q${W * .05} ${-mh * .11} ${W * .12} ${-mh * .1}t${W * .16} ${-mh * .03}V${hz + 2}Z`;
  let stars = ''; for (let i = 0, r = 7; i < 90; i++) { r = (r * 16807) % 2147483647; const a = r / 2147483647; r = (r * 16807) % 2147483647; const b = r / 2147483647; stars += `<circle cx="${(a * W).toFixed(1)}" cy="${(b * hz * .8).toFixed(1)}" r="${(.5 + (i % 5) * .22).toFixed(2)}"/>` }
  let glit = ''; for (let i = 0; i < 9; i++) { const w = 74 - i * 5 + (i % 2) * 16; glit += `<rect x="${-w / 2 + (i % 3 - 1) * 5}" y="${3 + i * 8}" width="${w}" height="2.6" rx="1.3" opacity="${(.8 - i * .08).toFixed(2)}"/>` }
  svg.innerHTML = `<defs><linearGradient id="gs" x2="0" y2="1"><stop id="s0"/><stop id="s1" offset="1"/></linearGradient><linearGradient id="gw" x2="0" y2="1"><stop id="w0"/><stop id="w1" offset=".62"/><stop id="w2" offset="1"/></linearGradient>
  <radialGradient id="gl"><stop stop-color="#fff0c4" stop-opacity=".85"/><stop offset=".25" stop-color="#ffc978" stop-opacity=".38"/><stop offset="1" stop-color="#ffb566" stop-opacity="0"/></radialGradient></defs>
  <rect width="${W}" height="${hz + 1}" fill="url(#gs)"/><g id="stars" fill="#fff">${stars}</g><path id="arc" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="2 7" stroke-linecap="round" opacity=".55"/><g id="dots"></g>
  <g id="moon"><circle r="15" fill="#f4ecd6"/><path id="mshade"/></g><g id="sun"><circle r="${Math.min(150, W * .2)}" fill="url(#gl)"/><circle id="disc" r="${W < 600 ? 19 : 25}"/></g>
  <path id="m0" d="${far}"/><path id="m1" d="${rin}"/><path id="m2" d="${shade}" opacity=".5"/><path id="m3" d="${gili}"/>
  <rect y="${hz}" width="${W}" height="${H - hz}" fill="url(#gw)"/><g id="glit" fill="#ffe2a8">${glit}</g>
  <g id="boat"><g id="bs"><path d="M-58 0C-50 13 -40 17 -20 17H34C48 17 56 8 66 -9L44 -3H-44Z" id="hull"/><path d="M-60 -3L-44 -3H44L70 -13" fill="none" stroke="#e9c48d" stroke-width="2"/><path d="M-38 -4V-13H-12V-4Z" fill="#e8d3ad"/><g stroke="#4b3123" stroke-width="2.4"><path d="M-14 -3V-76M20 -3V-86"/><path d="M44 -5L88 -20" stroke-width="2"/></g>
  <path d="M-17 -10V-70C-36 -58 -46 -36 -48 -14Z" class="sail"/><path d="M17 -10V-80C0 -66 -8 -40 -9 -10Z" class="sail"/><path d="M23 -80C34 -56 52 -32 84 -20L58 -16C40 -30 28 -54 23 -80Z" class="sail"/><path d="M23 -58C28 -38 38 -24 54 -14L24 -11Z" class="sail"/><g id="lamp" fill="#ffd27d"><circle cx="-32" cy="-8" r="2.2"/><circle cx="-18" cy="-8" r="2.2"/><circle cx="20" cy="-88" r="2.4"/></g></g></g>`;
  build.last = null; paint();
}
function paint() {
  if (!W) return;
  const d = now(), { lat, lon } = S.cfg, alt = C.altitude(d, lat, lon), h = hours(d), P = C.prayers(d, lat, lon), c = palette(alt);
  const set = (id, k, v) => svg.querySelector('#' + id).setAttribute(k, v);
  set('s0', 'stop-color', c[0]); set('s1', 'stop-color', c[1]); set('w0', 'stop-color', c[2]); set('w1', 'stop-color', c[3]); set('w2', 'stop-color', c[3]);
  $('scene').style.background = c[3];
  set('m0', 'fill', c[4]); set('m1', 'fill', c[4]); set('m2', 'fill', c[5]); set('m3', 'fill', c[5]);
  const night = Math.max(0, Math.min(1, (-2 - alt) / 10));
  set('stars', 'opacity', night); set('arc', 'opacity', .55 - night * .37); set('dots', 'opacity', 1 - night * .45); set('lamp', 'opacity', alt < 2 ? 1 : 0); set('hull', 'fill', mix('#5a3522', '#1c1413', night));
  svg.querySelectorAll('.sail').forEach(s => s.setAttribute('fill', mix('#fbf0d9', '#5b6078', night)));
  const sx = h / 24 * W;
  set('sun', 'transform', `translate(${sx} ${sunY(alt)})`); set('sun', 'opacity', alt > -8 ? 1 : 0);
  set('disc', 'fill', mix('#ff8a5c', '#fff1c2', Math.max(0, Math.min(1, alt / 25))));
  // Lengkung hari ini, ikut tinggi matahari asli.
  const id = key(d) + lat + lon + W + hz;
  if (build.last !== id) {
    build.last = id; let p = ''; const day = new Date(d); 
    for (let m = 0; m <= 1440; m += 10) { day.setHours(0, m, 0, 0); const a = C.altitude(day, lat, lon); if (m < 1440 && a > 0) p += (p ? 'L' : 'M') + (m / 1440 * W).toFixed(1) + ' ' + sunY(a).toFixed(1) }
    set('arc', 'd', p);
  }
  const next = P.list.findIndex(p => p[1] > h), dd = new Date(d);
  svg.querySelector('#dots').innerHTML = P.list.map(([, t], i) => { dd.setHours(0, Math.round(t * 60), 0, 0); const y = sunY(Math.max(0, C.altitude(dd, lat, lon))); return `<circle cx="${t / 24 * W}" cy="${y - (i === 0 || i > 2 ? 3 : 0)}" r="${i === next ? 6 : 4}" fill="${i === next ? '#ffd27d' : '#fff'}" opacity="${i === next ? 1 : .8}"/>` }).join('');
  const len = 24 - P.set + P.rise, pr = C.mod(h - P.set, 24) / len, up = alt < -1 && pr <= 1;
  set('moon', 'opacity', up ? Math.min(1, night * 2) : 0);
  set('moon', 'transform', `translate(${W * .94 * (.06 + .94 * pr)} ${hz - Math.sin(Math.min(1, pr) * Math.PI) * hz * .72 - 12})`);
  const age = C.mod(d / 864e5 - 10962.76, 29.530588) / 29.530588, lit = Math.cos(age * 2 * Math.PI), sweep = age < .5;
  set('mshade', 'fill', c[0]); set('mshade', 'd', `M0 -15.4A15.4 15.4 0 0 ${sweep ? 0 : 1} 0 15.4A${Math.abs(lit) * 15.4} 15.4 0 0 ${(lit > 0) === sweep ? 0 : 1} 0 -15.4Z`);
  const lx = alt > -4 ? sx : up ? W * .94 * (.06 + .94 * pr) : 0;
  set('glit', 'transform', `translate(${lx} ${hz})`); set('glit', 'opacity', alt > -4 ? Math.max(.12, .75 - alt / 90) : up ? .28 : 0);
  const bk = W < 600 ? .62 : 1; set('boat', 'transform', `translate(${W * (isHome() ? .7 + .17 * h / 24 : .6 + .24 * h / 24)} ${hz + (isHome() ? 4 : 16 * bk)}) scale(${bk})`);
  // Teks
  $('clock').textContent = String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0');
  $('date').textContent = d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ', ' + S.cfg.place;
  const tm = new Date(d); tm.setDate(tm.getDate() + 1);
  const n = next < 0 ? ['Subuh', C.prayers(tm, lat, lon).list[0][1] + 24] : P.list[next];
  const mins = Math.max(1, Math.round(n[1] * 60) - (d.getHours() * 60 + d.getMinutes()));
  $('next').textContent = `${n[0]} ${span(mins)} lagi`; S.nextText = `${n[0]} ${C.hm(n[1])}`; S.P = P;
  put('pray', P.list.map(([a, t], i) => `<li class="${i === (next < 0 ? 0 : next) ? 'on' : next < 0 || i < next ? 'past' : ''}">${a}<b>${C.hm(next < 0 && i === 0 ? n[1] : t)}</b></li>`).join(''));
  glance();
}
new ResizeObserver(() => { const b = $('scene').getBoundingClientRect(); if (Math.abs(b.width - W) > 1 || Math.abs(b.height - H) > 1) build() }).observe($('scene'));
function view(on) { document.body.classList.toggle('home', on); if (!isWall) store.set('home', on); $('view').textContent = on ? 'Tampilan panjang' : 'Layar utama'; $('view').setAttribute('aria-pressed', on); scrollTo(0, 0); build() }
$('view').onclick = () => view(!document.body.classList.contains('home'));
wide.addEventListener('change', () => build());
let anim = 0;
$('play').onclick = () => {
  if (anim) { cancelAnimationFrame(anim); anim = 0; fake = null; $('play').textContent = 'Putar sehari'; return paint() }
  const t0 = performance.now(), a = new Date(), base = new Date(a.getFullYear(), a.getMonth(), a.getDate(), 4, 0); $('play').textContent = 'Balik ke sekarang';
  const step = t => { const p = (t - t0) / 14000; if (p >= 1) { anim = 0; fake = null; $('play').textContent = 'Putar sehari'; return paint() } fake = new Date(+base + p * 18 * 36e5); paint(); anim = requestAnimationFrame(step) };
  anim = requestAnimationFrame(step);
};

/* ---------- Ringkasan ---------- */
const toMin = t => { const [a, b] = t.split(':'); return a * 60 + +b };
const onDay = (r, d) => r.date ? r.date === key(d) : (r.days || []).includes(d.getDay());
const dayList = d => (S.routine || []).filter(r => onDay(r, d)).concat(S.gcal?.on ? (S.gcal.items || []).filter(r => r.date === key(d)) : []).sort((a, b) => a.t.localeCompare(b.t)), today = () => dayList(now()).filter(r => r.t);
const shift = n => { const d = new Date(now()); d.setDate(d.getDate() + n); return d };
const dayName = (d, n) => n === 0 ? 'Hari ini' : n === 1 ? 'Besok' : n === -1 ? 'Kemarin' : d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
const hour = r => r.t.replace(':', '.') + (r.end ? '-' + r.end.replace(':', '.') : ''), remind = r => r.rem ? `${span(r.rem).trim()} lagi: ${r.title}, jam ${r.t.replace(':', '.')}` : r.title;
const openTasks = () => (S.tasks || []).filter(t => !t.done || t.done === key(new Date()));
const claudeLeft = () => { const c = S.claude; return c ? C.left(c.five, Date.now()) : null };
function glance() {
  const m = now().getHours() * 60 + now().getMinutes(), ck = S.checks[key(now())] || {}, n = today().find(r => toMin(r.t) >= m && !ck[r.id]);
  $('gNext').textContent = S.routine === null ? 'Memuat...' : n ? `${n.t.replace(':', '.')} ${n.title}` : 'Jadwal hari ini lewat semua';
  const t = openTasks(); $('gTask').textContent = S.tasks === null ? 'Memuat...' : t.length ? `${t.filter(x => x.done).length} dari ${t.length} beres` : 'Belum dipilih';
  const l = claudeLeft(); $('gClaude').textContent = l === null ? 'Belum ada angka' : `Sisa ${l}%`;
  const d = shown().filter(x => x.total && x.free != null).sort((a, b) => a.free / a.total - b.free / b.total)[0];
  $('gDrive').textContent = d ? `${d.name}, sisa ${C.bytes(d.free, d.kind)}` : 'Belum ada angka'; drawIsle();
}

/* ---------- Rutinitas ---------- */
let editR = null, editD = null;
function drawRoutine() {
  const D = shift(S.day), L = dayList(D), k = key(D), ck = S.checks[k] || {}, m = now().getHours() * 60 + now().getMinutes();
  let cur = -1; if (!S.day) L.forEach((r, i) => { if (r.t && toMin(r.t) <= m && !(r.end && toMin(r.end) <= m)) cur = i });
  put('routine', L.map((r, i) => `<li class="${ck[r.id] ? 'done' : ''} ${i === cur ? 'cur' : ''}"><button class="tick" data-c="${esc(r.id)}" data-day="${k}" aria-pressed="${!!ck[r.id]}" aria-label="Tandai ${esc(r.title)}"><i></i></button><time>${r.t ? esc(r.t.replace(':', '.')) : ''}</time><span class="grow">${esc(r.title)}${r.date && (r.end || !r.g || !r.t) ? `<small class="once">${!r.t ? 'seharian' : r.end ? 'sampai ' + esc(r.end.replace(':', '.')) : 'sekali'}</small>` : ''}${r.g ? '<small class="tag">Kalender</small>' : ''}</span>${r.g ? r.u ? `<a class="soft small gl" href="${esc(r.u)}" aria-label="Buka ${esc(r.title)} di Google Calendar">Buka</a>` : '' : `<button class="bare small" data-e="${esc(r.id)}" aria-label="Ubah ${esc(r.title)}">Ubah</button>`}</li>`).join(''));
  text('dDay', dayName(D, S.day)); $('dDay').disabled = !S.day;
  $('rEmpty').hidden = L.length > 0 || S.routine === null && !root && !S.off; $('rAll').hidden = !(S.routine || []).length;
  if (S.routine) $('rEmpty').textContent = `Kosong ${S.day ? 'di tanggal ini' : 'hari ini'}. Klik Tambah buat isi jadwal.`;
  const near = key(now()), info = r => r.date ? new Date(r.date + 'T12:00').toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' }) : r.days.length === 7 ? 'Tiap hari' : r.days.map(x => DAYS[x]).join(', ');
  put('allR', (S.routine || []).filter(r => !r.date || r.date >= near).sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.t.localeCompare(b.t)).map(r => `<li><time class="soft num">${esc(r.t.replace(':', '.'))}</time><span class="grow">${esc(r.title)}<br><span class="soft small">${esc(info(r))}</span></span><button class="bare small" data-e="${esc(r.id)}">Ubah</button></li>`).join(''));
  glance(); agenda();
}
$('rDays').innerHTML = [1, 2, 3, 4, 5, 6, 0].map(i => `<label>${DAYS[i]}<input type="checkbox" id="rd${i}" value="${i}"></label>`).join('');
const kind = () => $('rOnce').checked;
function drawKind() { const o = kind(); $('rDateL').hidden = $('rEndL').hidden = !o; $('rDays').hidden = o }
$('rOnce').onchange = $('rWeek').onchange = drawKind;
function openRoutine(r) {
  editR = r; $('rHead').textContent = r ? 'Ubah jadwal' : 'Jadwal baru'; $('rTitle').value = r?.title || ''; const next = new Date(Date.now() + 36e5);
  $('rTime').value = r?.t || (S.day ? '09:00' : String(next.getHours()).padStart(2, '0') + ':00'); $('rEnd').value = r?.end || ''; $('rDate').value = r?.date || key(shift(!r && !S.day && next.getDate() !== new Date().getDate() ? 1 : S.day));
  const once = r ? !!r.date : true; $('rOnce').checked = once; $('rWeek').checked = !once; $('rRem').value = String(r ? r.rem || 0 : 10); for (let i = 0; i < 7; i++) $('rd' + i).checked = r?.days ? r.days.includes(i) : true;
  drawKind(); $('rDel').hidden = !r; $('dlgR').querySelector('.err').textContent = ''; $('dlgA').close(); $('dlgR').showModal(); if (!r) $('rTitle').focus();
}
$('dPrev').onclick = () => { S.day--; drawRoutine() }; $('dNext').onclick = () => { S.day++; drawRoutine() }; $('dDay').onclick = () => { S.day = 0; drawRoutine() };
$('rAdd').onclick = () => openRoutine(null); $('rAll').onclick = () => $('dlgA').showModal();
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.x !== undefined) b.closest('dialog').close();
  if (b.dataset.e) openRoutine(S.routine.find(r => r.id === b.dataset.e));
  if (b.dataset.c && root) { const k = b.dataset.day || key(now()), ck = { ...(S.checks[k] || {}) }; ck[b.dataset.c] ? delete ck[b.dataset.c] : ck[b.dataset.c] = true; S.checks[k] = ck; drawRoutine(); $('routine').querySelector(`[data-c="${CSS.escape(b.dataset.c)}"]`)?.focus(); queue('check', () => list('checks').doc(k).set({ ids: S.checks[k] })) }
  if (b.dataset.k && root) { const t = S.tasks.find(x => x.id === b.dataset.k); if (!t.done && T.task === t.id) release(); patchTask(t.id, { done: t.done ? null : key(new Date()) }) }
  if (b.dataset.kx && root) { if (T.task === b.dataset.kx) { T.log = 0; T.from = 0; release() } save(list('tasks').doc(b.dataset.kx).delete()) }
  if (b.dataset.go) T.task === b.dataset.go ? $('tGo').click() : startTask(b.dataset.go);
  if (b.dataset.d) openDrive(S.drives.find(x => x.id === b.dataset.d));
  if (b.dataset.len) setLen(+b.dataset.len);
  if (b.dataset.m) music(b.dataset.m);
});
// Satu tulisan dalam satu waktu per dokumen.
const Q = {}; async function queue(k, fn) { if (Q[k]) { Q[k].again = fn; return } Q[k] = {}; await save(fn()); const a = Q[k].again; delete Q[k]; if (a) queue(k, a) }
const needRoot = d => { if (root) return true; d.querySelector('.err').textContent = 'Penyimpanan belum kejangkau. Coba lagi sebentar.'; return false };
$('dlgR').querySelector('form').onsubmit = async e => {
  e.preventDefault(); const title = $('rTitle').value.trim(), t = $('rTime').value, once = kind(), date = $('rDate').value, end = $('rEnd').value, rem = +$('rRem').value, days = [0, 1, 2, 3, 4, 5, 6].filter(i => $('rd' + i).checked), err = $('dlgR').querySelector('.err');
  if (!title || !t) return err.textContent = 'Isi kegiatan dan jamnya.'; if (once ? !date : !days.length) return err.textContent = once ? 'Pilih tanggalnya.' : 'Pilih minimal satu hari.'; if (once && end && end <= t) return err.textContent = 'Jam selesai harus setelah jam mulai.';
  const doc = { title, t, ...(once ? { date, ...(end ? { end } : {}) } : { days }), ...(rem ? { rem } : {}) };
  if (needRoot($('dlgR')) && await save((editR ? list('routine').doc(editR.id) : list('routine').doc()).set(doc))) { $('dlgR').close(); if (once) { S.day = Math.round((new Date(date + 'T12:00') - new Date(key(now()) + 'T12:00')) / 864e5); drawRoutine() } } else err.textContent ||= 'Belum kesimpan, coba lagi.';
};
$('rDel').onclick = async () => { if (needRoot($('dlgR')) && await save(list('routine').doc(editR.id).delete())) $('dlgR').close() };

/* ---------- Fokus ---------- */
const DUR = [10, 15, 25, 30, 45, 60, 90, 120, 180], dur = sel => DUR.map(m => `<option value="${m}"${m === sel ? ' selected' : ''}>${span(m).trim()}</option>`).join('');
$('tMin').innerHTML = dur(60);
// Ubah satu fokus: tampilan langsung ikut, tulisan ke penyimpanan antre satu-satu.
function patchTask(id, f) { const t = S.tasks?.find(x => x.id === id); if (!t || !root) return; Object.assign(t, f); drawTasks(); queue('task-' + id, () => { const { id: _, ...body } = S.tasks.find(x => x.id === id) || t; return list('tasks').doc(id).set(body) }) }
$('tasks').addEventListener('change', e => { const id = e.target.dataset.min; if (!id) return; const min = +e.target.value; if (T.task === id) { const cur = T.end ? Math.ceil((T.end - Date.now()) / 1000) : T.left, sisa = Math.max(60, min * 60 - (T.len * 60 - cur)); T.len = min; if (T.end) T.end = Date.now() + sisa * 1000; else T.left = sisa; keep(); arm(); redraw() } patchTask(id, { min }) });
function drawTasks() {
  const L = openTasks().sort((a, b) => a.at - b.at);
  put('tasks', L.map(t => { const on = T.task === t.id; return `<li class="${t.done ? 'done' : ''} ${on ? 'run' : ''}"><button class="tick" data-k="${esc(t.id)}" aria-pressed="${!!t.done}" aria-label="Tandai ${esc(t.title)}"><i></i></button><div class="grow">${esc(t.title)}<div class="meta"><span>${esc(t.brand)}</span>${t.done ? '' : `<select data-min="${esc(t.id)}" aria-label="Durasi ${esc(t.title)}">${dur(t.min || 60)}</select>`}${t.spent >= 1 ? `<span>terpakai ${span(Math.round(t.spent)).trim()}</span>` : ''}</div></div>${t.done ? '' : `<button class="go ${on ? '' : 'main'}" data-go="${esc(t.id)}" aria-label="${on && T.end ? 'Jeda' : 'Mulai'} timer ${esc(t.title)}">${on ? T.end ? 'Jeda' : 'Lanjut' : 'Mulai'}</button>`}<button class="bare x" data-kx="${esc(t.id)}" aria-label="Hapus ${esc(t.title)}">&times;</button></li>` }).join(''));
  $('tCount').textContent = L.length ? `${L.filter(t => t.done).length} dari ${L.length}` : ''; glance();
}
$('taskForm').onsubmit = async e => {
  e.preventDefault(); const title = $('tTitle').value.trim(), m = $('tMsg'); if (!title) return;
  if (!root || !S.tasks) return m.textContent = 'Penyimpanan belum kejangkau. Coba lagi sebentar.';
  if (openTasks().length >= 3) return m.textContent = 'Udah tiga. Beresin atau hapus satu dulu.';
  m.textContent = ''; if (await save(list('tasks').doc().set({ title, brand: $('tBrand').value, min: +$('tMin').value, spent: 0, done: null, at: Date.now() }))) $('tTitle').value = '';
};

/* ---------- Timer dan alarm ---------- */
// T: len (menit), left (detik saat dijeda), end (saat habis), from (mulai jalan), task, title, log (menit belum dicatat), ring (alarm belum ditutup)
let T = { len: 60, left: 3600, end: 0, from: 0, task: null, title: '', log: 0, ring: 0, ...store.get('timer', {}) };
const keep = () => { store.set('timer', T); if (nat) wall.share(T) };
// Di wallpaper, alarm dipegang server supaya tetap bunyi walau halamannya ditidurin macOS.
const arm = () => wall?.timer(T.end ? { end: T.end, id: String(T.id || ''), head: T.title === 'Istirahat' ? 'Istirahat selesai' : 'Waktu habis', text: `${T.task ? T.title : T.title === 'Istirahat' ? 'Balik ke fokus berikutnya' : 'Timer bebas'}, ${span(T.len).trim()}.`, task: !!T.task } : { end: 0 });
const fmt = s => (s >= 3600 ? (s / 3600 | 0) + '.' : '') + String((s % 3600) / 60 | 0).padStart(2, '0') + '.' + String(s % 60).padStart(2, '0');
function flush() { if (T.task && T.log > 0 && root && S.tasks) { const t = S.tasks.find(x => x.id === T.task), m = T.log; T.log = 0; keep(); if (t) patchTask(t.id, { spent: (t.spent || 0) + m }) } }
function stopClock() { if (!T.end) return; const t = Math.min(Date.now(), T.end); T.left = Math.max(1, Math.ceil((T.end - Date.now()) / 1000)); if (T.task && T.from) T.log += (t - T.from) / 6e4; T.end = T.from = 0; keep(); arm(); flush() }
function run(sec) { unlock(); T.end = Date.now() + sec * 1000; T.from = T.id = Date.now(); keep(); arm(); $('tState').textContent = ''; redraw() }
function free(len = 60, title = '') { T = { ...T, len, left: len * 60, end: 0, from: 0, task: null, title, log: 0, ring: 0 }; keep() }
function release() { stopClock(); flush(); free(); $('tState').textContent = ''; redraw() }
const redraw = () => { drawTimer(); if (S.tasks) drawTasks(); tray() };
function startTask(id) { const t = S.tasks.find(x => x.id === id), min = t.min || 60; stopClock(); free(min, t.title); T.task = id; run(min * 60) }
function more(min) { T.ring = 0; hush(); if (!T.end) { T.left = T.left >= T.len * 60 ? 0 : T.left; T.len = Math.max(min, Math.round(T.left / 60) + min); run(T.left + min * 60) } else { T.end += min * 6e4; T.len += min; keep(); arm(); redraw() } }
function finish() {
  const at = T.end; if (T.task && T.from) T.log += (at - T.from) / 6e4;
  T = { ...T, end: 0, from: 0, left: T.len * 60, ring: at }; keep(); flush(); redraw(); alarm(true);
}
function alarm(fresh) {
  const rest = T.title === 'Istirahat', work = !!T.task;
  $('aHead').textContent = rest ? 'Istirahat selesai' : 'Waktu habis'; $('aText').textContent = `${work ? T.title : rest ? 'Balik ke fokus berikutnya' : 'Timer bebas'}, ${span(T.len).trim()}. Selesai jam ${when(T.ring)}.`;
  $('aDone').hidden = !work; $('aRest').hidden = rest; if (!$('dlgT').open) $('dlgT').showModal(); if (isle.app) expand();
  if (!fresh && Date.now() - T.ring > 12e4) return; // telat dibuka: popup saja, tanpa bunyi
  if (!wall) { ringing = Date.now(); chime() }
  if (desk?.fs) { const quiet = f => Promise.resolve().then(f).catch(() => {}); quiet(() => desk.window.show()); quiet(() => desk.notification.show({ body: `${$('aHead').textContent}: ${$('aText').textContent}`.slice(0, 300) })) }
}
let ac, ringing = 0, ringT;
function unlock() { try { ac ||= new AudioContext(); if (ac.state !== 'running') ac.resume() } catch {} }
document.addEventListener('pointerdown', unlock, true); document.addEventListener('keydown', unlock, true);
function notes() { unlock(); if (!ac) return; [523, 659, 784, 1047].forEach((f, i) => [1, 2.76].forEach((k, n) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .22; o.frequency.value = f * k; g.gain.setValueAtTime(n ? .06 : .3, t); g.gain.exponentialRampToValueAtTime(.001, t + (n ? .5 : 1.4)); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 1.5) })) }
// Bunyi berulang tiap 3 detik, berhenti sendiri setelah 2 menit. Popup tetap nunggu ditutup.
function chime() { clearTimeout(ringT); if (!ringing || Date.now() - ringing > 12e4) return; notes(); ringT = setTimeout(chime, 3000) }
function hush() { ringing = 0; clearTimeout(ringT); if ($('dlgT').open) $('dlgT').close(); if (!T.end) arm() }
function drawTimer() {
  if (T.end && T.end <= Date.now() && (!nat || lead)) return finish();
  const left = T.end ? Math.max(0, Math.ceil((T.end - Date.now()) / 1000)) : T.left, begun = T.end || T.left < T.len * 60;
  if (T.end) $('tState').textContent = 'Jalan sampai ' + when(T.end); else if (T.ring) $('tState').textContent = 'Waktu habis'; else if (begun) $('tState').textContent = 'Dijeda';
  $('tName').textContent = T.title || 'Tanpa fokus, timer bebas'; $('tLeft').textContent = fmt(left); $('tBar').style.width = Math.max(0, 100 - left / (T.len * 60) * 100) + '%';
  $('tGo').textContent = T.end ? 'Jeda' : begun ? 'Lanjut' : 'Mulai'; $('tPlus').hidden = !begun; $('tDone').hidden = !T.task; $('tReset').hidden = !begun && !T.task; $('tReset').textContent = T.task ? 'Lepas' : 'Ulang';
  document.querySelectorAll('[data-len]').forEach(b => { b.hidden = !!(T.task || begun); b.setAttribute('aria-pressed', +b.dataset.len === T.len) });
  tray(); drawIsle();
}
const setLen = len => { free(len); $('tState').textContent = ''; redraw() };
$('tGo').onclick = () => { if (T.end) { stopClock(); redraw() } else run(T.left) };
$('tPlus').onclick = () => more(10); $('tReset').onclick = release; $('tTest').onclick = () => wall ? wall.post('/test', {}) : notes();
const markDone = () => { const id = T.task; hush(); release(); if (id) patchTask(id, { done: key(new Date()) }) };
$('tDone').onclick = $('aDone').onclick = markDone; $('aMore').onclick = () => more(10);
$('aRest').onclick = () => { hush(); release(); free(5, 'Istirahat'); run(300) };
$('aOff').onclick = () => { hush(); release() }; $('dlgT').addEventListener('cancel', e => { e.preventDefault(); $('aOff').click() });

/* ---------- Limit Claude ---------- */
const meter = (name, pct, sub, right, low, extra = '', tag = '') => `<div class="meter ${low ? 'low' : ''}"><div class="l"><span>${esc(name)}${tag}</span><span class="big num">${esc(right)}</span></div><div class="track"><i style="width:${Math.max(0, Math.min(100, pct || 0))}%"></i></div><div class="s"><span>${esc(sub)}</span>${extra}</div></div>`;
function drawClaude() {
  const c = S.claude, t = Date.now(), row = (n, w) => { const l = C.left(w, t); return l === null ? meter(n, 0, 'Belum ada angka', '?', false) : meter(n, l, w.reset ? (w.reset <= t ? 'Sudah reset ' : 'Reset ') + when(w.reset) : 'Jam reset belum diisi', l + '%', l <= 20) };
  put('claude', row('Sesi 5 jam', c?.five) + row('Mingguan, semua model', c?.week) + (c?.credit ? `<div class="meter"><div class="l"><span>Kredit tambahan</span><span class="big num">${esc(c.credit)}</span></div></div>` : ''));
  $('cNote').textContent = c ? `${c.src === 'auto' ? 'Dari Claude Code' : 'Diisi manual'}, ${when(c.at)}. Limitnya satu jatah untuk chat dan Claude Code.` : 'Angka ini ngga dibuka Claude untuk app luar. Isi manual dari halaman usage, atau klik Sambungkan Claude Code.';
  glance(); tray();
}
const local = t => { if (!t) return ''; const d = new Date(t); return key(d) + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') };
$('cEdit').onclick = () => { const c = S.claude; $('u5').value = c?.five?.used ?? ''; $('u5r').value = local(c?.five?.reset); $('u7').value = c?.week?.used ?? ''; $('u7r').value = local(c?.week?.reset); $('uc').value = c?.credit || ''; $('dlgU').querySelector('.err').textContent = ''; $('dlgU').showModal() };
$('dlgU').querySelector('form').onsubmit = async e => {
  e.preventDefault(); const g = (a, b) => { const n = C.num($(a).value); return n === null ? null : { used: n, reset: $(b).value ? +new Date($(b).value) : 0 } }, five = g('u5', 'u5r'), week = g('u7', 'u7r'), err = $('dlgU').querySelector('.err');
  if (!five && !week || [five, week].some(w => w && (w.used < 0 || w.used > 100))) return err.textContent = 'Isi minimal satu persen, antara 0 dan 100.';
  if (needRoot($('dlgU')) && await save(mine('claude').set({ five, week, credit: $('uc').value.trim(), at: Date.now(), src: 'manual' }))) $('dlgU').close();
};

/* ---------- Drive ---------- */
// Sembunyi: disimpan sebagai tanda, jadi disk yang kebaca otomatis ngga nongol lagi.
const isG = d => d.kind === 'cloud' && (d.g ?? /g(oogle)?[ -]*drive/i.test(d.name)), twin = d => d.kind === 'disk' && d.id !== 'mac-internal' && d.total === S.drives.find(x => x.id === 'mac-internal')?.total;
const shown = () => (S.drives || []).filter(d => !d.hidden && !twin(d)).sort((a, b) => (a.kind === 'cloud') - (b.kind === 'cloud') || a.name.localeCompare(b.name)), hiddenDrives = () => (S.drives || []).filter(d => d.hidden && !twin(d));
const gUrl = v => /^https:\/\/script\.google\.com\/(?:a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/.test(v || '') ? v : null, cloudErr = {};
function drawDrives() {
  const L = shown(), H = hiddenDrives();
  put('drives', L.map(d => { const known = d.total && d.free != null, p = known ? d.free / d.total * 100 : 0, off = readOnce && d.kind === 'disk' && !online.has(d.id), auto = d.src === 'auto';
    const sub = cloudErr[d.id] ? 'Gagal dibaca dari Google, ini angka ' + when(d.at) : !known ? (d.url ? 'Nunggu dibaca app Mac' : `Kapasitas ${C.bytes(d.total, d.kind)}, terpakai belum diisi`) : `dari ${C.bytes(d.total, d.kind)}, ${off ? 'lagi dicabut, terakhir' : auto ? 'dibaca' : 'diisi'} ${when(d.at)}`;
    return meter(d.name, p, sub, known ? C.bytes(d.free, d.kind) : '?', known && p <= 15, `<span class="act"><button class="bare" data-d="${esc(d.id)}" aria-label="Ubah ${esc(d.name)}">${known ? 'Ubah' : 'Isi angka'}</button><button class="bare" data-hide="${esc(d.id)}" aria-label="Sembunyikan ${esc(d.name)}" title="Sembunyikan">&times;</button></span>`, isG(d) ? '<small class="tag">Google Drive</small>' : '') }).join(''));
  $('dNote').textContent = S.drives === null ? 'Memuat drive...' : !L.length ? 'Semua drive lagi disembunyikan.' : !L.some(d => d.src === 'auto') ? 'Disk Mac dan SSD luar kebaca otomatis setelah halaman ini dipasang sebagai app Mac.' : L.some(d => isG(d) && !d.url) ? 'Disk dibaca otomatis. Google Drive juga bisa: klik Ubah, lalu Baca otomatis dari Google.' : 'Dibaca otomatis selama app Mac kebuka.';
  $('dHid').hidden = !H.length; text('dHid', `Disembunyikan (${H.length})`); put('vRows', H.map(d => `<li><span class="grow">${esc(d.name)}</span><button type="button" data-show="${esc(d.id)}">Tampilkan</button></li>`).join('')); if (!H.length && $('dlgV').open) $('dlgV').close();
  glance();
}
const setDrive = (id, f) => { const d = S.drives.find(x => x.id === id); if (!d || !root) return; Object.assign(d, f); if (!d.hidden) delete d.hidden; drawDrives(); queue('drive-' + id, () => { const { id: _, ...body } = S.drives.find(x => x.id === id) || d; return list('drives').doc(id).set(body) }) };
document.addEventListener('click', e => { const b = e.target.closest('button'); if (b?.dataset.hide) setDrive(b.dataset.hide, { hidden: true }); if (b?.dataset.show) setDrive(b.dataset.show, { hidden: false }) });
$('dHid').onclick = () => $('dlgV').showModal();
const GS = `function doGet() {\n  var q = { total: DriveApp.getStorageLimit(), used: DriveApp.getStorageUsed() };\n  return ContentService.createTextOutput(JSON.stringify(q)).setMimeType(ContentService.MimeType.JSON);\n}`;
$('gsCode').textContent = GS;
$('gsCopy').onclick = async () => { try { await navigator.clipboard.writeText(GS); text('gsCopy', 'Tersalin') } catch { const s = getSelection(); s.selectAllChildren($('gsCode')); text('gsCopy', 'Tekan Cmd+C') } setTimeout(() => text('gsCopy', 'Salin kode'), 2500) };
function drawKindD() { const disk = editD?.kind === 'disk', g = $('dKind').value === 'g'; $('dKindL').hidden = $('dTotalL').hidden = $('dUsedL').hidden = disk; $('dAuto').hidden = disk || !g; $('dTip').hidden = disk || !g }
$('dKind').onchange = drawKindD;
function openDrive(d) {
  editD = d; $('dHead').textContent = d ? 'Ubah drive' : 'Drive baru'; $('dName').value = d?.name || ''; const f = b => +(b / C.tb(d.kind)).toFixed(3); $('dTotal').value = d?.total ? f(d.total) : ''; $('dUsed').value = d && d.free != null ? f(d.total - d.free) : '';
  $('dKind').value = !d || isG(d) ? 'g' : 'x'; $('dUrl').value = d?.url || ''; $('dAuto').open = !!d?.url || !!cloudErr[d?.id]; $('dDel').hidden = !d || d.kind === 'disk'; $('dlgD').querySelector('.err').textContent = d && cloudErr[d.id] || ''; drawKindD(); $('dlgD').showModal();
}
$('dAdd').onclick = () => openDrive(null);
async function askGoogle(url) {
  const r = nat ? await wall.post('/google', { url: gUrl(url) }) : await sh(`curl -sL -m 25 '${gUrl(url)}'`, 30000); let j; try { j = JSON.parse(r.stdout) } catch { throw new Error(r.code ? 'Google ngga kejangkau. Cek internet.' : 'Google ngebales halaman login, bukan angka. Di Deploy, "Who has access" harus Anyone.') }
  const total = +j.total, used = +j.used; if (!(total > 0) || !(used >= 0)) throw new Error('Google ngga ngasih angka kapasitas buat akun ini.'); return { total, free: Math.max(0, total - used) };
}
$('dlgD').querySelector('form').onsubmit = async e => {
  e.preventDefault(); const name = $('dName').value.trim(), err = $('dlgD').querySelector('.err'), disk = editD?.kind === 'disk'; err.textContent = ''; if (!name) return err.textContent = 'Isi namanya.'; if (!needRoot($('dlgD'))) return;
  const { id: _, ...old } = editD || {}; let doc;
  if (disk) doc = { ...old, name, label: true };
  else {
    const g = $('dKind').value === 'g', raw = $('dUrl').value.trim(), url = g && raw ? gUrl(raw) : null, total = C.num($('dTotal').value), used = C.num($('dUsed').value), TB = C.tb('cloud'), ok = total > 0 && used !== null && used >= 0 && used <= total;
    if (g && raw && !url) return err.textContent = 'Link-nya harus berawalan https://script.google.com/macros/s/ dan berakhiran /exec.';
    if (!url && !ok) return err.textContent = 'Isi kapasitas dan terpakai (ngga boleh lebih dari kapasitas).';
    doc = { name, kind: 'cloud', g, label: true, ...(old.hidden ? { hidden: true } : {}), ...(url ? { url } : {}), total: ok ? total * TB : old.total || 0, free: ok ? (total - used) * TB : old.free ?? null, at: Date.now(), src: 'manual' };
    if (url && (full || nat)) { const b = $('dSave'); b.disabled = true; text('dSave', 'Nanya Google...'); try { doc = { ...doc, ...await askGoogle(url), src: 'auto' }; delete cloudErr[editD?.id] } catch (x) { return err.textContent = x.message } finally { b.disabled = false; text('dSave', 'Simpan') } }
  }
  if (await save(list('drives').doc(editD?.id || C.slug(name)).set(doc))) $('dlgD').close(); else err.textContent = 'Belum kesimpan, coba lagi.';
};
$('dDel').onclick = async () => { if (needRoot($('dlgD')) && await save(list('drives').doc(editD.id).delete())) $('dlgD').close() };

/* ---------- Catatan, pengaturan, pintu ---------- */
let nT, dirty = false;
$('note').disabled = true;
$('note').oninput = () => { dirty = true; $('nState').textContent = 'Menyimpan...'; clearTimeout(nT); nT = setTimeout(() => queue('note', async () => { const text = $('note').value; await mine('note').set({ text, at: Date.now() }); if ($('note').value === text) { dirty = false; $('nState').textContent = 'Tersimpan' } }), 700) };
const fillSet = () => { $('sPlace').value = S.cfg.place; $('sLat').value = S.cfg.lat; $('sLon').value = S.cfg.lon };
$('setForm').onsubmit = e => { e.preventDefault(); const lat = C.num($('sLat').value), lon = C.num($('sLon').value); if (lat === null || lon === null || Math.abs(lat) > 60 || Math.abs(lon) > 180) return fail({ message: 'koordinat ngga valid' }); S.cfg = { place: $('sPlace').value.trim() || 'Lokasi gw', lat, lon }; paint(); if (root) save(mine('settings').set(S.cfg)) };
const LK = () => ({ ...LINKS0, ...(S.links || {}) });
const door = l => { const u = cleanUrl(l.u || ''), p = okApp(l.a); return u || p ? `<a class="k" href="${esc(u || 'https://claude.ai')}"${p ? ` data-app="${esc(p)}"` : ''}>${esc(l.n)}<span>${esc(p && !l.u ? 'app Mac' : (u || '').replace(/^https:\/\/(www\.)?|\/$/g, ''))}</span></a>` : '' };
function drawLinks() {
  const L = LK(); put('doors', '<h3>Pintu cepat</h3>' + L.doors.map(door).join('') + '<button type="button" id="lEdit" class="bare">Atur tombol</button>'); put('iApps', L.apps.slice(0, 4).map(door).join(''));
  for (const id of ['tBrand', 'iBrand']) { const was = $(id).value; put(id, L.brands.map(x => `<option>${esc(x)}</option>`).join('')); if (L.brands.includes(was)) $(id).value = was }
}
// Tombol yang nunjuk ke app Mac dibuka lewat app-nya; di luar Mac jatuh ke alamat webnya.
document.addEventListener('click', e => { const l = e.target.closest?.('a[data-app]'); if (!l) return; const p = okApp(l.dataset.app); if (wall) { e.preventDefault(); wall.post('/open', { app: p, url: l.href }).catch(() => {}) } else if (full && p) { e.preventDefault(); sh(`open -a '${p}' || open '${cleanUrl(l.href)}'`).catch(() => {}) } });
let LE = null, LT = 'doors';
const lRead = () => { const R = [...$('lRows').children].map(li => { const [n, u] = li.querySelectorAll('input'); return LT === 'brands' ? n.value.trim() : { n: n.value.trim(), v: u.value.trim() } }); LE[LT] = LT === 'brands' ? R : R.map(x => /^app:/i.test(x.v) ? { n: x.n, a: x.v.slice(4).trim() } : { n: x.n, u: x.v, ...(LE[LT].find(o => o.u && o.u === x.v && o.a) ? { a: LE[LT].find(o => o.u === x.v).a } : {}) }) };
function lDraw() {
  const B = LT === 'brands', X = LE[LT]; document.querySelectorAll('[data-lt]').forEach(t => t.setAttribute('aria-pressed', t.dataset.lt === LT));
  $('lRows').innerHTML = X.map((x, i) => `<li><input id="ln${i}" data-live aria-label="Nama ${i + 1}" placeholder="Nama" maxlength="40" value="${esc(B ? x : x.n)}">${B ? '' : `<input id="lu${i}" data-live aria-label="Alamat ${i + 1}" placeholder="instagram.com/akun" maxlength="400" value="${esc(x.u || (x.a ? 'app:' + x.a : ''))}">`}<button type="button" data-lup="${i}" aria-label="Naikkan" ${i ? '' : 'disabled'}>&uarr;</button><button type="button" data-ldel="${i}" aria-label="Hapus">&times;</button></li>`).join('');
  $('lHint').textContent = { doors: 'Deretan tombol di bawah layar. Isi alamat web, atau app:Nama buat buka app Mac, misal app:Spotify.', apps: 'Pintasan di Dynamic island, maksimal 4.', brands: 'Pilihan label waktu nambah fokus.' }[LT];
  $('lAdd').disabled = X.length >= { doors: 14, apps: 4, brands: 20 }[LT];
}
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.id === 'lEdit') { LE = JSON.parse(JSON.stringify(LK())); LE.apps = LE.apps.slice(0, 4); LT = 'doors'; $('dlgL').querySelector('.err').textContent = ''; lDraw(); $('dlgL').showModal() }
  if (t.dataset.lt) { lRead(); LT = t.dataset.lt; lDraw() }
  if (t.dataset.lup) { lRead(); const k = +t.dataset.lup, X = LE[LT]; [X[k - 1], X[k]] = [X[k], X[k - 1]]; lDraw() }
  if (t.dataset.ldel) { lRead(); LE[LT].splice(+t.dataset.ldel, 1); lDraw() }
});
$('lAdd').onclick = () => { lRead(); LE[LT].push(LT === 'brands' ? '' : { n: '', u: '' }); lDraw(); $('ln' + (LE[LT].length - 1)).focus() };
$('dlgL').querySelector('form').onsubmit = async e => {
  e.preventDefault(); lRead(); const err = $('dlgL').querySelector('.err'), out = { brands: [...new Set(LE.brands.filter(Boolean))] };
  for (const k of ['doors', 'apps']) { out[k] = []; for (const x of LE[k]) { if (!x.n && !x.u && !x.a) continue; const u = x.u ? cleanUrl(x.u) : null; if (!x.n || x.u && !u || !x.u && !okApp(x.a)) { LT = k; lDraw(); return err.textContent = `Cek "${x.n || 'tanpa nama'}": nama dan alamatnya harus keisi bener.` } out[k].push({ n: x.n, ...(u ? { u } : {}), ...(okApp(x.a) ? { a: x.a } : {}) }) } }
  if (!out.brands.length) return err.textContent = 'Sisain minimal satu label brand.';
  if (needRoot($('dlgL')) && await save(mine('links').set(out))) $('dlgL').close(); else err.textContent ||= 'Belum kesimpan, coba lagi.';
};

/* ---------- Penyimpanan pribadi ---------- */
const mine = id => root.db.doc(`data/users/${root.id}/${id}`), list = n => root.db.collection(`data/users/${root.id}/lists/${n}`);
// RAW: salinan apa adanya dari penyimpanan, dipakai buat nyamain data dengan wallpaper.
const RAW = {}, READY = new Set();
const track = (name, s) => { if (s.metadata?.fromCache) return; if (s.docs) { for (const k in RAW) if (k.startsWith(name + '/')) delete RAW[k]; s.docs.forEach(d => RAW[name + '/' + d.id] = d.data()) } else if (s.exists) RAW[name] = s.data(); else delete RAW[name]; READY.add(name) };
async function boot() {
  const off = why => { S.off = true; drawLinks(); $('warn').hidden = false; $('warnText').textContent = why; $('rEmpty').hidden = false; if (S.routine === null) $('rEmpty').textContent = 'Rutinitas belum bisa dimuat.'; if (S.drives === null) $('dNote').textContent = 'Data drive belum bisa dimuat.' };
  const use = n => window.claude?.use ? claude.use(n).catch(() => null) : null;
  const [db, user] = await Promise.all([use('db'), use('user')]), id = await user?.id?.();
  if (!db || !id) return off('Data pribadi belum kebaca di tampilan ini. Buka lewat akun Claude lu.');
  root = { db, id };
  const slow = setTimeout(() => off('Data belum kejangkau. Yang tampil bisa jadi versi lama.'), 10000);
  const ok = s => { if (!s.metadata?.fromCache) { clearTimeout(slow); if (S.off) { S.off = false; $('warn').hidden = true } } };
  const bad = e => { clearTimeout(slow); off('Data berhenti nyambung (' + e.code + '). Buka ulang halaman ini.') };
  const rows = s => s.docs.map(d => ({ ...d.data(), id: d.id }));
  list('routine').onSnapshot(s => { track('lists/routine', s); ok(s); S.routine = rows(s).filter(r => r.t && (r.date || Array.isArray(r.days))); drawRoutine() }, bad);
  list('checks').onSnapshot(s => { track('lists/checks', s); if (Q.check) return; S.checks = {}; s.docs.forEach(d => S.checks[d.id] = d.data().ids || {}); drawRoutine() }, bad);
  list('tasks').onSnapshot(s => { track('lists/tasks', s); const old = S.tasks || []; S.tasks = rows(s).map(t => Q['task-' + t.id] && old.find(o => o.id === t.id) || t); if (!nat || lead) flush(); drawTasks() }, bad);
  list('drives').onSnapshot(s => { track('lists/drives', s); S.drives = rows(s); if (!s.metadata?.fromCache) S.drivesReady = true; drawDrives() }, bad);
  mine('claude').onSnapshot(s => { track('claude', s); S.claude = s.exists ? s.data() : null; if (!s.metadata?.fromCache) S.claudeReady = true; drawClaude() }, bad);
  mine('settings').onSnapshot(s => { track('settings', s); if (s.exists) S.cfg = { ...S.cfg, ...s.data() }; if (!$('setForm').contains(document.activeElement)) fillSet(); build.last = null; paint() }, bad);
  mine('links').onSnapshot(s => { track('links', s); S.links = s.exists ? s.data() : null; drawLinks() }, bad);
  mine('gcal').onSnapshot(s => { track('gcal', s); S.gcal = s.exists ? s.data() : null; drawRoutine(); drawGcal(); if (READY.has('gcal') && !gOnce) { gOnce = true; pullGcal() } }, bad);
  mine('note').onSnapshot(s => { track('note', s); if (s.metadata?.fromCache && !s.exists) return; $('note').disabled = false; if (!dirty && document.activeElement !== $('note')) $('note').value = s.exists ? s.data().text || '' : '' }, bad);
}

/* ---------- App Mac ---------- */
const sh = (cmd, timeout = 15000) => desk.childProcess.exec(`export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"; ${cmd}`, { timeout });
const note = body => { if (desk?.notification && !wallOn && store.get('rem', true)) desk.notification.show({ body: body.slice(0, 300) }).catch(() => {}) };
async function putDrive(d) {
  online.add(d.id); const o = (S.drives || []).find(x => x.id === d.id), doc = { ...d, ...(o?.label ? { name: o.name, label: true } : {}), ...(o?.hidden ? { hidden: true } : {}), ...(o?.url ? { url: o.url } : {}), ...(o?.g != null ? { g: o.g } : {}), at: Date.now(), src: 'auto' }; delete doc.id;
  if (!o || o.src !== 'auto' || Math.abs(o.free - d.free) > Math.min(d.total * .005, 2e9) || Date.now() - o.at > 3 * 36e5) await queue('drive-' + d.id, () => list('drives').doc(d.id).set(doc));
}
async function readDisks() {
  if (wallOn || !full || !root || !S.drivesReady) return; try {
    const L = C.parseDf((await sh('df -kP')).stdout); online = new Set([...online].filter(x => x.startsWith('rc-'))); for (const d of L) await putDrive({ ...d, kind: 'disk' }); readOnce = true; drawDrives();
  } catch (e) { $('dNote').textContent = 'Disk gagal dibaca: ' + e.message }
}
async function readCloud() {
  if (!full || !root || !S.drivesReady) return;
  for (const d of S.drives.filter(x => gUrl(x.url))) { try { await putDrive({ id: d.id, name: d.name, kind: 'cloud', ...await askGoogle(d.url) }); delete cloudErr[d.id] } catch (e) { cloudErr[d.id] = e.message } }
  drawDrives(); try {
    const r = await sh('command -v rclone >/dev/null && rclone listremotes'); 
    for (const n of r.stdout.split('\n').map(x => x.trim()).filter(x => /^[\w .@+-]+:$/.test(x)).slice(0, 8)) {
      const a = await sh(`rclone about "${n}" --json`, 40000); if (a.code) continue; const j = JSON.parse(a.stdout); if (!j.total) continue;
      const id = C.slug(n), old = S.drives.find(x => x.id === id); await putDrive({ id, name: old?.name || n.slice(0, -1), kind: 'cloud', total: j.total, free: j.free ?? j.total - j.used });
    }
  } catch {}
}
const UF = '~/.claude/dari-timur-usage.json', SF = '~/.claude/settings.json', SC = '~/.claude/dari-timur-status.sh';
async function readClaude() {
  if (wallOn || !full || !root || !S.claudeReady) return; try {
    if (!await desk.fs.exists(UF)) return; const at = Math.round((await desk.fs.stat(UF)).mtimeMs), u = C.parseUsage(await desk.fs.readFile(UF, 'utf8')); if (!u || S.claude && S.claude.at >= at) return;
    const same = S.claude?.src === 'auto' && JSON.stringify([S.claude.five, S.claude.week]) === JSON.stringify([u.five, u.week]) && at - S.claude.at < 6e5;
    if (!same) await queue('claude', () => mine('claude').set({ five: u.five || S.claude?.five || null, week: u.week || S.claude?.week || null, credit: S.claude?.credit || '', at, src: 'auto' }));
  } catch {}
}
const ours = s => s?.statusLine?.command?.includes('dari-timur-status.sh');
async function linkState() { try { $('cLink').hidden = !full || await desk.fs.exists(SF) && ours(JSON.parse(await desk.fs.readFile(SF, 'utf8'))) } catch { $('cLink').hidden = !full } }
$('cLink').onclick = () => { $('dlgC').querySelector('.err').textContent = ''; $('dlgC').showModal() };
$('cGo').onclick = async () => {
  const err = $('dlgC').querySelector('.err'); try {
    if (nat) { const r = await wall.post('/claude-link'); if (r.error) return err.textContent = r.error; $('dlgC').close(); $('cLink').hidden = true; $('cNote').textContent = 'Tersambung. Angka masuk setelah Claude Code dibuka di terminal dan ngirim satu pesan.'; return }
    if (!await desk.fs.exists('~/.claude')) return err.textContent = 'Claude Code belum pernah dipakai di Mac ini. Isi angka manual dulu, atau pasang Claude Code lalu balik ke sini.';
    let s = {}; if (await desk.fs.exists(SF)) { const raw = await desk.fs.readFile(SF, 'utf8'); try { s = raw.trim() ? JSON.parse(raw) : {} } catch { return err.textContent = 'settings.json ngga kebaca sebagai JSON, jadi ngga gw sentuh.' } if (s.statusLine && !ours(s)) return err.textContent = 'Lu udah punya status line sendiri. Ngga gw timpa, isi angka manual aja.'; await desk.fs.writeFile(SF + '.cadangan-dari-timur', raw) }
    await desk.fs.writeFile(SC, `#!/bin/sh\n# Dibuat app Dari Timur: simpan angka limit Claude ke file lokal.\ninput=$(cat)\ncase "$input" in *'"rate_limits"'*)\n  printf '%s' "$input" > "$HOME/.claude/dari-timur-usage.tmp" && mv "$HOME/.claude/dari-timur-usage.tmp" "$HOME/.claude/dari-timur-usage.json" ;;\nesac\necho "limit tersambung ke Dari Timur"\n`);
    await desk.fs.writeFile(SF, JSON.stringify({ ...s, statusLine: { type: 'command', command: 'sh ~/.claude/dari-timur-status.sh' } }, null, 2) + '\n');
    $('dlgC').close(); $('cLink').hidden = true; $('cNote').textContent = 'Tersambung. Angka masuk setelah Claude Code dibuka di terminal dan ngirim satu pesan.';
  } catch (e) { err.textContent = 'Gagal: ' + e.message }
};
/* ---------- Google Calendar ---------- */
// Dibaca lewat konektor Claude milik yang buka halaman, disalin ke data pribadi supaya island dan wallpaper ikut dapat.
const GC = 'Google Calendar'; let gOnce = false, gBusy = false, gErr = '';
const GMSG = { server_not_connected: 'Google Calendar belum nyambung di akun Claude lu. Cek Settings, bagian Connectors.', needs_reauth: 'Sambungan Google Calendar kedaluwarsa. Sambungin ulang di Settings, bagian Connectors.', approval_required: 'Izinnya belum dikasih. Klik lagi, lalu setujui.', consent_required: 'Izinnya belum dikasih. Klik lagi, lalu setujui.', not_in_manifest: 'Izinnya ditolak buat halaman ini.', blocked_by_policy: 'Tool kalendernya lagi dimatikan di pengaturan konektor.' };
function gcalItems(events, cal) {
  const out = [];
  for (const e of events || []) {
    if (!e?.start || e.status === 'cancelled' || e.eventType === 'WORKING_LOCATION') continue; const base = { title: String(e.summary || 'Tanpa judul').slice(0, 140), g: true, ...(/^https:\/\/(www|calendar)\.google\.com\//.test(e.htmlLink || '') ? { u: e.htmlLink } : {}) }, id = 'g-' + String(e.id).replace(/[^\w-]/g, '').slice(0, 90);
    const hm = d => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    if (e.start.dateTime) { const a = new Date(e.start.dateTime), b = e.end?.dateTime ? new Date(e.end.dateTime) : null; if (isNaN(a)) continue; out.push({ ...base, id, date: key(a), t: hm(a), rem: 10, ...(b && key(b) === key(a) && b > a ? { end: hm(b) } : {}) }) }
    else if (e.start.date) { const d = new Date(e.start.date + 'T12:00'), z = new Date((e.end?.date || e.start.date) + 'T12:00'); for (let i = 0; i < 22 && (i === 0 || d < z); i++) { out.push({ ...base, id: id + (i ? '-' + i : ''), date: key(d), t: '' }); d.setDate(d.getDate() + 1) } }
  }
  return out;
}
async function pullGcal(ask) {
  if (nat) { if (!ask) return; gBusy = true; gErr = ''; drawGcal(); try { gErr = (await wall.post('/calendar', { on: true })).error || '' } catch (e) { gErr = String(e?.message || e) } gBusy = false; return drawGcal() }
  if (wall || !root || gBusy || !READY.has('gcal') || !ask && !S.gcal?.on) return; gBusy = true; gErr = ''; drawGcal();
  try {
    const mcp = window.claude?.use ? await claude.use('mcp').catch(() => null) : null; if (!mcp) throw { code: 'none' };
    const get = async (tool, input) => { const r = await mcp.callTool(GC, tool, input, { cache: false }), p = r.payload ?? r.content?.find(x => x.type === 'text')?.text; return typeof p === 'string' ? JSON.parse(p) : p };
    const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return key(d) + 'T00:00:00' }, cals = ((await get('list_calendars', { pageSize: 50 })).calendars || []).filter(x => !/#holiday@/.test(x.id)).slice(0, 8), all = new Map(); let fails = 0, last;
    for (const cal of cals) try { const r = await get('list_events', { calendarId: cal.id, startTime: day(-1), endTime: day(21), orderBy: 'startTime', pageSize: 100 }); for (const x of gcalItems(r.events)) all.set(x.id, x) } catch (e) { fails++; last = e }
    if (cals.length && fails === cals.length) throw last; const lo = day(-1).slice(0, 10), items = [...all.values()].filter(x => x.date >= lo).sort((a, b) => (a.date + a.t).localeCompare(b.date + b.t)).slice(0, 250);
    if (!S.gcal?.on || JSON.stringify(S.gcal.items) !== JSON.stringify(items) || Date.now() - S.gcal.at > 36e5) await queue('gcal', () => mine('gcal').set({ on: true, at: Date.now(), items }));
  } catch (e) { gErr = e?.code === 'none' ? 'Tampilan ini belum bisa nyambung ke Google. Buka Dari Timur di claude.ai atau app Claude, lalu sambungin dari sana.' : GMSG[e?.code] || 'Google Calendar belum kebaca (' + (e?.code || e?.message || 'gangguan') + ').' }
  gBusy = false; drawGcal();
}
function drawGcal() {
  const g = S.gcal, on = !!g?.on; text('gBtn', on ? 'Kalender nyala' : 'Sambungkan kalender'); $('gBtn').hidden = isWall && !on;
  text('gSay', gBusy ? 'Lagi ngambil acara. Kalau muncul permintaan izin, setujui dulu.' : on ? `${(g.items || []).filter(x => x.date >= key(new Date())).length} acara sampai 3 minggu ke depan, diambil ${when(g.at)}. Ikut berubah otomatis.` : 'Acara dibaca dari app Kalender di Mac ini, lalu muncul di Jadwal, island, dan wallpaper. Cuma dibaca, ngga ada yang diubah.');
  text('gErr', gErr); text('gGo', gBusy ? 'Mengambil...' : on ? 'Ambil sekarang' : 'Sambungkan'); $('gGo').disabled = gBusy; $('gGo').hidden = isWall; $('gOff').hidden = !on;
}
$('gBtn').onclick = () => { drawGcal(); $('dlgG').showModal() }; $('gGo').onclick = () => root ? pullGcal(true) : text('gErr', 'Penyimpanan belum kejangkau. Coba lagi sebentar.');
$('gOff').onclick = async () => { if (nat) { await wall.post('/calendar', { on: false }).catch(fail); return $('dlgG').close() } if (root && await save(mine('gcal').set({ on: false, at: Date.now(), items: [] }))) $('dlgG').close() };
setInterval(() => pullGcal(), 6e5);

/* ---------- Wallpaper lewat Plash ---------- */
const WD = '~/Library/Application Support/DariTimur', WP = '~/Library/LaunchAgents/com.daritimur.wallpaper.plist', WU = 'http://127.0.0.1:4717', WS = `"$HOME/Library/Application Support/DariTimur`;
const WF = { 'server.pl': 'wall-server.txt', 'pasang.sh': 'wall-pasang.txt', 'copot.sh': 'wall-copot.txt', 'index.html': 'wall-index.txt', 'bridge.js': 'bridge.js', 'core.js': 'core.js', 'app.js': 'app.js' };
let wallOn = false, wallBusy = false, wallNote = '', wallSeen = null;
const canon = v => v && typeof v === 'object' ? Array.isArray(v) ? '[' + v.map(canon) + ']' : '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])) + '}' : JSON.stringify(v ?? null);
const hash = v => { if (v == null) return 0; const s = canon(v); let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { a = a * 33 ^ s.charCodeAt(i); b = b * 31 ^ s.charCodeAt(i) } return (a >>> 0).toString(36) + (b >>> 0).toString(36) };
// Tiga arah: bandingkan wallpaper, akun, dan keadaan terakhir yang sama. Kalau dua-duanya berubah, wallpaper yang menang.
async function syncWall() {
  if (!full || !root || READY.size < 9 || wallBusy || dirty || Object.keys(Q).length) return; wallBusy = true;
  try {
    const r = await sh(`curl -fs -m 4 ${WU}/state`, 8000); if (r.code || r.truncated) { wallOn = false; return } const st = JSON.parse(r.stdout), L = st.docs; wallOn = true; wallSeen = st.plash;
    online = new Set([...online].filter(x => S.drives?.find(d => d.id === x)?.kind === 'cloud').concat(st.online)); readOnce = true;
    let base = store.get('wallbase', {}); if (!Object.keys(L).length || !Object.keys(RAW).length) base = {};
    const old = key(new Date(Date.now() - 14 * 864e5)), ops = [], up = [], keys = new Set([...Object.keys(L), ...Object.keys(RAW), ...Object.keys(base)]);
    for (const k of keys) {
      if (k.startsWith('lists/checks/') && k.slice(13) < old) continue;
      const l = hash(L[k]), a = hash(RAW[k]), b = base[k] || 0;
      if (l === a) { l ? base[k] = l : delete base[k]; continue }
      if (l === b) ops.push({ path: k, data: RAW[k] ?? null }); else if (a === b || l) up.push(k); else ops.push({ path: k, data: RAW[k] });
    }
    if (ops.length) { const w = await desk.childProcess.exec(`curl -fs -m 6 -X POST -H 'X-Dari-Timur: 1' -H 'Content-Type: application/json' --data-binary @- ${WU}/batch`, { input: JSON.stringify({ ops }), timeout: 9000 }); if (!w.code) for (const o of ops) o.data ? base[o.path] = hash(o.data) : delete base[o.path] }
    for (const k of up) { const d = root.db.doc(`data/users/${root.id}/${k}`); if (!await save(L[k] ? d.set(L[k]) : d.delete())) break; if (L[k]) { RAW[k] = L[k]; base[k] = hash(L[k]) } else { delete RAW[k]; delete base[k] } }
    store.set('wallbase', base);
  } catch (e) { console.error(e) } finally { wallBusy = false }
}
async function writeWall() { // tulis hanya yang beda; kembalikan daftar file yang berubah
  const diff = []; await desk.fs.mkdir(WD, { recursive: true });
  for (const [to, from] of Object.entries(WF)) { const q = await fetch(from, { cache: 'no-store' }); if (!q.ok) throw new Error(`file ${from} ngga kebaca (${q.status})`); const t = await q.text(), p = `${WD}/${to}`; if (await desk.fs.exists(p) && await desk.fs.readFile(p, 'utf8') === t) continue; await desk.fs.writeFile(p, t); diff.push(to) }
  return diff;
}
async function drawWall() {
  const got = await desk.fs.exists(WP), plash = await desk.fs.exists('/Applications/Plash.app') || await desk.fs.exists('~/Applications/Plash.app'), v = (await sh('sw_vers -productVersion').catch(() => ({ stdout: '' }))).stdout.trim(), [M, m] = v.split('.').map(Number), store26 = M > 26 || M === 26 && m >= 4;
  $('wS1').textContent = got ? 'Terpasang. Server kecilnya nyala tiap Mac dihidupkan.' : 'Nyimpen file di folder Library lu, dan nyalain server kecil yang cuma bisa diakses dari Mac ini.';
  $('wGo').textContent = got ? 'Pasang ulang' : 'Pasang'; $('wGo').classList.toggle('main', !got); $('wOff').hidden = $('wSee').hidden = !got;
  $('wS2').textContent = plash ? 'Plash udah ada di Mac ini.' : v ? `Mac lu pakai macOS ${v}. ${store26 ? 'Ambil Plash dari App Store, gratis.' : 'Plash di App Store butuh macOS 26.4. Ambil versi yang cocok dari situs Plash.'}` : 'Ambil Plash dari App Store, gratis.';
  $('wPlash').hidden = plash; $('wPlash').href = store26 || !v ? 'https://apps.apple.com/app/plash/id1494023538' : 'https://sindresorhus.com/plash'; $('wAdd').disabled = !got || !plash; $('wErr').textContent = wallNote; wallNote = '';
  const run = plash && (await sh('pgrep -x Plash').catch(() => ({ code: 1 }))).code === 0; if (got) await syncWall(); const live = got && wallOn && wallSeen?.live;
  $('wS3').textContent = !got ? 'Pasang langkah pertama dulu.' : !wallOn ? 'Server wallpaper lagi mati. Klik Pasang ulang.' : !plash ? 'Pasang Plash dulu.' : !run ? 'Plash belum jalan. Klik tombol ini, nanti Plash kebuka sendiri.' : !live ? 'Plash jalan, tapi belum nampilin Dari Timur. Makanya Browsing Mode ngga ngefek.' : wallSeen.browsing ? 'Wallpaper hidup dan bisa diklik.' : 'Wallpaper hidup, mode klik lagi mati.';
  $('wBrowse').disabled = !live; $('wBrowse').textContent = live && wallSeen.browsing ? 'Matiin mode klik' : 'Nyalain mode klik'; $('wAdd').textContent = live ? 'Masukkan lagi' : 'Masukkan ke Plash'; $('wAdd').classList.toggle('main', !live); $('wBrowse').classList.toggle('main', !!live && !wallSeen.browsing);
}
const flipPlash = async () => { const r = await sh('open -g plash:toggle-browsing-mode'); if (r.code) throw new Error(r.stderr || 'Plash ngga jawab'); await new Promise(f => setTimeout(f, 2200)); await syncWall() };
// Catatan kondisi teknis di penyimpanan pribadi, biar masalah di Mac bisa dilacak tanpa nebak.
let lastDiag = '';
async function diag() {
  if (!full || !root) return; try {
    const o = await desk.window.getOptions().catch(e => ({ applied: e.message })), one = async c => { const r = await sh(c, 8000).catch(e => ({ code: -1, stdout: e.message })); return `${r.code}: ${r.stdout.trim().slice(-300)}` };
    const d = { applied: o.applied || null, mode: isle.app ? 'island' : 'biasa', want: isle.box, real: isle.real || await desk.window.getBounds().catch(() => null), thru: !!isle.thru, err: isle.err || '', scheme: getComputedStyle(document.documentElement).colorScheme, mac: await one('sw_vers -productVersion'), plash: await one('pgrep -x Plash'), pasang: await desk.fs.exists(WP), server: await one(`curl -s -m 3 -o /dev/null -w '%{http_code}' ${WU}/`), log: await one(`tail -n 4 ${WS}/server.log" 2>&1`), live: wallSeen || null };
    const j = JSON.stringify(d); if (j !== lastDiag) { lastDiag = j; await root.db.doc(`data/users/${root.id}/diag`).set({ ...d, at: Date.now() }) }
  } catch (e) { console.error(e) }
}
const wallAct = (b, label, fn) => async () => { const t = $(b).textContent; $(b).disabled = true; $(b).textContent = label; $('wErr').textContent = ''; try { await fn() } catch (e) { wallNote = 'Gagal: ' + e.message } $(b).disabled = false; $(b).textContent = t; await drawWall().catch(e => { $('wErr').textContent = e.message }) };
$('wallBtn').onclick = () => { $('dlgW').showModal(); drawWall().catch(e => { $('wErr').textContent = 'Gagal ngecek: ' + e.message }) };
$('wGo').onclick = wallAct('wGo', 'Memasang...', async () => { await writeWall(); const r = await sh(`sh ${WS}/pasang.sh"`, 45000); if (r.code) throw new Error((r.stdout + r.stderr).trim().slice(-240) || 'kode ' + r.code); await syncWall(); wallNote = wallOn ? 'Beres. Data lu udah disalin ke wallpaper.' : 'Terpasang, tapi datanya belum kesalin. Biarkan app ini kebuka sebentar.' });
$('wSee').onclick = wallAct('wSee', 'Membuka...', async () => { const r = await sh('open http://localhost:4717/'); if (r.code) throw new Error(r.stderr) });
$('wAdd').onclick = wallAct('wAdd', 'Mengirim...', async () => { await sh('pgrep -x Plash >/dev/null || { open -g -a Plash && sleep 2; }'); const r = await sh(`open 'plash:add?url=http%3A%2F%2Flocalhost%3A4717%2F&title=Dari%20Timur'`); if (r.code) throw new Error(r.stderr || 'Plash ngga nerima'); wallNote = 'Dikirim ke Plash. Kalau belum tampil, pilih Dari Timur dari ikon Plash di menu bar.' });
$('wBrowse').onclick = wallAct('wBrowse', 'Sebentar...', flipPlash);
$('wOff').onclick = wallAct('wOff', 'Mencopot...', async () => { await syncWall(); await sh(`sh ${WS}/copot.sh"`, 20000); wallOn = false; store.set('wallbase', {}); await desk.shell.trashItem(WP); await desk.shell.trashItem(WD); wallNote = 'Udah dicopot, filenya ada di Trash. Hapus juga Dari Timur dari daftar di Plash.' });
// Versi baru app ikut memperbarui file wallpaper yang sudah terpasang.
async function refreshWall() { try { if (!await desk.fs.exists(WP)) return; const d = await writeWall(); if (d.includes('server.pl')) await sh(`sh ${WS}/pasang.sh"`, 45000); await syncWall() } catch (e) { console.error(e) } }

let trayOn = false, trayText = '';
function tray() {
  if (lead && !fake) { const t = T.end ? `${(T.title || 'Timer').slice(0, 18)} ${Math.max(1, Math.ceil((T.end - Date.now()) / 6e4))} mnt` : S.nextText || ''; if (t !== trayText) { trayText = t; wall.post('/tray', { title: t }).catch(() => {}) } }
  if (!trayOn || fake) return; const l = claudeLeft(), title = (T.end ? `${(T.title || 'Timer').slice(0, 18)} ${Math.max(1, Math.ceil((T.end - Date.now()) / 6e4))} mnt` : `${S.nextText || 'Dari Timur'}${l === null ? '' : ` · Claude ${l}%`}`).slice(0, 30); const sig = title + JSON.stringify(S.links?.doors || 0); if (sig === trayText) return; trayText = sig;
  desk.tray.set({ title, toolTip: 'Sholat berikutnya dan sisa limit Claude', menu: [{ label: 'Buka Dari Timur', click: () => isle.app ? expand() : desk.window.show() }, { type: 'separator' }, { label: 'Halaman usage Claude', href: 'https://claude.ai/settings/usage' }, ...LK().doors.slice(0, 5).map(l => ({ label: l.n, href: cleanUrl(l.u || '') })).filter(l => l.href)] }).catch(() => { trayText = '' });
}
const MUSIC = a => `pgrep -x ${a} >/dev/null && osascript -e 'tell application "${a}" to return (player state as string) & linefeed & (name of current track) & linefeed & (artist of current track)'`;
let player = null, mOff = !store.get('music', false);
async function readMusic() {
  if (!full && !nat || mOff || isWall || document.hidden) return; let got = null;
  if (nat) { const m = await wall.post('/music', {}).catch(() => ({})); if (m.error) { $('mTitle').textContent = m.error; return } got = m.a ? m : null } else
  for (const a of ['Spotify', 'Music']) { const r = await sh(MUSIC(a), 8000).catch(() => null); if (r?.code === 0 && r.stdout.trim()) { const [state, t, by] = r.stdout.split('\n'); if (!got || state === 'playing') got = { a, state, t, by } } }
  player = got; $('mOn').hidden = true; document.querySelectorAll('[data-m]').forEach(b => b.hidden = !got);
  $('mTitle').textContent = got ? got.t : 'Ngga ada yang diputar. Buka Spotify atau Apple Music dulu.'; $('mArtist').textContent = got ? `${got.by}, ${got.state === 'playing' ? 'lagi diputar' : 'dijeda'}` : ''; drawIsle();
}
$('mOn').onclick = () => { mOff = false; store.set('music', true); readMusic() };
const music = async c => { if (player && nat) { await wall.post('/music', { a: player.a, cmd: c }).catch(() => {}); setTimeout(readMusic, 400) } else if (player) { await sh(`osascript -e 'tell application "${player.a}" to ${c}'`).catch(() => {}); setTimeout(readMusic, 400) } };
function drawIcon() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.beginPath(); x.roundRect(12, 12, 232, 232, 54); x.clip();
  let g = x.createLinearGradient(0, 0, 0, 160); g.addColorStop(0, '#33427a'); g.addColorStop(1, '#ff9466'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.fillStyle = '#ffe3a6'; x.beginPath(); x.arc(160, 126, 44, 0, 7); x.fill(); x.fillStyle = '#4a3a62'; x.beginPath(); x.moveTo(0, 160); x.quadraticCurveTo(60, 130, 86, 66); x.quadraticCurveTo(112, 136, 196, 162); x.fill();
  g = x.createLinearGradient(0, 158, 0, 256); g.addColorStop(0, '#8f5f6c'); g.addColorStop(1, '#0c3a46'); x.fillStyle = g; x.fillRect(0, 158, 256, 98); x.fillStyle = '#ffe3a6'; [[118, 172, 84], [132, 190, 60], [142, 208, 38]].forEach(r => { x.beginPath(); x.roundRect(r[0], r[1], r[2], 7, 4); x.fill() });
  return c.toDataURL('image/png');
}
const setup = (text, label, fn) => { $('setup').hidden = !text; $('setupText').textContent = text || ''; $('setupBtn').textContent = label || ''; $('setupBtn').hidden = !label; $('setupBtn').onclick = fn };
async function startMac() {
  const p = await desk.permissions.state(); full = p['full-access'] === 'granted'; trayOn = p['menu-bar'] === 'granted'; const rest = p.notifications;
  if (full && p.overlay === 'granted' && store.get('isle', false) && !isle.app) return location.reload();
  if (full) setup(); else if (p['full-access'] === 'prompt') setup('Izinkan app ini baca kapasitas disk, angka limit Claude, dan pasang info di menu bar.', 'Izinkan', async () => { await desk.permissions.request(['full-access', 'menu-bar', 'notifications', ...(store.get('isle', false) ? ['overlay'] : [])]).catch(e => fail(e)); startMac() });
  else setup('Izin baca disk lagi mati. Nyalain dari daftar izin app ini.', 'Buka izin', async () => { await desk.permissions.manage().catch(e => fail(e)); startMac() });
  $('remWrap').hidden = rest === 'unavailable'; $('dRead').hidden = $('music').hidden = $('wallBtn').hidden = !full; tray(); linkState(); readAll();
}
const readAll = async () => { await refreshWall(); await readDisks(); await readClaude(); readMusic(); await diag(); readCloud() };
$('dRead').onclick = async () => { $('dRead').disabled = true; if (nat) await wall.post('/read').catch(fail); await readDisks(); await readCloud(); $('dRead').disabled = false };
$('rem').checked = store.get('rem', true); $('rem').onchange = () => nat ? wall.post('/pref', { rem: $('rem').checked }) : store.set('rem', $('rem').checked);
async function bootMac() {
  if (wall) return;
  desk = window.claude?.use ? await claude.use('desktop').catch(() => null) : null;
  if (!desk?.fs) {
    const inst = desk?.install, st = await inst?.state?.().catch(() => null); // simpan rujukan: desk dikosongkan di bawah
    const TEXT = 'Pasang sebagai app Mac biar kapasitas disk, limit Claude, dan menu bar jalan otomatis.', HOW = 'Cara lain: buka menu artifact ini di app Claude desktop, lalu pilih Install as app.';
    const act = async (label, fn) => { $('setupBtn').disabled = true; $('setupBtn').textContent = label; let r; try { r = await fn() } catch (e) { r = 'failed'; console.error(e) } $('setupBtn').disabled = false; return r };
    const offer = (text = TEXT) => setup(text, 'Pasang di Mac', async () => {
      const r = await act('Nunggu jawaban lu...', () => inst.request());
      if (r === 'installed') ready(); else offer(r === 'cancelled' ? 'Belum jadi dipasang. Klik lagi kalau udah siap.' : `Pemasangan ngga berhasil. ${HOW}`);
    });
    const ready = (text = 'App Dari Timur udah terpasang di Mac ini. Disk dan limit Claude dibaca dari sana.') => setup(text, inst.open ? 'Buka app' : '', async () => {
      const r = await act('Membuka...', () => inst.open()); ready(r === 'opened' || r === 'cancelled' ? undefined : 'App-nya ngga kebuka dari sini. Buka Dari Timur lewat Spotlight atau folder Applications.');
    });
    if (st === 'available') offer(); else if (st === 'installed') ready();
    desk = null; return;
  }
  document.body.classList.add('app'); desk.app.dock.setIcon(drawIcon()).catch(() => {}); store.set('whole', false);
  const over = (await desk.permissions.state().catch(() => ({}))).overlay === 'granted', island = over && store.get('isle', false); if (!island) document.documentElement.classList.remove('glass'); const pin = over && !island && store.get('pin', false);
  const base = { width: 1360, height: 860, minWidth: 360, minHeight: 420 };
  await desk.window.setOptions(island ? { frame: false, transparent: true, alwaysOnTop: true, dragHeight: 0, hasShadow: false, roundedCorners: false, movable: false, resizable: false, fullscreenable: false, width: 216, height: 28, minWidth: 100, minHeight: 24 } : pin ? { frame: false, alwaysOnTop: true, dragHeight: 36, ...base } : { titleBarStyle: 'hiddenInset', dragHeight: 36, ...base }).then(r => { if (!island || r?.reloading) return; if (r?.applied === 'next_open') return document.documentElement.classList.remove('glass'), setup('Mode island aktif setelah app ini ditutup total (Cmd+Q) lalu dibuka lagi.'); return startIsle() }).catch(e => { console.error(e); document.documentElement.classList.remove('glass'); if (island || pin) { store.set('isle', false); store.set('pin', false); setup('Mode ini ditolak sama Claude desktop: ' + e.message, 'Muat ulang', () => location.reload()) } });
  $('mini').hidden = $('pin').hidden = false; $('pin').textContent = pin ? 'Lepas sematan' : 'Sematkan di atas';
  const mode = k => async () => { const v = !store.get(k, false) || k === 'isle'; if (v) { const s = await desk.permissions.request(['overlay']).catch(() => ({})); if (s.overlay !== 'granted') return setup('Izin jendela mengapung belum dikasih, jadi mode ini belum bisa jalan.', 'Buka izin', () => desk.permissions.manage().catch(() => {})) } store.set('pin', false); store.set('isle', false); store.set(k, v); location.reload() };
  $('isleBtn').onclick = mode('isle'); $('pin').onclick = mode('pin');
  let small = innerWidth < 600; const lab = () => $('mini').textContent = small ? 'Mode penuh' : 'Mode mini'; lab();
  $('mini').onclick = async () => { small = !small; lab(); scrollTo(0, 0); await desk.window.place(small ? { anchor: 'top_right', margin: 16, width: 400, height: 640 } : { anchor: 'center', width: 1360, height: 860 }).catch(() => {}) };
  startMac(); setInterval(readDisks, 3e5); setInterval(readClaude, 3e4); setInterval(readMusic, 15e3); setInterval(readCloud, 18e5); let beat = 0; setInterval(() => { if (wallOn || ++beat % 10 === 0) syncWall() }, 6000); setInterval(diag, 60000);
}

/* ---------- Dynamic island ---------- */
const TABS = ['Hari ini', 'Sholat', 'Fokus & jadwal', 'Claude', 'Drive'];
const isle = { on: false, app: false, open: false, held: false, tab: store.get('tab', 0), box: null };
const short = m => m >= 1440 ? `${m / 1440 | 0}h ${(m % 1440) / 60 | 0}j` : m >= 60 ? `${m / 60 | 0}j ${m % 60}m` : `${m}m`;
$('it').innerHTML = TABS.map((t, i) => `<button role="tab" data-tab="${i}">${t}</button>`).join('') + '<i></i><button id="iWall" hidden></button><button id="iPin" aria-pressed="false">Tahan</button><button id="iFull">Dasbor</button>';
$('iMin').innerHTML = dur(60);
function showTab(i) { isle.tab = i; store.set('tab', i); TABS.forEach((_, k) => { $('iv' + k).classList.toggle('on', k === i); $('it').children[k].setAttribute('aria-selected', k === i) }); drawIsle() }
const text = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v };
function drawIsle() {
  if (!isle.on) return; const d = now(), h = hours(d), P = C.prayers(d, S.cfg.lat, S.cfg.lon), t2 = new Date(d); t2.setDate(t2.getDate() + 1); const Q2 = C.prayers(t2, S.cfg.lat, S.cfg.lon);
  let i = P.list.findIndex(p => p[1] > h); const late = i < 0, n = late ? ['Subuh', Q2.list[0][1] + 24] : P.list[i]; if (late) i = 0;
  const mins = Math.max(1, Math.round(n[1] * 60) - (d.getHours() * 60 + d.getMinutes())), left = T.end ? Math.max(0, Math.ceil((T.end - Date.now()) / 1000)) : T.left, begun = T.end || T.left < T.len * 60, q = claudeLeft(), low = q !== null && q <= 20, play = player?.state === 'playing', nowM = d.getHours() * 60 + d.getMinutes(), done = S.checks[key(d)] || {}, soon = today().find(r => !done[r.id] && toMin(r.t) >= nowM && toMin(r.t) - nowM <= (r.date ? 60 : 5)), soonIn = soon ? toMin(soon.t) - nowM : 0;
  // Pil: yang paling mendesak tampil duluan.
  const pill = T.ring ? ['Waktu habis', T.title || 'Timer', 100, '#ff8a66'] : begun ? [T.title || 'Timer', (T.end ? '' : 'Jeda ') + fmt(left), 100 - left / (T.len * 60) * 100, '#ff8a66'] : mins <= 10 ? [`Sebentar lagi ${n[0]}`, short(mins), 100 - mins * 10, '#ffd27d'] : soon ? [soon.title, soonIn ? short(soonIn) : 'Sekarang', 100 - soonIn / 60 * 100, '#9fd0ff'] : play ? [player.t, `${n[0]} ${short(mins)}`, 0, '#7fd6c8'] : [`${n[0]} ${C.hm(n[1])}`, low ? `Claude ${q}%` : short(mins), 0, '#ffd27d'];
  text('ipL', pill[0]); text('ipR', pill[1]); $('ipD').style.setProperty('--p', pill[2] + '%'); $('ipD').style.setProperty('--c', pill[3]); $('isle').classList.toggle('warn', !begun && !play && low);
  $('ip').setAttribute('aria-expanded', isle.open); if (!isle.open) return;
  text('iClock', $('clock').textContent); text('iDate', d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })); text('iQ', q === null ? '' : `Claude sisa ${q}%`); $('iWall').hidden = !(wallOn && wallSeen?.live); text('iWall', wallSeen?.browsing ? 'Kunci wallpaper' : 'Klik wallpaper'); $('iWall').setAttribute('aria-pressed', !!wallSeen?.browsing);
  if (isle.tab === 0) {
    text('iSay', h < 4 || h >= 18.5 ? 'Selamat malam' : h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : 'Selamat sore'); text('iNext', `${n[0]} ${span(mins).trim()} lagi`);
    const alt = C.altitude(d, S.cfg.lat, S.cfg.lon), c = palette(alt), k = d.getHours() * 60 + d.getMinutes(); 
    if (isle.sky !== k) { isle.sky = k; const X = x => 14 + x / 24 * 212, Y = a => 84 - Math.sin(a * Math.PI / 180) * 58; let p = ''; const e = new Date(d); for (let m = 0; m < 1440; m += 20) { e.setHours(0, m, 0, 0); const a = C.altitude(e, S.cfg.lat, S.cfg.lon); if (a > 0) p += (p ? 'L' : 'M') + X(m / 60).toFixed(1) + ' ' + Y(a).toFixed(1) }
      const up = alt > -3, len = 24 - P.set + P.rise, pr = C.mod(h - P.set, 24) / len;
      $('iSky').innerHTML = `<defs><linearGradient id="ig" x2="0" y2="1"><stop stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient></defs><rect width="240" height="130" fill="url(#ig)"/><path d="${p}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.4" stroke-dasharray="1 5" stroke-linecap="round"/><circle cx="${up ? X(h) : 16 + pr * 208}" cy="${up ? Y(alt) : 84 - Math.sin(Math.min(1, pr) * Math.PI) * 50}" r="${up ? 9 : 7}" fill="${up ? '#ffe3a6' : '#efe8d4'}"/><path d="M-2 86Q22 74 36 50Q48 74 84 86Z" fill="${c[5]}"/><rect y="84" width="240" height="46" fill="${c[3]}"/>` }
    if (document.activeElement !== $('iNote') && $('iNote').value !== $('note').value) $('iNote').value = $('note').value; $('iNote').disabled = $('note').disabled;
    text('iName', T.title || 'Timer bebas'); text('iLeft', fmt(left)); text('iGo', $('tGo').textContent); text('iEnd', T.task ? 'Beres' : begun ? 'Ulang' : `${T.len} mnt`);
    const link = (full || nat) && mOff; $('iOn').hidden = !link; document.querySelectorAll('.im').forEach(b => b.hidden = !player); text('iPlay', play ? 'Jeda' : 'Putar'); text('iSong', player ? `${player.t}, ${player.by}` : !desk && !nat ? 'Musik tampil di app Mac' : link ? 'Spotify atau Apple Music' : 'Ngga ada musik yang diputar');
  } else if (isle.tab === 1) {
    const g = palette(C.altitude(d, S.cfg.lat, S.cfg.lon)), L = late ? Q2 : P, all = [L.list[0], ['Terbit', L.rise], ...L.list.slice(1)]; $('iv1').style.setProperty('--g0', g[0]); $('iv1').style.setProperty('--g1', g[1]);
    put('iv1', `<div class="c" id="iBig"><span>Menuju ${n[0]}</span><b>${short(mins)}</b><span>${late ? 'Besok ' : ''}${esc(S.cfg.place)}</span></div>` + all.map(([a, t]) => `<div class="c ${a === n[0] ? 'on' : !late && t < h ? 'past' : ''}">${a}<b>${C.hm(t)}</b></div>`).join(''));
  } else if (isle.tab === 2) {
    put('iTasks', openTasks().sort((a, b) => a.at - b.at).map(t => { const on = T.task === t.id; return `<li class="${t.done ? 'done' : ''}"><button class="tick" data-k="${esc(t.id)}" aria-pressed="${!!t.done}" aria-label="Tandai ${esc(t.title)}"><i></i></button><span class="grow">${esc(t.title)} <small>${esc(t.brand)}</small></span>${t.done ? '' : `<button data-go="${esc(t.id)}" class="${on ? '' : 'main'}">${on ? T.end ? 'Jeda' : 'Lanjut' : span(t.min || 60).trim()}</button>`}</li>` }).join('') || `<li><small>${S.tasks ? 'Belum ada fokus. Pilih maksimal tiga.' : 'Memuat fokus...'}</small></li>`);
    const ck = S.checks[key(d)] || {}, m = d.getHours() * 60 + d.getMinutes(), L = today().filter(r => !ck[r.id]), up = L.filter(r => toMin(r.t) >= m - 90);
    put('iRout', (up.length ? up : L).slice(0, 4).map(r => `<li><button class="tick" data-c="${esc(r.id)}" aria-pressed="false" aria-label="Tandai ${esc(r.title)}"><i></i></button><span>${esc(r.title)} <small>${esc(hour(r))}</small></span></li>`).join('') || '<li><small>Jadwal hari ini beres.</small></li>');
  } else if (isle.tab === 3) {
    const c = S.claude, row = (name, w) => { const l = C.left(w, Date.now()), r = w?.reset > Date.now() ? 'reset ' + short(Math.ceil((w.reset - Date.now()) / 6e4)) + ' lagi' : w?.reset ? 'sudah reset' : ''; return `<div class="c q ${l !== null && l <= 20 ? 'low' : ''}"><div><b>${name}</b><span>${r}</span></div><b class="big">${l === null ? 'Belum ada angka' : `Sisa ${l}%`}</b><div class="track"><i style="width:${l || 0}%"></i></div></div>` };
    put('iv3', row('Sesi 5 jam', c?.five) + row('Mingguan', c?.week) + `<div id="iFoot"><span>${c ? `${c.src === 'auto' ? 'Dari Claude Code' : 'Diisi manual'}, ${when(c.at)}${c.credit ? `. Kredit ${esc(c.credit)}` : ''}` : 'Isi manual atau sambungkan Claude Code dari Dasbor'}</span><a href="https://claude.ai/settings/usage">Halaman usage</a></div>`); $('iv3').style.gridTemplateRows = 'minmax(0,1fr) 22px';
  } else put('iv4', shown().slice(0, 6).map(x => { const ok = x.total && x.free != null, p = ok ? x.free / x.total * 100 : 0; return `<div class="c q ${ok && p <= 15 ? 'low' : ''}"><div><span>${esc(x.name)}${isG(x) ? '<small class="tag">Google Drive</small>' : ''}</span><b>${ok ? 'Sisa ' + C.bytes(x.free, x.kind) : 'Belum diisi'}</b></div><div class="track"><i style="width:${p}%"></i></div></div>` }).join('') || '<div class="c q">Belum ada drive</div>');
}
$('it').onclick = e => { const b = e.target.closest('button'); if (b?.dataset.tab) showTab(+b.dataset.tab) };
$('iGo').onclick = () => $('tGo').click(); $('iEnd').onclick = () => T.task ? markDone() : T.end || T.left < T.len * 60 ? release() : setLen({ 15: 25, 25: 30, 30: 60, 60: 15 }[T.len] || 60);
$('iOn').onclick = () => $('mOn').click(); $('iAdd').onclick = () => { S.day = 0; openRoutine(null) }; $('iNote').oninput = () => { $('note').value = $('iNote').value; $('note').oninput() };
$('iForm').onsubmit = e => { e.preventDefault(); const v = $('iTitle').value.trim(); if (!v) return; if (openTasks().length >= 3) return $('iTitle').value = '', $('iTitle').placeholder = 'Udah tiga, beresin satu dulu'; $('tTitle').value = v; $('tBrand').value = $('iBrand').value; $('tMin').value = $('iMin').value; $('taskForm').requestSubmit(); $('iTitle').value = '' };
// Buka tutup. Di app Mac jendelanya ikut melebar, jadi klik di luar pil tetap tembus ke app lain.
const SMALL = [216, 28], BIG = [780, 292];
async function fit([w, h]) { if (!isle.app) return; if (nat) return wall.post('/fit', { w, h, open: isle.open }).catch(() => {}); const D = await desk.screen.getAllDisplays().catch(() => []), a = D[0]?.workArea || { x: 0, y: 0, width: screen.availWidth }; const at = n => Math.round(a.x + (a.width - n) / 2); isle.box = { x: at(w), y: a.y, width: w, height: h }; await desk.window.setBounds(isle.box).catch(e => { isle.err = e.message }); let real = await desk.window.getBounds().catch(() => null); if (real && Math.abs(real.width - w) > 1) { await desk.window.setBounds({ x: at(real.width) }).catch(() => {}); real = await desk.window.getBounds().catch(() => real) } isle.real = real; isle.thru = !isle.open && real && real.height > h + 12; await desk.window.setIgnoreMouseEvents(!!isle.thru).catch(() => {}) }
let shut; const busy = () => isle.held || document.querySelector('dialog[open]') || document.hasFocus() && $('isle').contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
async function expand() { clearTimeout(shut); shut = 0; if (isle.open || !isle.on) return; isle.open = true; isle.sky = -1; await fit(BIG); if (!isle.open) return; $('isle').classList.add('open'); drawIsle() }
function collapse(force) { if (!isle.open || shut || !force && busy()) return; shut = setTimeout(() => { shut = 0; if (!force && busy()) return; isle.open = false; $('isle').classList.remove('open'); drawIsle(); setTimeout(() => { if (!isle.open) fit(SMALL) }, 280) }, force ? 0 : 320) }
$('isle').onmouseenter = expand; $('isle').onmouseleave = () => { if (!isle.app) collapse() }; $('ip').onclick = expand;
$('iWall').onclick = async () => { $('iWall').disabled = true; await (nat ? wall.post('/pref', { click: !prefs.click }) : flipPlash()).catch(console.error); $('iWall').disabled = false; drawIsle() };
$('iPin').onclick = () => { isle.held = !isle.held; $('iPin').setAttribute('aria-pressed', isle.held); text('iPin', isle.held ? 'Ditahan' : 'Tahan') };
document.addEventListener('pointerdown', e => { if (isle.on && !isle.app && isle.open && !$('isle').contains(e.target) && !e.target.closest('dialog,#isleBtn')) { document.activeElement?.blur?.(); collapse(true) } });
function demo(on) { isle.on = on; $('isle').hidden = !on; document.body.classList.toggle('demo', on); $('isleBtn').textContent = on ? 'Tutup island' : 'Dynamic island'; text('iFull', 'Tutup'); if (on) { showTab(isle.tab); expand() } else { isle.open = false; $('isle').classList.remove('open') } }
$('isleBtn').onclick = () => nat ? wall.post('/pref', { isle: !prefs.isle }) : demo(!isle.on); $('iFull').onclick = () => demo(false);
async function startIsle() {
  isle.on = isle.app = true; $('isle').hidden = false; document.body.classList.add('isle'); text('iFull', 'Dasbor'); showTab(isle.tab); await fit(SMALL);
  await desk.window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true }).catch(() => {});
  $('iFull').onclick = async () => { store.set('isle', false); await desk.window.setVisibleOnAllWorkspaces(false).catch(() => {}); await desk.window.setIgnoreMouseEvents(false).catch(() => {}); location.reload() };
  // Jendela yang ngga aktif belum tentu dikirimi gerakan mouse, jadi posisi kursor dicek sendiri.
  let near = 0, busyPoll = false; setInterval(async () => { if (busyPoll || !isle.box) return; busyPoll = true; const p = await desk.screen.getCursorScreenPoint().catch(() => null); busyPoll = false; if (!p) return; const b = isle.box, m = isle.open ? 14 : 0, inside = p.x >= b.x - m && p.x <= b.x + b.width + m && p.y >= b.y - 3 && p.y <= b.y + b.height + m; if (inside) { near++; clearTimeout(shut); shut = 0; if (near >= 2) expand() } else { near = 0; collapse() } }, 120);
  setInterval(() => { if (!isle.open) fit(SMALL) }, 60000);
}

/* ---------- App Mac sendiri ---------- */
function natInfo(i) {
  prefs = i.prefs; wallOn = !!prefs.wall; wallSeen = { live: wallOn, browsing: !!prefs.click }; for (const k in cloudErr) delete cloudErr[k]; Object.assign(cloudErr, i.cloudErr || {});
  if (nat === 'dash') { text('isleBtn', prefs.isle ? 'Matiin island' : 'Nyalain island'); text('wallBtn', prefs.wall ? 'Matiin wallpaper' : 'Nyalain wallpaper') } $('rem').checked = !!prefs.rem; $('cLink').hidden = isWall || !!i.claudeLinked; if (i.calErr) { gErr = i.calErr; drawGcal() } drawIsle();
}
function startNative() {
  wall.onShare(t => { const was = T.ring; T = { ...T, ...t }; store.set('timer', T); if (was && !T.ring && $('dlgT').open) $('dlgT').close(); if (!T.end && !T.ring && T.left >= T.len * 60) $('tState').textContent = ''; redraw() });
  if (nat === 'wall') return;
  setInterval(readMusic, 15e3); readMusic();
  if (nat === 'dash') {
    document.body.classList.add('app'); $('wallBtn').hidden = $('dRead').hidden = $('remWrap').hidden = $('music').hidden = false; $('wallBtn').onclick = () => wall.post('/pref', { wall: !prefs.wall });
    window.__dtSettings = () => { view(false); $('set').open = true; $('set').scrollIntoView({ block: 'center' }) }; return;
  }
  isle.on = isle.app = true; $('isle').hidden = false; document.body.classList.add('isle'); text('iFull', 'Dasbor'); showTab(isle.tab); fit(SMALL); $('iFull').onclick = () => { collapse(true); wall.post('/dash') };
  // Posisi kursor dicek app Mac, dikirim ke sini tiap berubah.
  window.__dtHover = on => { if (on) { clearTimeout(shut); shut = 0; expand() } else collapse() };
}

/* ---------- Detak ---------- */
let lastMin = -1; const said = new Set();
// Wallpaper: titipkan jadwal sholat dan rutinitas dua hari ke server, biar notifikasinya ngga tergantung halaman.
function agenda() {
  if (!wall || nat && !lead || !S.routine) return; const items = [];
  for (let i = 0; i < 2; i++) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i); const ck = S.checks[key(d)] || {}, at = m => +new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, m);
    for (const [n, t] of C.prayers(d, S.cfg.lat, S.cfg.lon).list) items.push({ at: at(Math.round(t * 60)), body: `Masuk waktu ${n}, ${C.hm(t)}.` });
    for (const r of dayList(d)) if (r.t && !ck[r.id]) items.push({ at: at(toMin(r.t) - (r.rem || 0)), body: remind(r) }) }
  wall.agenda(items.filter(x => x.at > Date.now()));
}
if (wall) {
  document.body.classList.toggle('wall', isWall); let seen = store.get('event', '');
  wall.on(i => {
    const d = isWall && i.dock || {}, k = [d.side, d.size].join(); if (wall.k !== k) { wall.k = k; pad = d.side === 'bottom' ? d.size : 0; const st = document.body.style; st.setProperty('--pb', pad + 'px'); st.setProperty('--pl', (d.side === 'left' ? d.size : 0) + 'px'); st.setProperty('--pr', (d.side === 'right' ? d.size : 0) + 'px'); build() }
    if (nat) natInfo(i); online = new Set(i.online); readOnce = true; drawDrives();
    const e = i.event; if (!e || e.id === seen) return; seen = e.id; store.set('event', seen); if (e.timer !== String(T.id || '')) return; // tombol di dialog Mac
    if (e.act === 'done') { if (T.end) finish(); markDone() } else if (e.act === 'off') { if (T.end) finish(); hush(); release() }
    else if (e.act === 'more') { if (T.end) finish(); if ($('dlgT').open) $('dlgT').close(); T = { ...T, ring: 0, len: 10, left: 600, end: e.end, from: e.end - 6e5 }; keep(); arm(); redraw() }
  });
}
function tick() {
  drawTimer(); const d = new Date(), m = d.getHours() * 60 + d.getMinutes(); if (m === lastMin || fake) return; const first = lastMin < 0; lastMin = m;
  paint(); drawRoutine(); drawTasks(); drawClaude(); drawDrives(); agenda(); if (first || !desk) return;
  for (const [n, t] of S.P.list) if (Math.round(t * 60) === m && !said.has(key(d) + n)) { said.add(key(d) + n); note(`Masuk waktu ${n}, ${C.hm(t)}.`) }
  const ck = S.checks[key(d)] || {}; for (const r of today()) if (toMin(r.t) - (r.rem || 0) === m && !ck[r.id] && !said.has(key(d) + r.id)) { said.add(key(d) + r.id); note(remind(r)) }
}
// Detak lewat Worker: tetap tepat walau jendela ketutup app lain.
try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),1000)'], { type: 'text/javascript' }))); w.onmessage = tick; w.onerror = () => setInterval(tick, 1000) } catch { setInterval(tick, 1000) }
fillSet(); view(isWall || store.get('home', true)); tick(); if (T.ring) alarm(false); document.fonts?.ready.then(build); boot(); nat ? startNative() : bootMac();
const wait = setInterval(() => { if (READY.size === 9) { clearInterval(wait); if (full) readAll() } }, 500);
window.__dt = { S, isle, set player(v) { player = v; drawIsle() }, get T() { return T }, paint, set fake(v) { fake = v; build.last = null; paint(); drawRoutine() } };
}
