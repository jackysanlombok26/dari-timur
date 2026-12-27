// Jembatan halaman dan app Mac. Data, alarm, disk, dan kalender dipegang app; halaman cuma tampilan.
{
  const PRE = 'data/users/lokal/', role = new URLSearchParams(location.search).get('v') || 'dash', subs = new Set(), hear = new Set();
  if (role === 'isle') document.documentElement.classList.add('glass');
  let docs = {}, pending = 0, info = null, up, first = new Promise(r => up = r), onT = null, tQ = null;
  const post = (path, body) => webkit.messageHandlers.dt.postMessage(JSON.stringify({ path, body: body || {} })).then(r => JSON.parse(r || '{}'));
  const cut = p => { if (!p.startsWith(PRE)) throw new TypeError('path ' + p); return p.slice(PRE.length) };
  const meta = { fromCache: false, hasPendingWrites: false }, one = k => ({ id: k.split('/').pop(), exists: k in docs, data: () => docs[k], metadata: meta });
  const many = c => ({ docs: Object.keys(docs).filter(k => k.startsWith(c + '/')).sort().map(one), metadata: meta });
  const fire = () => subs.forEach(f => f());
  // Pendengar cuma dipanggil kalau datanya beneran berubah.
  const listen = (get, next) => { let last; const f = () => { const s = get(), j = JSON.stringify(s.docs ? s.docs.map(d => [d.id, d.data()]) : [s.exists, s.data()]); if (j !== last) { last = j; next(s) } }; subs.add(f); queueMicrotask(f); return () => subs.delete(f) };
  const pull = first => post('/state', { first: !!first }).then(take); // first: minta juga status timer terakhir, cukup sekali waktu halaman dibuka
  function take(r) { if (pending || info && r.rev < info.rev) return; docs = r.docs; info = r; up(); fire(); hear.forEach(f => f(r)) }
  const write = async (k, data) => { data === null ? delete docs[k] : docs[k] = JSON.parse(JSON.stringify(data)); pending++; fire(); try { await post('/batch', { ops: [{ path: k, data }] }) } finally { if (!--pending) pull().catch(() => {}) } };
  const doc = p => { const k = cut(p); return { id: k.split('/').pop(), path: p, get: async () => one(k), set: d => write(k, d), delete: () => write(k, null), onSnapshot: next => listen(() => one(k), next) } };
  const db = { doc, collection: p => ({ doc: id => doc(p + '/' + (id || Date.now().toString(36) + Math.random().toString(36).slice(2, 8))), onSnapshot: next => listen(() => many(cut(p)), next) }) };
  let chain = Promise.resolve(), lastA = '';
  window.DT_WALL = {
    native: role, post, on: f => { hear.add(f); if (info) f(info) },
    timer: t => { chain = chain.then(() => post('/timer', t)).catch(() => {}) },
    agenda: items => { const j = JSON.stringify(items); if (j !== lastA) { lastA = j; post('/agenda', { items }).catch(() => { lastA = '' }) } },
    // Timer yang sama di island, dasbor, dan wallpaper. Perubahan beruntun dikirim sekali.
    share: T => { if (!tQ) queueMicrotask(() => { const t = tQ; tQ = null; chain = chain.then(() => post('/share', { T: t })).catch(() => {}) }); tQ = { ...T } },
    onShare: f => { onT = f }
  };
  // Dipanggil dari app Mac.
  window.__dtPush = take; window.__dtTimer = t => { if (!tQ) onT?.(t) };
  window.claude = { use: async n => n === 'db' ? (await first, db) : n === 'user' ? { id: async () => 'lokal' } : null };
  document.addEventListener('click', e => { const a = e.target.closest?.('a[href^="https://"]:not([data-app])'); if (a) { e.preventDefault(); post('/open', { url: a.href }).catch(() => {}) } }, true);
  pull(true).catch(() => setTimeout(() => pull(true), 800));
}
