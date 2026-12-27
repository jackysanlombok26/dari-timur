// Hitungan murni: matahari, sholat, disk, limit. Tidak menyentuh halaman.
const Core = (() => {
  const R = Math.PI / 180, mod = (a, n) => ((a % n) + n) % n;
  // Deklinasi (derajat) dan equation of time (jam) untuk satu saat.
  function sun(date) {
    const d = date / 864e5 + 2440587.5 - 2451545;
    const g = mod(357.529 + .98560028 * d, 360) * R, q = mod(280.459 + .98564736 * d, 360);
    const l = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * R, e = (23.439 - 3.6e-7 * d) * R;
    let eot = q / 15 - mod(Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / R / 15, 24);
    if (eot > 12) eot -= 24; if (eot < -12) eot += 24;
    return { dec: Math.asin(Math.sin(e) * Math.sin(l)), eot };
  }
  const zone = date => -date.getTimezoneOffset() / 60;
  function altitude(date, lat, lon) {
    const s = sun(date), h = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
    const H = (h - (12 + zone(date) - lon / 15 - s.eot)) * 15 * R, f = lat * R;
    return Math.asin(Math.sin(f) * Math.sin(s.dec) + Math.cos(f) * Math.cos(s.dec) * Math.cos(H)) / R;
  }
  // Jam desimal lokal. Kriteria Kemenag: Subuh -20, Isya -18, Ashar bayangan 1x, ihtiyat 2 menit.
  function prayers(day, lat, lon) {
    const noonDay = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12);
    const s = sun(noonDay), f = lat * R, noon = 12 + zone(noonDay) - lon / 15 - s.eot;
    const arc = a => Math.acos(Math.max(-1, Math.min(1, (Math.sin(a * R) - Math.sin(f) * Math.sin(s.dec)) / (Math.cos(f) * Math.cos(s.dec))))) / R / 15;
    const ashar = Math.atan(1 / (1 + Math.tan(Math.abs(f - s.dec)))) / R, up = x => Math.ceil(x * 60 - 1e-6) / 60, i = 2 / 60;
    return { rise: noon - arc(-.8333), set: noon + arc(-.8333), list: [
      ['Subuh', up(noon - arc(-20) + i)], ['Dzuhur', up(noon + i + 1 / 60)], ['Ashar', up(noon + arc(ashar) + i)],
      ['Maghrib', up(noon + arc(-.8333) + i)], ['Isya', up(noon + arc(-18) + i)] ] };
  }
  const hm = h => { const m = mod(Math.round(h * 60), 1440); return String(m / 60 | 0).padStart(2, '0') + '.' + String(m % 60).padStart(2, '0') };
  const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'drive';
  // Keluaran `df -kP` macOS menjadi daftar drive yang relevan.
  function parseDf(text) {
    const box = x => (x.match(/^\/dev\/disk\d+/) || [''])[0], R = text.split('\n').map(l => l.match(/^(.+?)\s+(\d+)\s+(\d+)\s+(-?\d+)\s+(\d+)%\s+(\/.*)$/)).filter(Boolean), mac = box(R.find(m => m[6].trim() === '/System/Volumes/Data')?.[1] || '');
    return R.map(m => {
      const mount = m[6].trim(), main = mount === '/System/Volumes/Data';
      if (!main && !/^\/Volumes\/[^./][^/]*$/.test(mount)) return null;
      if (!main && mac && box(m[1]) === mac) return null; // partisi bawaan macOS, ruangnya sama dengan disk Mac
      const total = m[2] * 1024, free = Math.max(0, m[4] * 1024);
      if (total < 16e9) return null; // file .dmg yang lagi kebuka
      const name = main ? 'Mac (internal)' : mount.slice(9);
      return { id: main ? 'mac-internal' : slug(name), name, total, free };
    }).filter(Boolean);
  }
  function parseUsage(text) {
    const r = JSON.parse(text).rate_limits; if (!r) return null;
    const w = x => x && Number.isFinite(x.used_percentage) ? { used: Math.max(0, Math.min(100, x.used_percentage)), reset: (x.resets_at || 0) * 1000 } : null;
    const five = w(r.five_hour), week = w(r.seven_day);
    return five || week ? { five, week } : null;
  }
  // Setelah jam reset lewat, jendela itu dianggap kosong lagi.
  const left = (w, now) => !w ? null : w.reset && w.reset <= now ? 100 : Math.round(100 - w.used);
  const num = s => { const n = parseFloat(String(s).trim().replace(',', '.')); return Number.isFinite(n) ? n : null };
  // Google Drive menghitung 1 TB = 1024 GB, disk Mac 1000 GB.
  const tb = kind => kind === 'cloud' ? 2 ** 40 : 1e12;
  const bytes = (b, kind) => { const n = b / tb(kind); return n >= .9995 ? n.toFixed(2).replace('.', ',') + ' TB' : Math.round(n * (kind === 'cloud' ? 1024 : 1000)) + ' GB' };
  return { altitude, prayers, hm, slug, parseDf, parseUsage, left, num, bytes, tb, mod };
})();
if (typeof module !== 'undefined') module.exports = Core;
