import { requestJson } from './http.mjs';

// با کلید بلد، جست‌وجو و آدرس از سرویس رسمی بلد می‌آید؛ بدون کلید یا اگر بلد جواب نداد، از Nominatim.
// نام آدرس از Nominatim و خط مسیر از OSRM، هر دو روی داده OpenStreetMap.
// قانون Nominatim: حداکثر یک درخواست در ثانیه و بدون پیشنهاد هنگام تایپ؛ پس جست‌وجو فقط با دکمه است و جواب‌ها نگه داشته می‌شوند.
const NOM = 'https://nominatim.openstreetmap.org', OSRM = 'https://router.project-osrm.org';
const headers = globalThis.document ? {} : { 'User-Agent': 'chandmishe-web/0.1' }; // مرورگر خودش نشانی سایت را می‌فرستد
const BOX = '50.9,36.0,51.8,35.4';

export function placeLabel(r) {
  const a = r.address ?? {}, area = a.neighbourhood ?? a.quarter ?? a.suburb ?? a.city;
  const parts = [r.name, a.road, area].filter(Boolean);
  return [...new Set(parts)].slice(0, 2).join('، ') || 'نقطه روی نقشه';
}

const TEHRAN = '51.3890,35.7000';
const balad = (request, key, url, params) => request(`${url}?${new URLSearchParams(params)}`, { headers: { ...headers, Authorization: `Bearer ${key}` }, timeoutMs: 6000 });
/** آدرس بلد «تهران، محله، خیابان، ...» است؛ دو جزء آخر برای مسافر کافی است. */
export const shortAddress = (s) => String(s ?? '').split('،').map((x) => x.trim()).filter((x, i, a) => x && x !== 'تهران' && a.indexOf(x) === i).slice(-2).join('، ') || 'نقطه روی نقشه';
/** تهران، کرج، ری، شهریار و اطراف؛ بلد نتیجه شهرهای دور را هم می‌فرستد. */
const near = (r) => r.lat > 35.2 && r.lat < 36.2 && r.lng > 50.6 && r.lng < 52.2;
const areaOf = (s) => String(s ?? '').split(/[،,]/).map((x) => x.trim()).filter((x) => x && !/^(استان |شهر )?تهران$/.test(x)).join('، ');
export const checkBalad = (key, request = requestJson) => balad(request, key, 'https://reverse-geocoding.services.balad.ir/v1/', { location: TEHRAN });

export function createGeo({ request = requestJson, gapMs = 1100, key = () => null } = {}) {
  const viaBalad = async (kind, value, first, second) => {
    const k = key();
    if (k) try { return await memo(`b:${kind}:${value}`, () => first(k)); } catch (e) { console.error('بلد جواب نداد:', e.code ?? 'error'); }
    return second();
  };
  const cache = new Map(); let last = Promise.resolve();
  const memo = (key, fn) => {
    if (!cache.has(key)) {
      if (cache.size > 300) cache.delete(cache.keys().next().value);
      cache.set(key, fn().catch((e) => { cache.delete(key); throw e; }));
    }
    return cache.get(key);
  };
  const once = (path, params) => {
    const run = last.then(() => request(`${NOM}/${path}?${new URLSearchParams({ format: 'jsonv2', 'accept-language': 'fa', addressdetails: 1, ...params })}`, { headers, timeoutMs: 6000 }));
    last = run.then(() => {}, () => {}).then(() => new Promise((r) => setTimeout(r, gapMs).unref?.()));
    return run;
  };
  // سرویس عمومی گاهی یک درخواست را بی‌جواب می‌گذارد؛ بار دوم معمولا زود جواب می‌دهد.
  const nominatim = (path, params) => once(path, params).catch((e) => { if (e.code === 'timeout' || e.code === 'network') return once(path, params); throw e; });
  const inTehran = (q) => (/تهران|کرج/.test(q) ? q : `${q} تهران`);
  const baladSearch = (q) => viaBalad('s', q, async (k) => ((await balad(request, k, 'https://search.services.balad.ir/v5/service/', { text: q, camera: TEHRAN, limit: 10 }))?.results ?? [])
    .map((r) => ({ label: r.maintext, sub: areaOf(r.subtitle), lat: Number(r.center_point?.[1]), lng: Number(r.center_point?.[0]) })) // center_point = [lng, lat]
    .filter((r) => r.label && near(r)), () => search(q));
  const baladReverse = (lat, lng) => viaBalad('r', `${lat.toFixed(4)},${lng.toFixed(4)}`, async (k) => ({ label: shortAddress((await balad(request, k, 'https://reverse-geocoding.services.balad.ir/v1/', { location: `${lng.toFixed(5)},${lat.toFixed(5)}` }))?.formatted_address) }), () => reverse(lat, lng));
  const search = (q) => memo(`s:${q}`, async () => (await nominatim('search', { q: inTehran(q), limit: 8, viewbox: BOX, bounded: 1 }))
      .map((r) => ({ label: placeLabel(r), sub: [r.address?.road, r.address?.neighbourhood, r.address?.suburb].filter((x) => x && x !== r.name).slice(0, 2).join('، '), lat: Number(r.lat), lng: Number(r.lon) })));
  const reverse = (lat, lng) => memo(`r:${lat.toFixed(4)},${lng.toFixed(4)}`, async () => ({ label: placeLabel(await nominatim('reverse', { lat: lat.toFixed(5), lon: lng.toFixed(5), zoom: 17 })) }));
  return {
    search: baladSearch, reverse: baladReverse,
    route: (a, b) => memo(`o:${a.lat},${a.lng};${b.lat},${b.lng}`, async () => {
      const r = (await request(`${OSRM}/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`, { headers, timeoutMs: 8000 })).routes[0];
      return { km: Math.round(r.distance / 100) / 10, line: r.geometry.coordinates.map(([x, y]) => [y, x]) };
    }),
  };
}
