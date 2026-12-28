/* نقشه: با کلید بلد، نقشه رسمی بلد؛ بدون کلید، همین استایل فارسی روی OpenFreeMap. */
const gl = window.maplibregl;
gl.setRTLTextPlugin(new URL('vendor/mapbox-gl-rtl-text.js', location.href).href, false);

const name = ['coalesce', ['get', 'name:fa'], ['get', 'name']];
const w = (...stops) => ['interpolate', ['exponential', 1.5], ['zoom'], ...stops];
const cls = (...c) => ['match', ['get', 'class'], c, true, false];
const POI = ['match', ['get', 'class'], ['hospital', 'pharmacy', 'doctors', 'clinic'], '#d6455d', ['park', 'garden', 'pitch', 'stadium'], '#3f9b58', ['railway', 'bus'], '#2f6fd0', ['school', 'college', 'library'], '#7a62c4', ['restaurant', 'cafe', 'fast_food', 'bakery', 'bar'], '#c9643b', '#76839a'];
const line = (id, filter, color, width, extra = {}) => ({ id, type: 'line', source: 'm', 'source-layer': 'transportation', filter, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': width }, ...extra });
const fill = (id, layer, color, filter, extra = {}) => ({ id, type: 'fill', source: 'm', 'source-layer': layer, ...(filter ? { filter } : {}), paint: { 'fill-color': color }, ...extra });
const text = (id, layer, size, color, o = {}) => ({ id, type: 'symbol', source: 'm', 'source-layer': layer, ...(o.filter ? { filter: o.filter } : {}), minzoom: o.min ?? 0, ...(o.max ? { maxzoom: o.max } : {}),
  layout: { 'text-field': name, 'text-font': [o.bold ? 'Noto Sans Bold' : 'Noto Sans Regular'], 'text-size': size, 'text-max-width': 8, ...o.layout }, paint: { 'text-color': color, 'text-halo-color': '#ffffff', 'text-halo-width': 1.6, ...o.paint } });
const BUSY = ['<=', ['get', 'rank'], ['step', ['zoom'], 4, 16, 10, 17, 40]]; // نزدیک‌تر، مکان‌های بیشتر
const MAIN = ['motorway', 'trunk'], MID = ['primary', 'secondary', 'tertiary'], SMALL = ['minor', 'service'];
const ownStyle = {
  version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: { m: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
  layers: [
    { id: 'land', type: 'background', paint: { 'background-color': '#f1f3f1' } },
    fill('green', 'landcover', '#d3ead0', ['match', ['get', 'class'], ['wood', 'grass'], true, false]),
    fill('use', 'landuse', '#e9ecec', cls('hospital', 'school', 'university', 'industrial', 'commercial', 'retail')),
    fill('park', 'park', '#cbe7c6'),
    fill('water', 'water', '#acd6ee'),
    fill('house', 'building', '#e4e7e8', null, { minzoom: 15 }),
    line('small-c', cls(...SMALL), '#d9dddf', w(13, 1, 16, 9, 18, 25), { minzoom: 13 }),
    line('mid-c', cls(...MID), '#cfd5d8', w(10, 1.6, 13, 6, 16, 18, 18, 42)),
    line('main-c', cls(...MAIN), '#a9b8d0', w(8, 1.4, 12, 6, 16, 23, 18, 50)),
    line('small', cls(...SMALL), '#ffffff', w(13, 0.6, 16, 7, 18, 22), { minzoom: 13 }),
    line('path', cls('path'), '#c9cfd2', w(15, 0.8, 18, 3), { minzoom: 15.5 }),
    line('mid', cls(...MID), '#ffffff', w(10, 1, 13, 4.4, 16, 15.5, 18, 38)),
    line('main', cls(...MAIN), '#d5dfef', w(8, 1, 12, 4.4, 16, 20, 18, 46)),
    { ...text('road', 'transportation_name', ['interpolate', ['linear'], ['zoom'], 12, 11, 17, 14], '#4d586b', { min: 12 }), layout: { 'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11, 17, 14], 'symbol-placement': 'line', 'symbol-spacing': 320 } },
    { id: 'poi-dot', type: 'circle', source: 'm', 'source-layer': 'poi', minzoom: 15.3, filter: BUSY, paint: { 'circle-radius': 4, 'circle-color': POI, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } },
    text('poi', 'poi', 11.5, POI, { min: 15.3, filter: BUSY, layout: { 'text-anchor': 'top', 'text-offset': [0, 0.7], 'text-optional': true } }),
    text('metro', 'poi', 12, '#2f6fd0', { min: 12.5, max: 15.3, bold: true, filter: ['==', ['get', 'class'], 'railway'] }),
    text('area', 'place', ['interpolate', ['linear'], ['zoom'], 11, 12, 15, 15], '#3b4659', { bold: true, min: 11, max: 16, filter: cls('suburb', 'neighbourhood', 'quarter', 'village') }),
    text('city', 'place', ['interpolate', ['linear'], ['zoom'], 6, 12, 11, 20], '#1c2740', { bold: true, max: 12.5, filter: cls('city', 'town') }),
  ],
};
/** زرد و کرم خیابان‌ها و زمین‌های بلد را با همان روشنی، خاکستری‌آبی می‌کند. */
const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
export function cool(c) {
  if (typeof c !== 'string' || !/^(#|rgb|hsl)/.test(c)) return c;
  probe.clearRect(0, 0, 1, 1); probe.fillStyle = '#000'; probe.fillStyle = c; probe.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data, hi = Math.max(r, g, b), lo = Math.min(r, g, b);
  if (hi - lo < 8 || hi !== r || lo !== b || (g - b) / (hi - lo) < 0.35) return c;
  return `hsla(216, 28%, ${((hi + lo) / 5.1).toFixed(1)}%, ${(a / 255).toFixed(2)})`;
}
const deep = (v) => (Array.isArray(v) ? v.map(deep) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x)])) : cool(v));
const calm = (s) => ({ ...s, layers: s.layers.map((l) => (/^(line|fill)$/.test(l.type) || l.id.startsWith('road-label')) && l.paint ? { ...l, paint: deep(l.paint) } : l) });
const EMPTY = { version: 8, sources: {}, layers: [{ id: 'land', type: 'background', paint: { 'background-color': '#eef1f4' } }] };
const BALAD = 'https://tile-vector.services.balad.ir/styles/vector.json';
/** استایل بلد را می‌گیرد؛ اگر کلید پذیرفته نشد null. */
export async function baladStyle(key) {
  try { const r = await fetch(`${BALAD}?api_key=${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(5000) }); const s = r.ok ? await r.json() : null; return s?.layers ? calm(s) : null; } catch { return null; }
}

export function createMap({ center, zoom, onStart, onStop, onReady }) {
  const map = new gl.Map({ container: 'map', style: EMPTY, center: [center.lng, center.lat], zoom, minZoom: 5, maxZoom: 18.5, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false });
  map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation();
  let credit, marks = [], route = null, ready = false;
  const setCredit = () => { if (credit) map.removeControl(credit); credit = new gl.AttributionControl({ compact: false, }); // منبع هر نقشه نام خودش را می‌آورد
   ; map.addControl(credit, 'bottom-right'); };
  map.on('styleimagemissing', (e) => { if (!map.hasImage(e.id)) map.addImage(e.id, { width: 1, height: 1, data: new Uint8Array(4) }); });
  map.on('movestart', onStart); map.on('moveend', onStop);
  const drawRoute = () => {
    if (!ready) return;
    const data = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: route?.line.map(([a, b]) => [b, a]) ?? [] } };
    if (map.getSource('route')) map.getSource('route').setData(data);
    else {
      map.addSource('route', { type: 'geojson', data });
      map.addLayer({ id: 'route-c', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': 9 } });
      map.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#1d5fd8', 'line-width': 5 } });
    }
    map.setPaintProperty('route', 'line-opacity', route?.real === false ? 0.35 : 1);
  };
  /** آیکون‌های زرد خود نقشه (مترو، ایستگاه تاکسی) آبی می‌شوند. */
  let blued = false, real = false;
  map.on('sourcedata', (e) => { if (real && e.tile && e.sourceId !== 'route') { real = false; map.once('render', () => setTimeout(onReady, 150)); } }); // با اولین تکه واقعی نقشه، پیام انتظار می‌رود
  const blueIcons = () => {
    if (blued || map.listImages().length < 10) return;
    blued = true;
    for (const id of map.listImages()) {
      const img = map.getImage(id), d = img?.data?.data; if (!d || img.sdf) continue;
      let hit = false; const out = new Uint8Array(d);
      for (let i = 0; i < out.length; i += 4) {
        const r = out[i], g = out[i + 1], b = out[i + 2], span = r - b;
        if (out[i + 3] < 8 || span < 60 || r < g || (g - b) / span < 0.62) continue;
        const l = (r + b) / 510; out[i] = 47 + l * 60; out[i + 1] = 95 + l * 60; out[i + 2] = 190 + l * 50; hit = true;
      }
      if (hit) map.updateImage(id, { width: img.data.width, height: img.data.height, data: out });
    }
  };
  map.on('style.load', () => { ready = true; drawRoute(); });
  map.on('styledata', blueIcons); map.on('idle', blueIcons); // آیکون‌ها کمی بعد از خود استایل می‌رسند
  const far = (p) => { const c = map.getCenter(); return Math.hypot(c.lat - p.lat, c.lng - p.lng) > 0.12; };
  return {
    map,
    center: () => { const c = map.getCenter(); return { lat: c.lat, lng: c.lng }; },
    to(p, z = 16, { offset = [0, 0], jump = false } = {}) { const o = { center: [p.lng, p.lat], zoom: z, offset }; jump || far(p) ? map.easeTo({ ...o, duration: 0 }) : map.easeTo({ ...o, duration: 450 }); },
    marks(list) { marks.forEach((m) => m.remove()); marks = list.map(({ p, html }) => { const element = document.createElement('div'); element.innerHTML = html; return new gl.Marker({ element }).setLngLat([p.lng, p.lat]).addTo(map); }); },
    route(r) { route = r; drawRoute(); },
    fit(points, padding) { const b = new gl.LngLatBounds(); points.forEach(([a, c]) => b.extend([c, a])); map.fitBounds(b, { padding, maxZoom: 15.5, duration: 450 }); },
    useBalad(style) { ready = blued = false; real = true; map.setStyle(style ?? ownStyle, { diff: false }); setCredit(); },
  };
}
