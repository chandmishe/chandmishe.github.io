import { PLACES } from './places.js';
import { I, vehicle } from './icons.js';
import { createMap, baladStyle } from './map.js';
import { LIVE, LOCAL, api, login as openLogin, quotes } from './backend.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fa = (n) => Number(n).toLocaleString('fa-IR');
const clock = (t) => new Date(t).toLocaleTimeString('fa-IR', { timeZone: 'Asia/Tehran', hour: '2-digit', minute: '2-digit' });
const norm = (s) => s.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\s‌]/g, '');
const STALE = 2 * 60_000, TEHRAN = { lat: 35.7219, lng: 51.4056 };

const MODES = {
  cab: { tab: 'ماشین', title: 'ماشین می‌خوام', from: 'کجا سوار می‌شی؟', to: 'کجا می‌ری؟' },
  bike: { tab: 'موتور', title: 'با موتور می‌رم', from: 'کجا سوار می‌شی؟', to: 'کجا می‌ری؟' },
  courier: { tab: 'پیک', title: 'بسته می‌فرستم', from: 'بسته رو از کجا بگیره؟', to: 'بسته رو کجا ببره؟' },
};
/** همسفر زبانه جداست، ولی قیمتش در همان پاسخ ماشین می‌آید و درخواست دوباره نمی‌خواهد. */
const TABS = [['cab', 'ماشین'], ['share', 'همسفر'], ['bike', 'موتور'], ['courier', 'پیک']].filter(([k]) => LIVE || k !== 'share');
const TILE = '#5b6b84', TILE_ON = '#1d5fd8';
const LEG = { quoting: 'استعلام قیمت', over_cap: 'ثبت نشد', quote_failed: 'ثبت نشد', create_failed: 'ثبت نشد', not_sent: 'ثبت نشد', creating: 'در حال ثبت', create_unknown: 'نامشخص',
  searching: 'دنبال راننده', accepted: 'راننده قبول کرد', cancelling: 'در حال لغو', cancelled: 'لغو شد', cancel_failed: 'لغو نشد، فعاله', expired: 'راننده پیدا نشد', finished: 'تمام شد', dismissed: 'بسته' };

const blank = () => ({ offers: {}, loading: false, picked: null, at: 0 });
const S = {
  step: 'origin', fresh: false, mode: 'cab', share: false, origin: null, destination: null, pin: null, routeInfo: null, sort: 'price',
  q: { cab: blank(), bike: blank(), courier: blank() }, pkg: { weightKg: '۱', valueToman: '', note: '' }, panel: null,
  demo: false, scenario: 'normal', config: null, disp: null,
  form: { cap: '', picks: null, senderName: '', senderPhone: '', receiverName: '', receiverPhone: '' },
};
const aborts = {};

let toastT;
const toast = (m) => { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 3500); };
const store = { get: () => { try { return JSON.parse(localStorage.recent ?? '[]'); } catch { return []; } }, set: (v) => { try { localStorage.recent = JSON.stringify(v); } catch { /* حافظه بسته است */ } } };
const remember = (p) => store.set([p, ...store.get().filter((x) => x.label !== p.label)].slice(0, 6));

/* ---------- نقشه ---------- */
const picking = () => S.step === 'origin' || S.step === 'destination';
const same = (a, b) => a && b && Math.hypot(a.lat - b.lat, a.lng - b.lng) < 0.00002;
let revT, revN = 0, target = null; // target: جایی که خود برنامه نقشه را می‌برد؛ توقف‌های وسط راه نام را پاک نکنند
const addressText = () => { const t = $('#addr'); if (t) { t.textContent = addrText(); t.classList.toggle('dim', !S.pin?.label); } const b = $('[data-act=confirm]'); if (b) { b.disabled = S.fresh; b.textContent = confirmText(); } };
const addrText = () => (S.fresh ? 'اسم جا یا خیابون رو جست‌وجو کن' : S.pin?.label ?? 'در حال پیدا کردن آدرس');
const confirmText = () => (S.fresh ? 'مقصد رو انتخاب کن' : S.step === 'origin' ? 'تایید مبدا' : 'تایید مقصد');
function pinMoved() {
  if (!picking()) return;
  $('#pin').classList.remove('up');
  if (S.fresh) return; // مقصد تا وقتی کاربر انتخابش نکرده خالی می‌ماند
  const c = M.center(), at = { lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6) };
  if (target) { if (same(at, target)) target = null; return; }
  if (same(at, S.pin)) return;
  S.pin = { ...at, label: null }; addressText(); clearTimeout(revT);
  const n = ++revN;
  revT = setTimeout(async () => {
    const r = await api('/api/geo/reverse', at).catch(() => ({ label: 'نقطه روی نقشه' }));
    if (n === revN && S.pin && !S.pin.label) { S.pin.label = r.label; addressText(); }
  }, 500);
}
const first = store.get()[0];
const M = createMap({ center: first ?? TEHRAN, zoom: first ? 16 : 14, onStart: (e) => { if (e.originalEvent) { target = null; if (picking()) S.fresh = false; } if (picking()) $('#pin').classList.add('up'); }, onStop: pinMoved, onReady: () => { $('#mapWait').hidden = true; } });
/** پین را روی نقطه می‌برد. نقطه بدون نام، بعد از ایستادن نقشه آدرس می‌گیرد. */
function goTo(p, zoom = 16) { S.fresh = false; ++revN; clearTimeout(revT); target = p.label ? p : null; S.pin = p.label ? { lat: p.lat, lng: p.lng, label: p.label } : null; M.to(p, zoom); addressText(); }

