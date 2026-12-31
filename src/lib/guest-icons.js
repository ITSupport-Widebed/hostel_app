// The line icons of the guest page, 24 x 24
const ICONS = {
  songs: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  movies: '<rect x="3" y="9" width="18" height="12" rx="2"/><path d="m3 9 1-5 17-2v3.5L3 9M8 3.7l2 4.2M14 3l2 4"/>',
  stay: '<path d="M3 19v-9M3 16h18v3M21 16v-2a4 4 0 0 0-4-4h-6v6"/><circle cx="7" cy="12" r="2"/>',
  bus: '<rect x="3" y="5" width="18" height="12" rx="2.5"/><path d="M3 11h18M9 5v6M15 5v6"/><circle cx="7.5" cy="18" r="2"/><circle cx="16.5" cy="18" r="2"/>',
  tv: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8"/>', pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M16 7l3 3"/>',
  back: '<path d="m15 5-7 7 7 7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2.5"/><path d="M16 8V5.5A2.5 2.5 0 0 0 13.5 3h-7A2.5 2.5 0 0 0 4 5.5v8A2.5 2.5 0 0 0 6.5 16H8"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  // for the rows of a text (info-lines.js)
  pin: '<path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M15.5 14.5h2"/>',
  wifi: '<path d="M2.5 9a14 14 0 0 1 19 0M6 12.8a9 9 0 0 1 12 0M9.2 16.3a4.3 4.3 0 0 1 5.6 0"/><circle cx="12" cy="19.5" r=".6"/>',
  pool: '<path d="M3 16c1.5 1.3 3 1.3 4.5 0s3-1.3 4.5 0 3 1.3 4.5 0 3-1.3 4.5 0M3 20c1.5 1.3 3 1.3 4.5 0s3-1.3 4.5 0 3 1.3 4.5 0 3-1.3 4.5 0M8 13V6a2.5 2.5 0 0 1 5 0M16 13V6a2.5 2.5 0 0 1 5 0M8 9h8"/>',
  gym: '<path d="M7 6v12M17 6v12M4 9v6M20 9v6M7 12h10"/>',
  food: '<path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21v-7M17 14c-2.5 0-3-2-3-5s1.5-6 3-6z"/>',
  basket: '<path d="M3 10h18l-2 10H5zM8 10l3-6M16 10l-3-6M9.5 14v2.5M14.5 14v2.5"/>',
  dryer: '<path d="M4 8.5A4.5 4.5 0 0 1 8.5 4H21v7l-12.5 2A4.5 4.5 0 0 1 4 8.5zM9 13l1.5 7h3L12 12.5"/><circle cx="8.5" cy="8.5" r="1"/>',
  iron: '<path d="M3 18c0-5 4-8 9-8h7l2 8zM9 6h7a3 3 0 0 1 3 3v1"/>',
  clean: '<path d="M14 3l-3 9M7 12h9l2 9H5zM9.5 21l.5-4M14 21l-.5-4"/>',
  train: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M12 3v8M8 21l2-4M16 21l-2-4"/><circle cx="9" cy="14" r=".6"/><circle cx="15" cy="14" r=".6"/>',
  car: '<path d="M4 16v-4l2-5.5A2 2 0 0 1 8 5h8a2 2 0 0 1 2 1.5l2 5.5v4zM4 12h16"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 7.8-8 9-4.6-1.2-8-4.5-8-9V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
  office: '<path d="M5 21V4h14v17M3 21h18M9 8h2M13 8h2M9 12h2M13 12h2M10 21v-4h4v4"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', dot: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.1"/>'
};
export const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k] || ICONS.dot}</svg>`;
