// Small hand-drawn stroke icon set.
const P = {
  more: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  ruler: 'M4 16 16 4l4 4L8 20zM8 12l2 2M11 9l2 2M14 6l2 2',
  shield: 'M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6zM9 12l2 2 4-4',
  today: 'M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z',
  feed: 'M9 3h6M10 3v3.2L7.6 9.4A3 3 0 0 0 7 11.2V19a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-7.8a3 3 0 0 0-.6-1.8L14 6.2V3M7 13h10',
  sleep: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5zM15 4h4l-4 4h4',
  health: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10zM9.5 11h5M12 8.5v5',
  star: 'm12 3.5 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 13a7.6 7.6 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.4 7.4 0 0 0-1.7-1L15 3.5h-4l-.4 2.5a7.4 7.4 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7.4 7.4 0 0 0 1.7 1l.4 2.5h4l.4-2.5a7.4 7.4 0 0 0 1.7-1l2.4 1 2-3.4z',
  plus: 'M12 5v14M5 12h14',
  school: 'M8 6V5a4 4 0 0 1 8 0v1M6 6h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM8 13h8v4H8z',
  gift: 'M4 10h16v4H4zM5 14h14v6H5zM12 10v10M12 10c-1.5-3-5-4-5.5-2S9 10 12 10zm0 0c1.5-3 5-4 5.5-2S15 10 12 10z',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  book: 'M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5V19c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5zM12 6v13.5',
  blocks: 'M4 13h7v7H4zM13 13h7v7h-7zM8.5 4h7v7h-7z',
  nappy: 'M3.5 7h17l-1.2 4.2A8 8 0 0 1 12 17a8 8 0 0 1-7.3-5.8zM8 7v3M16 7v3',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  play: 'M8 5.5v13l10.5-6.5z',
  pause: 'M8 5v14M16 5v14',
  stop: 'M7 7h10v10H7z',
  pill: 'M10.5 20.5a4.95 4.95 0 0 1-7-7l6-6a4.95 4.95 0 0 1 7 7zM7 10l7 7',
  thermo: 'M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0zM12 9v7',
  pump: 'M7 9h10l-1.5 11h-7zM9 9V6a3 3 0 0 1 6 0v3M10 14h4',
  bottle: 'M9 3h6M10 3v3.2L7.6 9.4A3 3 0 0 0 7 11.2V19a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-7.8a3 3 0 0 0-.6-1.8L14 6.2V3',
  breast: 'M4 15a8 8 0 0 1 16 0M12 15h.01M4 15a8 4 0 0 0 16 0',
  spoon: 'M8 3c-2 0-3 2.2-3 4.5S6.3 11 8 11s3-1.2 3-3.5S10 3 8 3zM8 11v10M16 3v18M14 3v5a2 2 0 0 0 4 0V3',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  chevron: 'M9 6l6 6-6 6',
  alert: 'M12 4 2.5 20h19zM12 10v4.5M12 17.5h.01',
  check: 'M5 12.5 10 17.5 19.5 7',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
  chat: 'M5 5h14v10H9l-4 4z',
  trash: 'M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  clock: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  drop: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
};

export function Icon({ name, size = 22, stroke = 1.8, class: cls = '', fill = 'none' }) {
  return (
    <svg class={`ico ${cls}`} width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor"
      stroke-width={stroke} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d={P[name] || P.star} />
    </svg>
  );
}