const dot = (k) => `<span class="mk ${k}"></span>`;
const marker = (k, p) => ({ p, html: dot(k) });
const lineOf = () => S.routeInfo?.line ?? [[S.origin.lat, S.origin.lng], [S.destination.lat, S.destination.lng]];
function fit() { const h = $('#map').clientHeight; M.fit([...lineOf(), [S.origin.lat, S.origin.lng], [S.destination.lat, S.destination.lng]], { top: Math.min(88, h * 0.27), bottom: S.demo ? 84 : Math.min(56, h * 0.2), left: 48, right: 48 }); }
let fitT; new ResizeObserver(() => { clearTimeout(fitT); fitT = setTimeout(() => { if (S.step === 'ride') fit(); }, 120); }).observe($('#map'));
function drawMap() {
  $('#pin').hidden = !picking(); $('#locate').hidden = !picking(); drawTrip();
  $('#pin').className = `pin ${S.step}`; $('#pinText').textContent = S.step === 'origin' ? 'مبدا' : 'مقصد';
  if (S.step === 'ride') {
    M.marks([marker('origin', S.origin), marker('destination', S.destination)]);
    M.route({ line: lineOf(), real: !!S.routeInfo }); fit();
  } else { M.marks(S.step === 'destination' && S.origin ? [marker('origin', S.origin)] : []); M.route(null); }
}
/** مسیر بالای نقشه: هر طرف برای تغییر، وسط برای مسیر برگشت. */
function drawTrip() {
  const t = $('#trip'); t.hidden = S.step !== 'ride'; if (t.hidden) return;
  const side = (k, n) => `<button data-edit="${k}" aria-label="تغییر ${n}، ${esc(S[k].label)}">${dot(k)}<span>${esc(S[k].label)}</span></button>`;
  t.innerHTML = `${side('origin', 'مبدا')}<button class="swap" data-swap aria-label="جابه‌جا کردن مبدا و مقصد">${I.swap}</button>${side('destination', 'مقصد')}`;
}
async function applyBalad(key, quiet) {
  const style = key ? await baladStyle(key) : null;
  if (key && !style && !quiet) { toast('بلد کلید نقشه رو نپذیرفت'); return false; }
  M.useBalad(style); return true;
}

/* ---------- مرحله‌ها ---------- */
function go(step, { push = true } = {}) {
  S.step = step; S.panel = null; S.fresh = step === 'destination' && !S.destination; $('#menuBtn').hidden = step === 'ride';
  if (push) history.pushState({ step }, '');
  document.body.dataset.step = step;
  $('#back').hidden = step === 'origin' || (step === 'dispatch' && S.disp?.activeCount > 0);
  render(); drawMap();
  if (picking()) { const p = S[step]; if (p) goTo(p); else if (step === 'destination' && S.origin) { S.pin = null; M.to(S.origin, 14.5, { offset: [0, -90] }); } }
  $('#sheet').focus({ preventScroll: true });
}
addEventListener('popstate', (e) => {
  const step = e.state?.step ?? 'origin';
  if ((step === 'ride' && !(S.origin && S.destination)) || (step === 'dispatch' && !S.disp) || (step === 'destination' && !S.origin)) return go('origin', { push: false });
  go(step, { push: false });
});
function confirmPin() {
  if (!S.pin) return;
  const p = { ...S.pin, label: S.pin.label ?? 'نقطه روی نقشه' }, other = S.step === 'origin' ? S.destination : S.origin;
  if (other && Math.hypot(p.lat - other.lat, p.lng - other.lng) < 0.001) return toast('مبدا و مقصد خیلی به هم نزدیک‌اند. نقشه رو جابه‌جا کن.');
  S[S.step] = p; if (p.label !== 'نقطه روی نقشه') remember(p);
  else api('/api/geo/reverse', { lat: p.lat, lng: p.lng }).then((r) => { p.label = r.label; remember(p); if (S.origin === p || S.destination === p) { if (S.step !== 'dispatch') drawMap(); } }, () => {}); // زود تایید شده؛ نامش بعدا می‌رسد
  resetQuotes();
  if (S.origin && S.destination) startRide(); else go(S.origin ? 'destination' : 'origin');
}
const resetQuotes = () => { for (const k in aborts) aborts[k].abort(); S.q = { cab: blank(), bike: blank(), courier: blank() }; S.routeInfo = null; };
function startRide(opts) {
  go('ride', opts); quote();
  const o = S.origin, d = S.destination;
  api('/api/geo/route', { origin: o, destination: d }).then((r) => { if (S.origin === o && S.destination === d) { S.routeInfo = r; if (S.step === 'ride') { drawMap(); render(); } } }, () => {});
}

