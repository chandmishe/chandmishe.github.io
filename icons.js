const line = (d, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const I = {
  back: line('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  menu: line('<path d="M4 7h16M4 12h16M4 17h10"/>'),
  target: line('<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>'),
  search: line('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'),
  clock: line('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  place: line('<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0113 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.2"/>'),
  refresh: line('<path d="M20 11a8 8 0 10-2.3 6.2M20 5v6h-6"/>'),
  swap: line('<path d="M8 4v16M8 20l-3.5-3.5M8 20l3.5-3.5M16 20V4M16 4l-3.5 3.5M16 4l3.5 3.5"/>'),
  close: line('<path d="M6 6l12 12M18 6L6 18"/>'),
  chevron: line('<path d="M9 5l7 7-7 7"/>'),
  edit: line('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
};
const wheel = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#1d2433"/><circle cx="${x}" cy="${y}" r="${r * 0.45}" fill="#c9d1dc"/>`;
/** وسیله با رنگ همان سرویس. n = تعداد مسافر برای سفر اشتراکی. */
export const vehicle = (mode, color, shared) => `<svg class="veh" viewBox="0 0 72 44" aria-hidden="true"><ellipse cx="36" cy="39" rx="31" ry="3" fill="#16233b" opacity=".12"/>${{
  cab: `<path d="M4 34v-9c0-3 2-4.600 5-5.200l8-1.600 7.500-8.200c1.700-1.800 3.500-2.600 6-2.600h13c2.600 0 4.600 1 6.200 3l6.300 8 7 1.600c3 .8 5 2.700 5 5.800V31c0 1.900-1.100 3-3 3z" fill="${color}"/><path d="M22 18.500l5.600-6c.9-1 1.900-1.400 3.200-1.400H35v7.400zM38 11.100h5.300c1.500 0 2.600.5 3.500 1.600l4.700 5.800H38z" fill="#eaf1f8"/><path d="M4 27h64" stroke="#000" stroke-opacity=".12" stroke-width="1.500"/><path d="M63 24h5v3h-4z" fill="#ffffff"/>${wheel(18, 34, 6)}${wheel(55, 34, 6)}`,
  bike: `<path d="M17 33l9-13h15l9 13" fill="none" stroke="#1d2433" stroke-width="3.500" stroke-linejoin="round"/><path d="M22 19c5-3 9-1 12 0l9-1 4 8-9 6H27z" fill="${color}"/><path d="M14 17h15c2 0 3 3 1 3H17z" fill="#1d2433"/><path d="M43 9l7 2M46 10l6 22" fill="none" stroke="#1d2433" stroke-width="3" stroke-linecap="round"/>${wheel(16, 32, 7.500)}${wheel(54, 32, 7.500)}`,
  courier: `<path d="M14 13L36 5l22 8v20L36 41 14 33z" fill="${color}"/><path d="M14 13l22 8 22-8M36 21v20" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2"/><path d="M25 9l22 8v7l-5 1.800V19L20 11z" fill="#fff" opacity=".85"/>`,
}[mode]}${shared ? `<g><circle cx="60" cy="9" r="8" fill="#16233b"/><circle cx="57.300" cy="7" r="2" fill="#fff"/><circle cx="62.700" cy="7" r="2" fill="#fff"/><path d="M53.800 13c.5-3.500 6.200-3.500 6.500 0m-.6 0c.5-3.500 6.200-3.500 6.500 0" fill="#fff"/></g>` : ''}</svg>`;
