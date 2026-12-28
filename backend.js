/* نسخه بدون سرور (GitHub Pages): نقشه، جست‌وجو، مسیر و باز کردن هر سرویس. قیمت زنده ندارد. */
import { CATALOG, publicInfo } from './lib/providers/catalog.mjs';
import { createGeo } from './lib/geo.mjs';
import { BALAD_KEY, BALAD_SEARCH } from './settings.js';

export const LIVE = false;
const geo = createGeo({ key: () => (BALAD_SEARCH ? BALAD_KEY : null) });
export async function api(path, data) {
  if (path === '/api/config') return { providers: CATALOG.map(publicInfo), balad: { map: BALAD_KEY || null, search: BALAD_SEARCH }, openDispatch: null };
  if (path === '/api/geo/reverse') return geo.reverse(data.lat, data.lng);
  if (path === '/api/geo/search') return geo.search(data.q);
  if (path === '/api/geo/route') return geo.route(data.origin, data.destination);
  throw new Error('این بخش در نسخه عمومی نیست');
}
export async function quotes({ mode, origin, destination }, signal, onOffers) {
  onOffers(CATALOG.filter((p) => p.mode === mode).map((p) => ({ provider: publicInfo(p), handoff: p.link({ origin, destination }), at: Date.now(), status: 'app_only', reason: '' })));
}