/* ---------- قیمت ---------- */
const tripBody = (mode) => ({ mode, origin: S.origin, destination: S.destination, pkg: mode === 'courier' ? S.pkg : undefined, demo: S.demo, scenario: S.scenario });
async function quote(mode = S.mode) {
  aborts[mode]?.abort();
  const ac = aborts[mode] = new AbortController(), q = S.q[mode] = { ...blank(), loading: true, picked: S.q[mode].picked };
  if (S.step === 'ride') render();
  try {
    await quotes(tripBody(mode), ac.signal, (list) => {
      for (const o of list) { q.offers[o.provider.id] = o; if (o.status === 'ok') q.at = Math.min(q.at || Infinity, o.at); }
      if (S.step === 'ride' && S.mode === mode) render();
    });
  } catch (e) {
    if (ac.signal.aborted) return;
    q.failed = e.message === 'Failed to fetch' ? 'ارتباط با برنامه قطع شد' : e.message;
  }
  q.loading = false;
  if (S.step === 'ride' && S.mode === mode) render();
}
const providers = (mode = S.mode) => S.config.providers.filter((p) => p.mode === mode);
/** همه گزینه‌های همه سرویس‌ها در یک فهرست */
function rows(q = S.q[S.mode]) {
  const priced = [], other = [], waiting = [];
  for (const p of providers()) {
    const o = q.offers[p.id];
    if (!o) { if (q.loading) waiting.push(p); continue; }
    if (o.status !== 'ok') { other.push({ key: p.id, p, o }); continue; }
    for (const x of o.options ?? [{ id: 'main', name: p.name, sub: p.service, price: o.price, priceFrom: o.priceFrom, was: o.was }]) if (!!x.shared === S.share) priced.push({ key: `${p.id}:${x.id}`, p, o, x });
  }
  const by = S.sort === 'time' ? (r) => r.o.pickupMin ?? Infinity : (r) => r.x.price;
  priced.sort((a, b) => by(a) - by(b) || a.x.price - b.x.price);
  if (S.share) other.splice(0, other.length, ...other.filter((r) => r.o.status !== 'app_only'));
  const all = [...priced, ...other.filter((r) => r.o.status === 'app_only')];
  const cheap = priced.length ? Math.min(...priced.map((r) => r.x.price)) : null;
  // پیش‌فرض: ارزان‌ترین سفر بدون انتظار.
  const picked = all.find((r) => r.key === q.picked) ?? priced.find((r) => !r.x.slow) ?? priced[0] ?? all[0];
  return { priced, other, waiting, cheap, picked };
}

/* ---------- برگه پایین ---------- */
const modeTiles = () => `<div class="modes" role="group" aria-label="نوع درخواست">${Object.entries(MODES).map(([k, m]) => `<button data-mode="${k}" aria-pressed="${k === S.mode}">${vehicle(k, k === S.mode ? TILE_ON : TILE)}<span>${m.title}</span></button>`).join('')}</div>`;
const tabs = () => `<div class="tabs" style="--n:${TABS.length}" role="group" aria-label="نوع درخواست">${TABS.map(([k, t]) => `<button data-tab="${k}" aria-pressed="${k === (S.share ? 'share' : S.mode)}">${t}</button>`).join('')}</div>`;

let quickList = [];
const quickPlaces = () => [...store.get(), ...PLACES].filter((p, i, a) => a.findIndex((x) => x.label === p.label) === i && p.label !== (S[S.step] ?? (S.step === 'origin' ? first : null))?.label && p.label !== (S.step === 'origin' ? S.destination : S.origin)?.label).slice(0, 8);
function pickView() {
  const k = S.step, m = MODES[S.mode], quick = quickList = quickPlaces();
  return `<div class="body">${k === 'origin' ? modeTiles() : ''}
    <h1>${k === 'origin' ? m.from : m.to}</h1>
    <button class="field-btn" data-act="search">${dot(k)}<span id="addr" class="${S.pin?.label ? '' : 'dim'}">${esc(addrText())}</span>${I.search}</button>
    <div class="quick">${quick.map((p, i) => `<button data-quick="${i}">${esc(p.label)}</button>`).join('')}</div></div>
    <div class="foot"><button class="btn go" data-act="confirm" ${S.fresh ? 'disabled' : ''}>${confirmText()}</button></div>`;
}
const money = (n) => `${fa(n)} <small>تومان</small>`;

function rideRow(r, q) {
  const on = r.key === q.picked?.key, diff = r.x ? r.x.price - q.cheap : null;
  if (!r.x) return `<button class="opt" data-row="${r.key}" aria-pressed="${on}">${vehicle(S.mode, r.p.color)}<span class="who"><b>${r.p.name}</b><small>${esc(r.p.service)}</small></span><span class="cost none">قیمت در اپ</span></button>`;
  const { x, o } = r;
  return `<button class="opt" data-row="${r.key}" aria-pressed="${on}">${vehicle(S.mode, r.p.color, x.shared)}
    <span class="who"><b>${esc(x.name)}</b><small>${o.pickupMin != null ? `راننده تا ${fa(o.pickupMin)} دقیقه دیگه` : esc(x.sub)}</small></span>
    <span class="cost">${x.was ? `<s>${fa(x.was)}</s>` : ''}<b>${x.priceFrom ? `<small>${fa(x.priceFrom)} تا</small> ` : ''}${money(x.price)}</b>${diff === 0 && q.priced.length > 1 ? '<em>ارزان‌ترین</em>' : diff > 0 ? `<small class="diff">${fa(diff)} بیشتر</small>` : ''}</span></button>`;
}
const blocked = (r) => `<div class="blocked"><i style="background:${r.p.color}"></i><span><b>${r.p.name}</b><small>${esc(r.o.reason)}</small></span>${r.o.code === 'login' && LOCAL ? `<button class="btn small" data-login="${r.o.site}">باز کردن</button>` : ''}</div>`;

