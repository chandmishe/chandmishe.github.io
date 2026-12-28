// فقط داده و لینک؛ هم سرور از آن استفاده می‌کند هم نسخه بدون سرور (pages).
const ll = (p) => [p.lng, p.lat];
const snappLink = (serviceType) => ({ origin, destination }) =>
  `https://app.snapp.taxi/pre-ride?rideFrom=${encodeURIComponent(JSON.stringify({
    pins: [origin, destination].map(({ lat, lng }) => ({ lat, lng })), options: { serviceType } }))}`;
const tapsiLink = ({ origin, destination }) =>
  `https://app.tapsi.cab/preview?${new URLSearchParams({ origin: JSON.stringify(ll(origin)), destinations: JSON.stringify([ll(destination)]) })}`;

// web: [سایت، شناسه سرویس در پاسخ قیمت همان سایت]
// transfer: route = مبدا و مقصد داخل لینک است، none = کاربر باید خودش وارد کند
export const CATALOG = [
  { id: 'snapp_cab', mode: 'cab', name: 'اسنپ', service: 'تاکسی اینترنتی', color: '#1fa84f', transfer: 'route', link: snappLink(1), web: ['snapp', 1], noApi: 'اسنپ قیمت سفر را فقط داخل اپ خودش نشان می‌دهد' },
  { id: 'tapsi_cab', mode: 'cab', name: 'تپسی', service: 'تاکسی اینترنتی', color: '#e2492f', transfer: 'route', link: tapsiLink, web: ['tapsi', 'STANDARD'], noApi: 'تپسی قیمت سفر را فقط داخل اپ خودش نشان می‌دهد' },
  { id: 'snapp_bike', mode: 'bike', name: 'اسنپ‌بایک', service: 'سفر مسافر با موتور', color: '#1fa84f', transfer: 'route', link: snappLink(7), web: ['snapp', 7], noApi: 'اسنپ قیمت سفر را فقط داخل اپ خودش نشان می‌دهد' },
  { id: 'tapsi_moto', mode: 'bike', name: 'تپسی موتو', service: 'سفر مسافر با موتور', color: '#e2492f', transfer: 'route', link: tapsiLink, web: ['tapsi', 'TAPSI_MOTO'], noApi: 'تپسی قیمت سفر را فقط داخل اپ خودش نشان می‌دهد',
    note: 'در اپ، گزینه «تپسی موتو» را انتخاب کنید. اگر نبود، برای این مسیر ارائه نمی‌شود.' },
  { id: 'snappbox', mode: 'courier', name: 'اسنپ‌باکس', service: 'پیک موتوری بدون جعبه', color: '#16803c', transfer: 'route', link: snappLink(5), web: ['snapp', 5] },
  { id: 'tapsi_pack', mode: 'courier', name: 'تپسی', service: 'اتوپیک، ارسال با ماشین', color: '#e2492f', transfer: 'route', link: tapsiLink, web: ['tapsi', 'DELIVERY'], noApi: 'تپسی قیمت پیک را فقط داخل اپ خودش نشان می‌دهد',
    note: 'در اپ، زبانه «ارسال بسته» را انتخاب کنید.' },
  { id: 'alopeyk', mode: 'courier', name: 'الوپیک', service: 'پیک موتوری فوری', color: '#2f80ed', transfer: 'none', link: () => 'https://app.alopeyk.com' },
];

export const publicInfo = ({ id, mode, name, service, color, transfer, note }) => ({ id, mode, name, service, color, transfer, note });
