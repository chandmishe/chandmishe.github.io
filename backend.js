/* نسخه بدون سرور (GitHub Pages). قیمت زنده فقط وقتی می‌آید که افزونه چندمیشه در کروم خود کاربر نصب باشد. */
import { CATALOG, publicInfo } from './lib/providers/catalog.mjs';
import { createGeo } from './lib/geo.mjs';
import { BALAD_KEY, BALAD_SEARCH } from './settings.js';

export const LOCAL = false, LIVE = !!document.documentElement.dataset.chandmishe;
const geo = createGeo({ key: () => (BALAD_SEARCH ? BALAD_KEY : null) });
export async function api(path, data) {
  if (path === '/api/config') return { providers: CATALOG.map(publicInfo), balad: { map: BALAD_KEY || null, search: BALAD_SEARCH }, openDispatch: null };
  if (path === '/api/geo/reverse') return geo.reverse(data.lat, data.lng);
  if (path === '/api/geo/search') return geo.search(data.q);
  if (path === '/api/geo/route') return geo.route(data.origin, data.destination);
  throw new Error('این بخش در نسخه عمومی نیست');
}
let seq = 0;
function extension(type, data, { signal, onData = () => {} } = {}) {
  const id = `${Date.now()}-${++seq}`;
  return new Promise((resolve, reject) => {
    const end = (fn, v) => { removeEventListener('message', hear); signal?.removeEventListener('abort', stop); fn(v); };
    const stop = () => end(reject, new DOMException('aborted', 'AbortError'));
    const hear = (e) => {
      if (e.source !== window || e.data?.from !== 'chandmishe-ext' || e.data.id !== id) return;
      const d = e.data.data;
      if (d.error) return end(reject, new Error(d.error));
      if (d.offers) onData(d.offers);
      if (d.done) end(resolve, d);
    };
    addEventListener('message', hear); signal?.addEventListener('abort', stop);
    window.postMessage({ to: 'chandmishe-ext', id, type, data }, location.origin);
  });
}
const bare = ({ mode, origin, destination }) => ({ mode, origin: { lat: origin.lat, lng: origin.lng }, destination: { lat: destination.lat, lng: destination.lng } });
export const login = (site, trip, phone, slot = 0) => extension('login', { site, phone, slot, trip: trip && bare(trip) });
export async function quotes(body, signal, onOffers) {
  if (LIVE) return void await extension('quotes', bare(body), { signal, onData: onOffers });
  onOffers(CATALOG.filter((p) => p.mode === body.mode).map((p) => ({ provider: publicInfo(p), handoff: p.link(body), at: Date.now(), status: 'app_only', reason: '' })));
}