/** اپ اسنپ روی گوشی لینک را خودش می‌گیرد و شاید مسیر را پر نکند؛ این لینک حتما در مرورگر باز می‌شود. */
function webOnly(r) {
  const u = r.o.handoff, ua = navigator.userAgent;
  if (!u.startsWith('https://app.snapp.taxi/')) return null;
  if (/android/i.test(ua)) return `intent://${u.slice(8)}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(u)};end`;
  return /iphone|ipad|ipod/i.test(ua) ? `x-safari-${u}` : null;
}
function rideView() {
  const q = rows(), s = S.q[S.mode], times = q.priced.some((r) => r.o.pickupMin != null), old = s.at && Date.now() - s.at > STALE;
  const min = q.priced.find((r) => r.o.routeMin)?.o.routeMin, info = [S.routeInfo && `${fa(S.routeInfo.km)} کیلومتر`, min && `حدود ${fa(min)} دقیقه مسیر`].filter(Boolean).join('، ');
  const bad = q.other.filter((r) => r.o.status !== 'app_only'), app = q.other.filter((r) => r.o.status === 'app_only');
  const need = [...new Set(bad.filter((r) => r.o.code === 'login').map((r) => r.o.site))];
  const p = q.picked, ready = S.mode === 'courier' && readyList().length > 1;
  return `<div class="fixed">${tabs()}
      <div class="status"><span>${s.loading ? (q.priced.length ? 'بقیه قیمت‌ها در راهه' : 'دارم قیمت می‌گیرم') : info || (LIVE ? 'قیمت‌ها' : 'سرویس‌ها')}</span>
      ${!LIVE ? '' : `<button class="plain ${old ? 'old' : ''}" data-act="refresh" ${s.loading ? 'disabled' : ''}>${I.refresh}<span>${old ? 'قیمت‌ها قدیمی شد، تازه کن' : s.at ? `قیمت ساعت ${clock(s.at)}` : 'دوباره بگیر'}</span></button>`}</div>
      ${times ? `<div class="sorts"><button data-sort="price" aria-pressed="${S.sort === 'price'}">ارزان‌ترین</button><button data-sort="time" aria-pressed="${S.sort === 'time'}">زودتر به مبدا می‌رسه</button></div>` : ''}</div>
    <div class="body list" aria-live="polite">
      ${LIVE ? '' : '<p class="note">قیمت زنده هنوز وصل نیست. هر سرویس رو باز کنی، قیمتش رو همون‌جا می‌بینی.</p>'}
      ${LOCAL && S.mode === 'courier' ? `<button class="pkg" data-act="pkg">${I.edit}<span>بسته ${esc(S.pkg.weightKg)} کیلویی${S.pkg.note ? `، ${esc(S.pkg.note)}` : ''}</span></button>` : ''}
      ${q.priced.map((r) => rideRow(r, q)).join('')}
      ${q.waiting.map((w) => `<div class="opt wait" aria-label="در حال گرفتن قیمت ${w.name}">${vehicle(S.mode, '#cfd7e2')}<span class="who"><b>${w.name}</b><small>در حال گرفتن قیمت</small></span><span class="bar"></span></div>`).join('')}
      ${bad.filter((r, i) => bad.findIndex((x) => x.o.site && x.o.site === r.o.site) === i || !r.o.site).map(blocked).join('')}
      ${!LOCAL && !s.loading && need.length ? phoneForm(need) : ''}
      ${app.map((r) => rideRow(r, q)).join('')}
      ${S.share && (q.priced.length || s.loading || !q.other.length) ? `<p class="note">${q.priced.length || s.loading ? 'با مسافر دیگه هم‌مسیر می‌شی؛ ممکنه بیشتر منتظر بمونی.' : 'برای این مسیر همسفر پیدا نشد. زبانه «ماشین» رو ببین.'}</p>` : ''}
      ${s.failed ? `<p class="empty">${esc(s.failed)}</p>` : ''}
      ${S.mode === 'courier' && q.priced.some((r) => r.o.environment === 'web') ? '<p class="note">وزن و ارزش بسته در این قیمت‌ها حساب نشده. قیمت نهایی رو در اپ می‌بینی.</p>' : ''}
      ${p?.x && !['main', '1', 'STANDARD'].includes(p.x.id) && !p.p.note ? `<p class="note">در اپ، «${esc(p.x.name)}» رو انتخاب کن.</p>` : ''}
      ${p?.p.note ? `<p class="note">${esc(p.p.note)}</p>` : ''}
    </div>
    <div class="foot">${p && webOnly(p) ? `<a class="plain" href="${esc(webOnly(p))}">مسیر توی اپ اسنپ پر نشد؟ با نسخه وب باز کن</a>` : ''}${ready ? '<button class="btn line" data-act="race">اولین راننده‌ای که قبول کرد</button>' : ''}
      ${p ? `<a class="btn go" data-act="open" href="${esc(p.o.handoff)}" target="_blank" rel="noopener noreferrer">ادامه در ${esc(p.p.name)}${p.x ? `، ${fa(p.x.price)} تومان` : ''}</a>` : `<button class="btn go" disabled>${s.loading ? 'منتظر اولین قیمت' : q.other.length ? 'فعلا قیمتی نرسید' : 'گزینه‌ای برای این مسیر نیست'}</button>`}</div>`;
}

/* بسته و «اولین راننده» */
const readyList = () => providers('courier').filter((p) => S.demo || p.dispatch?.ok);
const input = (n, label, v, extra = '') => `<label class="field">${label}<input name="${n}" value="${esc(v)}" ${extra}></label>`;
const pkgView = () => `<form class="body" id="pkgForm"><h1>چی می‌فرستی؟</h1><div class="grid2">${input('weightKg', 'وزن (کیلوگرم)', S.pkg.weightKg, 'inputmode="decimal" required')}${input('valueToman', 'ارزش (تومان)', S.pkg.valueToman, 'inputmode="numeric" placeholder="اختیاری"')}</div>${input('note', 'داخل بسته', S.pkg.note, 'placeholder="مثلا مدارک"')}<button class="btn go">گرفتن قیمت</button></form>`;
function raceView() {
  const f = S.form;
  return `<form class="body" id="raceForm"><h1>اولین راننده‌ای که قبول کرد</h1><p class="note">در همه سرویس‌های انتخابی درخواست ثبت می‌شه. راننده اول که قبول کنه، بقیه لغو می‌شن.</p>
    <div class="checks">${readyList().map((p) => `<label><input type="checkbox" name="p" value="${p.id}" ${f.picks?.includes(p.id) ?? true ? 'checked' : ''}><span>${p.name}</span></label>`).join('')}</div>
    ${input('cap', 'سقف قیمت (تومان)', f.cap, 'inputmode="numeric" required')}
    <div class="grid2">${input('senderName', 'نام فرستنده', f.senderName, 'required')}${input('senderPhone', 'موبایل فرستنده', f.senderPhone, 'inputmode="tel" required')}${input('receiverName', 'نام گیرنده', f.receiverName, 'required')}${input('receiverPhone', 'موبایل گیرنده', f.receiverPhone, 'inputmode="tel" required')}</div>
    <p class="note">اگه دو راننده هم‌زمان قبول کنن، شاید لغو یکی ممکن نباشه یا هزینه داشته باشه. همین‌جا می‌بینی کدوم فعاله.</p>
    <button class="btn go">تایید و پیدا کردن راننده</button></form>`;
}
function dispatchView() {
  const d = S.disp, w = d.legs.find((l) => l.providerId === d.winner), live = d.legs.filter((l) => l.active !== 'no');
  const T = {
    searching: ['دنبال راننده می‌گردیم', 'با اولین قبول، بقیه لغو می‌شن.', 'seek'],
    settling: [`راننده ${w?.name} قبول کرد`, 'داریم بقیه درخواست‌ها رو لغو می‌کنیم.', 'won'],
    won: [`راننده ${w?.name} قبول کرد`, 'بقیه درخواست‌ها بسته شدند. فقط همین یکی فعاله.', 'won'],
    conflict: [w ? `${w.name} قبول کرد، ولی ${fa(live.length - 1)} درخواست دیگه هنوز بازه` : `${fa(live.length)} درخواست هنوز بازه`, `هنوز فعال یا نامشخص: ${live.filter((l) => l !== w).map((l) => l.name).join('، ')}. دوباره لغو کن یا در اپ خودش ببند.`, 'bad'],
    stopping: ['در حال بستن درخواست‌ها', 'تا تایید لغو هر سرویس صبر کن.', 'seek'],
    none: ['درخواست بازی نداری', d.stopReason === 'timeout' ? 'راننده‌ای قبول نکرد و همه بسته شدند.' : 'هیچ درخواستی فعال نیست.'],
    winner_lost: [`سفارش ${w?.name} بسته شد`, 'بعد از قبول راننده لغو شد. الان راننده‌ای نداری.', 'bad'],
    finished: ['بسته تحویل شد', w?.name ?? '', 'won'],
  }[d.phase];
  return `<div class="body"><div class="state ${T[2] ?? ''}" role="status"><h1>${T[0]}</h1><p>${T[1]}</p></div>
    ${[...d.legs].sort((a, b) => (b === w) - (a === w)).map((l) => `<div class="leg"><i style="background:${l.color}"></i><span><b>${l.name}</b>${l.price ? `<small>${fa(l.price)} تومان</small>` : ''}${l.message ? `<small>${esc(l.message)}</small>` : ''}${l.active !== 'no' && l.orderId ? `<small>شماره سفارش: <bdi>${esc(l.orderId)}</bdi></small>` : ''}
      ${l.canRetryCancel ? `<button class="btn small danger" data-cancel="${l.providerId}">دوباره لغو کن</button>` : l.state === 'create_unknown' ? `<button class="btn small" data-dismiss="${l.providerId}">در اپ دیدم، بازه نیست</button>` : ''}</span>
      <em class="${l.active} ${l.state}">${LEG[l.state] ?? l.state}</em></div>`).join('')}</div>
    <div class="foot">${['searching', 'settling'].includes(d.phase) && !d.winner ? '<button class="btn danger" data-act="stop">لغو همه</button>' : ''}${['won', 'none', 'winner_lost', 'conflict', 'finished'].includes(d.phase) ? '<button class="btn line" data-act="again">برگشت به قیمت‌ها</button>' : ''}</div>`;
}

function render() {
  const el = $('#sheet'), top = $('.list', el)?.scrollTop ?? 0;
  const a = document.activeElement, key = el.contains(a) && ['data-row', 'data-mode', 'data-tab', 'data-act', 'data-sort'].map((k) => a.hasAttribute(k) && `[${k}="${a.getAttribute(k)}"]`).find(Boolean);
  if (S.panel && el.contains(a) && a.matches('input')) return; // وسط تایپ، فرم دوباره ساخته نشود
  $('#demoBar').hidden = !S.demo;
  el.dataset.view = S.panel ?? S.step;
  el.innerHTML = '<button class="grab" data-act="grab" aria-label="بزرگ و کوچک کردن"></button>' + (S.panel === 'pkg' ? pkgView() : S.panel === 'race' ? raceView() : picking() ? pickView() : S.step === 'ride' ? rideView() : dispatchView());
  const l = $('.list', el); if (l) l.scrollTop = top;
  if (key) $(key, el)?.focus({ preventScroll: true });
}

/* ---------- جست‌وجو ---------- */
let hits = [];
function showHits(list, note) {
  hits = list;
  $('#hits').innerHTML = list.map((p, i) => `<button data-hit="${i}">${p.recent ? I.clock : I.place}<span><b>${esc(p.label)}</b>${p.sub ? `<small>${esc(p.sub)}</small>` : ''}</span></button>`).join('') + (note ? `<p class="empty">${note}</p>` : '');
}
function localHits() {
  const t = norm($('#q').value), list = [...store.get().map((p) => ({ ...p, recent: true })), ...PLACES].filter((p, i, a) => a.findIndex((x) => x.label === p.label) === i && norm(p.label).includes(t));
  showHits(list, t && !list.length ? '«جست‌وجو» رو بزن تا در کل تهران بگردم.' : '');
}
function openSearch() { $('#q').value = ''; $('#q').placeholder = S.step === 'origin' ? 'مبدا، مثلا خیابان بهشتی' : 'مقصد، مثلا سعادت‌آباد'; localHits(); $('#search').showModal(); $('#q').focus(); }
let typeT;
$('#q').oninput = () => { localHits(); clearTimeout(typeT); if (S.config.balad.search && $('#q').value.trim().length > 1) typeT = setTimeout(() => $('#searchForm').requestSubmit(), 350); }; // پیشنهاد هنگام تایپ فقط با سرویس بلد مجاز است
$('#searchClose').innerHTML = I.back; $('#searchClose').onclick = () => $('#search').close();
$('#searchForm').onsubmit = async (e) => {
  e.preventDefault(); const q = $('#q').value.trim(); if (q.length < 2) return;
  clearTimeout(typeT); if (!hits.length) showHits([], 'در حال جست‌وجو');
  try { const r = await api('/api/geo/search', { q }); if ($('#q').value.trim() === q) showHits(r, r.length ? '' : 'چیزی پیدا نشد. نام خیابان یا محله رو امتحان کن، یا نقشه رو جابه‌جا کن.'); }
  catch (err) { showHits([], `${esc(err.message)}. نقشه رو با دست جابه‌جا کن.`); }
};
$('#hits').onclick = (e) => { const b = e.target.closest('[data-hit]'); if (!b) return; const p = hits[b.dataset.hit]; $('#search').close(); goTo(p); };

/* ---------- منو ---------- */
function openMenu() {
  const names = { normal: 'عادی', one_error: 'خطای یک سرویس', race: 'قبول هم‌زمان دو راننده', cancel_fail: 'لغو ناموفق', lost_create: 'نرسیدن جواب ثبت', nobody: 'هیچ راننده‌ای قبول نمی‌کند' };
  if (!LOCAL) {
    $('#menu').innerHTML = `<div class="menu-head"><h1>درباره</h1><button class="plain" data-menu="close" aria-label="بستن">${I.close}</button></div>
      <p>یک بار مبدا و مقصد رو بذار، بعد همون مسیر رو در هر سرویس باز کن.</p>
      <p class="note">این سایت مستقله و به اسنپ، تپسی، الوپیک یا بلد وابسته نیست. مکان‌های اخیر فقط در مرورگر خودت می‌مونن.</p>${LIVE ? '' + phoneForm(['snapp', 'tapsi']) : ''}
      <button class="row" data-menu="clear"><span>مکان‌های اخیر</span><span class="act">پاک کردن</span></button>`;
    if (!$('#menu').open) $('#menu').showModal();
    return;
  }
  const b = S.config.balad, open = $('#menu details')?.open;
  $('#menu').innerHTML = `<div class="menu-head"><h1>تنظیمات</h1><button class="plain" data-menu="close" aria-label="بستن">${I.close}</button></div>
    <div class="accounts"><p class="note">برای دیدن قیمت‌ها، یک بار وارد حساب هر سرویس شو. کد ورود رو فقط توی سایت خودش می‌زنی.</p>
    <button class="row" data-login="snapp"><span>حساب اسنپ</span><span class="act">باز کردن</span></button><button class="row" data-login="tapsi"><span>حساب تپسی</span><span class="act">باز کردن</span></button></div>
    <details ${open ? 'open' : ''}><summary class="row"><span>نقشه و جست‌وجوی بلد<small>${b.map ? 'نقشه روشنه' : 'نقشه خاموشه'}، ${b.search ? 'جست‌وجو روشنه' : 'جست‌وجو خاموشه'}</small></span>${I.chevron}</summary>
    <form id="baladForm" class="balad"><p class="note">کلید رایگان رو از <a href="https://services.balad.ir/dashboard/signup" target="_blank" rel="noopener noreferrer">پنل بلد</a> بگیر و اینجا بذار.</p><label class="field">کلید عمومی، برای نقشه<input name="map" autocomplete="off" dir="ltr" placeholder="${b.map ? 'ثبت شده' : ''}"></label><label class="field">کلید خصوصی، برای جست‌وجو<input name="api" type="password" autocomplete="off" dir="ltr" placeholder="${b.search ? 'ثبت شده' : ''}"></label><button class="btn line">ثبت کلید</button></form></details>
    <label class="row"><span>حالت آزمایشی<small>با قیمت و راننده ساختگی، برای دیدن «اولین راننده‌ای که قبول کرد»</small></span><span class="switch"><input type="checkbox" id="demo" ${S.demo ? 'checked' : ''}></span></label>
    ${S.demo ? `<label class="field">سناریو<select id="scenario">${Object.entries(names).map(([k, v]) => `<option value="${k}" ${k === S.scenario ? 'selected' : ''}>${v}</option>`).join('')}</select></label>` : ''}
    <button class="row" data-menu="clear"><span>مکان‌های اخیر</span><span class="act">پاک کردن</span></button>`;
  if (!$('#menu').open) $('#menu').showModal();
}
$('#menuBtn').innerHTML = I.menu; $('#menuBtn').onclick = openMenu;
$('#menu').onclick = (e) => {
  if (e.target === $('#menu')) return $('#menu').close();
  const b = e.target.closest('button'); if (!b || b.form) return;
  if (b.dataset.login) return login(b.dataset.login);
  if (b.dataset.menu === 'clear') { store.set([]); toast('مکان‌های اخیر پاک شد'); if (picking()) render(); }
  $('#menu').close();
};
$('#menu').onsubmit = async (e) => {
  e.preventDefault(); const f = Object.fromEntries([...new FormData(e.target)].map(([k, v]) => [k, v.trim()]).filter(([, v]) => v));
  if (!Object.keys(f).length) return toast('یکی از کلیدها رو وارد کن');
  const b = $('button', e.target); b.disabled = true;
  if (f.map && !(await applyBalad(f.map))) { b.disabled = false; return; }
  try { S.config.balad = await api('/api/balad', f); toast('کلید بلد ثبت شد'); openMenu(); } catch (err) { toast(err.message); b.disabled = false; }
};
$('#menu').onchange = (e) => {
  if (e.target.id === 'demo') S.demo = e.target.checked; else if (e.target.id === 'scenario') S.scenario = e.target.value; else return;
  for (const k in aborts) aborts[k].abort(); S.q = { cab: blank(), bike: blank(), courier: blank() }; openMenu();
  if (S.step === 'ride') quote(); else if (S.step !== 'dispatch') render();
};
const NAMES = { snapp: 'اسنپ', tapsi: 'تپسی' }, logging = new Set();
const login = async (site, phone, slot) => {
  if (logging.has(site)) return;
  if (!LOCAL) logging.add(site); if (S.step === 'ride') render();
  let ok = false;
  try {
    const r = await openLogin(site, S.step === 'ride' ? { mode: S.mode, origin: S.origin, destination: S.destination } : null, phone, slot);
    if (r.opened) return toast('پنجره کروم باز شد. بعد از انجام کار، قیمت‌ها رو تازه کن.');
    ok = r.ok;
  } catch (e) { toast(e.message); } finally { logging.delete(site); if (S.step === 'ride') render(); }
  if (ok) { toast(`وارد ${NAMES[site]} شدی`); if (S.step === 'ride') quote(); }
};
/** شماره یک بار؛ افزونه آن را در صفحه رسمی هر سرویس می‌زند. شماره ذخیره نمی‌شود و به سرور چندمیشه نمی‌رود. */
const phoneForm = (sites) => {
  const busy = sites.filter((x) => logging.has(x)), names = (l) => l.map((x) => NAMES[x]).join(' و ');
  if (busy.length) return `<p class="note" role="status">کد پیامکی رو توی پنجره ${names(busy)} بزن. بعدش قیمت‌ها همین‌جا میان.</p>`;
  return `<form class="phone" data-sites="${sites.join()}"><label class="field">شماره موبایلت<input name="phone" type="tel" inputmode="tel" autocomplete="tel" dir="ltr" placeholder="۰۹۱۲۳۴۵۶۷۸۹" required></label>
    <button class="btn go">گرفتن کد ${names(sites)}</button><p class="note">شماره فقط به ${names(sites)} می‌ره و کد رو توی پنجره خودشون می‌زنی. با ادامه، قوانین ${sites.length > 1 ? 'هر دو' : 'اون سرویس'} رو قبول می‌کنی.</p></form>`;
};
document.addEventListener('submit', (e) => {
  const f = e.target; if (!f.matches('form.phone')) return;
  e.preventDefault(); e.stopPropagation();
  const phone = f.elements.phone.value.replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^\d+]/g, '').replace(/^(\+98|0098|98)(?=9)/, '0').replace(/^9/, '09');
  if (!/^09\d{9}$/.test(phone)) return toast('شماره موبایل رو کامل بزن، مثل ۰۹۱۲۳۴۵۶۷۸۹');
  if ($('#menu').open) $('#menu').close();
  f.dataset.sites.split(',').forEach((x, i) => login(x, phone, i));
}, true);

/* ---------- رویدادها ---------- */
async function poll(id) {
  clearTimeout(poll.t);
  try { S.disp = await api(`/api/dispatch/${id}`); const j = JSON.stringify(S.disp); if (S.step === 'dispatch' && j !== poll.last) { poll.last = j; $('#back').hidden = S.disp.activeCount > 0; render(); } } catch (e) { toast(e.message); }
  if (S.disp?.activeCount || ['searching', 'settling', 'stopping'].includes(S.disp?.phase)) poll.t = setTimeout(() => poll(id), 1000);
}
const act = async (path) => { try { await api(`/api/dispatch/${S.disp.id}/${path}`, {}); poll(S.disp.id); } catch (e) { toast(e.message); } };
const sheetTall = (v) => { document.body.classList.toggle('tall', v); };

$('#sheet').addEventListener('click', (e) => {
  const b = e.target.closest('button,a'); if (!b) return; const d = b.dataset;
  if (d.mode || d.tab) { S.share = d.tab === 'share'; S.mode = S.share ? 'cab' : d.mode ?? d.tab; render(); if (S.step === 'ride' && !S.q[S.mode].loading && !Object.keys(S.q[S.mode].offers).length) quote(); return; }
  if (d.row) { S.q[S.mode].picked = d.row; return render(); }
  if (d.quick) return goTo(quickList[d.quick]);
  if (d.sort) { S.sort = d.sort; return render(); }
  if (d.login) return login(d.login);
  if (d.cancel) return act(`cancel/${d.cancel}`);
  if (d.dismiss) return act(`dismiss/${d.dismiss}`);
  switch (d.act) {
    case 'grab': return sheetTall(!document.body.classList.contains('tall'));
    case 'search': return openSearch();
    case 'confirm': return confirmPin();
    case 'refresh': return quote();
    case 'pkg': case 'race': S.panel = d.act; $('#back').hidden = false; return render();
    case 'stop': return act('stop');
    case 'again': return S.origin && S.destination ? (go('ride'), quote()) : go('origin');
    case 'open': {
      const { picked } = rows();
      if (picked?.p.transfer === 'none') navigator.clipboard.writeText(`مبدا: ${S.origin.label} (${S.origin.lat},${S.origin.lng})\nمقصد: ${S.destination.label} (${S.destination.lat},${S.destination.lng})`).then(() => toast('مسیر کپی شد. در اپ مبدا و مقصد رو وارد کن.'), () => {});
    }
  }
});
$('#sheet').addEventListener('submit', async (e) => {
  e.preventDefault(); const f = new FormData(e.target);
  if (e.target.id === 'pkgForm') { document.activeElement.blur(); S.pkg = Object.fromEntries(f); S.panel = null; return quote('courier'); }
  const { p, ...rest } = Object.fromEntries(f); Object.assign(S.form, rest, { picks: f.getAll('p') });
  const { cap, picks, ...contact } = S.form, btn = $('.btn.go', e.target); btn.disabled = true;
  try { S.disp = await api('/api/dispatch', { ...tripBody('courier'), cap, contact, confirm: true, providers: picks }); document.activeElement.blur(); poll.last = ''; go('dispatch'); poll(S.disp.id); }
  catch (err) { toast(err.message); btn.disabled = false; }
});
/* کشیدن برگه با انگشت */
let y0 = null;
$('#sheet').addEventListener('touchstart', (e) => { y0 = e.target.closest('.list') ? null : e.touches[0].clientY; }, { passive: true });
$('#sheet').addEventListener('touchend', (e) => { if (y0 == null) return; const dy = e.changedTouches[0].clientY - y0; if (Math.abs(dy) > 40) sheetTall(dy < 0 && S.step === 'ride'); }, { passive: true });

$('#trip').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.edit) return go(b.dataset.edit);
  [S.origin, S.destination] = [S.destination, S.origin]; resetQuotes(); startRide({ push: false });
};
$('#back').innerHTML = I.back;
$('#back').onclick = () => { if (S.panel) { S.panel = null; return render(); } if (S.step === 'ride') return go('destination'); if (S.step === 'dispatch') return go('ride'); go('origin'); };
$('#locate').innerHTML = I.target;
const locate = (quiet) => navigator.geolocation?.getCurrentPosition((p) => { if (picking()) goTo({ lat: p.coords.latitude, lng: p.coords.longitude }, 17); }, () => { if (!quiet) toast('دسترسی به موقعیت داده نشد. نقشه رو جابه‌جا کن.'); }, { timeout: 8000, enableHighAccuracy: true });
$('#locate').onclick = () => locate(false);

/* ---------- شروع ---------- */
setInterval(() => { if (S.step === 'ride' && !S.panel) render(); }, 30_000);
try {
  S.config = await api('/api/config');
  history.replaceState({ step: 'origin' }, '');
  go('origin', { push: false });
  applyBalad(S.config.balad.map, true);
  if (S.config.openDispatch) { S.disp = await api(`/api/dispatch/${S.config.openDispatch}`); S.mode = 'courier'; go('dispatch'); poll(S.disp.id); }
  else {
    if (first) S.pin = { ...first }; addressText(); pinMoved();
    navigator.permissions?.query({ name: 'geolocation' }).then((r) => { if (r.state === 'granted') locate(true); }, () => {});
  }
} catch { $('#sheet').innerHTML = '<p class="empty">برنامه بالا نیومد. سرور رو دوباره اجرا کن.</p>'; }
