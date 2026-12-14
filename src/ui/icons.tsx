/* MIKHTAT geometric icon set — original, 24px grid, 1.6 stroke, round joins. */
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };
const mk = (paths: React.ReactNode, fillMode = false) =>
  function Icon({ size = 20, ...rest }: P) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill={fillMode ? "currentColor" : "none"} stroke={fillMode ? "none" : "currentColor"}
        strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
        {paths}
      </svg>
    );
  };

export const I = {
  select: mk(<path d="M6 4.5 18 11l-5.2 1.6L10.4 18z" />),
  hand: mk(<><path d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11" /><path d="M11 10.5V5a1.5 1.5 0 0 1 3 0v5.5" /><path d="M14 10.5V6.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6h-.5a5 5 0 0 1-3.9-1.9L4.3 15a1.5 1.5 0 0 1 2.3-1.9L8 14.5" /></>),
  pen: mk(<><path d="M4 20c2.5-.4 4-1.2 5-2.2L19 7.8a2 2 0 0 0-2.8-2.8L6.2 15c-1 1-1.8 2.5-2.2 5z" /><path d="m14.5 6.5 3 3" /></>),
  eraser: mk(<><path d="M8.5 19.5 3.8 14.8a1.6 1.6 0 0 1 0-2.3l8.7-8.7a1.6 1.6 0 0 1 2.3 0l5.4 5.4a1.6 1.6 0 0 1 0 2.3L12 19.5z" /><path d="M8.5 19.5H20" /><path d="m9 8.5 6.5 6.5" /></>),
  rect: mk(<rect x="4" y="6" width="16" height="12" rx="2.5" />),
  ellipse: mk(<ellipse cx="12" cy="12" rx="8.5" ry="6.5" />),
  triangle: mk(<path d="M12 4.5 20.5 19h-17z" />),
  diamond: mk(<path d="M12 3.5 20.5 12 12 20.5 3.5 12z" />),
  line: mk(<path d="M5 19 19 5" />),
  curve: mk(<path d="M4 18c3-9 7-12 9-8s5 1.5 7-4" />),
  arrow: mk(<><path d="M5 19 19 5" /><path d="M10 5h9v9" /></>),
  connector: mk(<><path d="M4 7h7v10h6" /><path d="m15 14 3 3-3 3" /><circle cx="4" cy="7" r="1.4" /></>),
  text: mk(<><path d="M5 6.5V5h14v1.5" /><path d="M12 5v14" /><path d="M9.5 19h5" /></>),
  sticky: mk(<><path d="M5 5h14v9l-5 5H5z" /><path d="M14 19v-5h5" /></>),
  image: mk(<><rect x="3.5" y="5" width="17" height="14" rx="2.5" /><circle cx="9" cy="10" r="1.7" /><path d="m4 17 5-4.5 4 3.5 2.5-2 4.5 3.5" /></>),
  frame: mk(<><path d="M7 3v18M17 3v18M3 7h18M3 17h18" /></>),
  highlighter: mk(<><path d="m9 15-3 3h5l1.5-1.5" /><path d="m8.5 13.5 7.8-7.8a2 2 0 0 1 2.8 2.8L11.3 16.3z" /><path d="M4 21h16" /></>),
  laser: mk(<><circle cx="7" cy="17" r="2.5" /><path d="m9 15 9.5-9.5" /><path d="M16 4h4v4" /></>),
  lock: mk(<><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></>),
  unlock: mk(<><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V7.5a4 4 0 0 1 7.6-1.7" /></>),
  pin: mk(<><path d="M9 4h6l-1 5 3 3v2H7v-2l3-3z" /><path d="M12 14v6" /></>),
  more: mk(<><circle cx="5.5" cy="12" r=".9" /><circle cx="12" cy="12" r=".9" /><circle cx="18.5" cy="12" r=".9" /></>),
  undo: mk(<><path d="M9 14 4.5 9.5 9 5" /><path d="M4.5 9.5H14a5.5 5.5 0 0 1 0 11h-3" /></>),
  redo: mk(<><path d="m15 14 4.5-4.5L15 5" /><path d="M19.5 9.5H10a5.5 5.5 0 0 0 0 11h3" /></>),
  plus: mk(<path d="M12 5v14M5 12h14" />),
  minus: mk(<path d="M5 12h14" />),
  fit: mk(<><path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4" /><rect x="9" y="9" width="6" height="6" rx="1" /></>),
  map: mk(<><rect x="3.5" y="5" width="17" height="14" rx="2.5" /><rect x="11" y="9" width="6" height="5" rx="1" /></>),
  fullscreen: mk(<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />),
  exitFullscreen: mk(<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />),
  grid: mk(<><path d="M4 9h16M4 15h16M9 4v16M15 4v16" /></>),
  magnet: mk(<><path d="M6 4v7a6 6 0 0 0 12 0V4" /><path d="M6 8h3M15 8h3" /><path d="M9 4v7a3 3 0 0 0 6 0V4" /></>),
  guides: mk(<><path d="M12 3v18" strokeDasharray="2 2.5" /><rect x="4" y="6" width="6" height="5" rx="1" /><rect x="14" y="13" width="6" height="5" rx="1" /></>),
  spark: mk(<><path d="M12 3.5 13.8 9l5.7 1.8-5.7 1.8L12 18l-1.8-5.4-5.7-1.8L10.2 9z" /><path d="M18.5 16.5 19.3 19l2.2.8-2.2.7-.8 2.5" /></>),
  templates: mk(<><rect x="4" y="4" width="7" height="7" rx="1.6" /><rect x="13" y="4" width="7" height="7" rx="1.6" /><rect x="4" y="13" width="7" height="7" rx="1.6" /><path d="M16.5 13v7M13 16.5h7" /></>),
  download: mk(<><path d="M12 4v11" /><path d="m7.5 10.5 4.5 4.5 4.5-4.5" /><path d="M5 19.5h14" /></>),
  upload: mk(<><path d="M12 15V4" /><path d="M7.5 8.5 12 4l4.5 4.5" /><path d="M5 19.5h14" /></>),
  settings: mk(<><circle cx="12" cy="12" r="3" /><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6 18 18M6 18l1.4-1.4M16.6 7.4 18 6" /></>),
  home: mk(<><path d="M4 11 12 4.5 20 11" /><path d="M6 9.5V19.5h12V9.5" /><path d="M10 19.5v-5h4v5" /></>),
  search: mk(<><circle cx="11" cy="11" r="6" /><path d="m20 20-4.5-4.5" /></>),
  star: mk(<path d="m12 4 2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z" />),
  starFill: mk(<path d="m12 4 2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z" />, true),
  trash: mk(<><path d="M4.5 7h15" /><path d="M9.5 7V4.5h5V7" /><path d="M6.5 7l.9 12.5h9.2L17.5 7" /></>),
  folder: mk(<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />),
  folderPlus: mk(<><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" /><path d="M12 11v5M9.5 13.5h5" /></>),
  copy: mk(<><rect x="8" y="8" width="12" height="12" rx="2.2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>),
  edit: mk(<><path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17z" /></>),
  restore: mk(<><path d="M4 12a8 8 0 1 0 2.4-5.7" /><path d="M4 4.5v4h4" /></>),
  dots: mk(<><circle cx="12" cy="5.5" r=".9" /><circle cx="12" cy="12" r=".9" /><circle cx="12" cy="18.5" r=".9" /></>),
  close: mk(<path d="M6 6l12 12M18 6 6 18" />),
  chevDown: mk(<path d="m6 9 6 6 6-6" />),
  chevStart: mk(<path d="m9 6 6 6-6 6" />),
  sun: mk(<><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></>),
  moon: mk(<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />),
  monitor: mk(<><rect x="3.5" y="4.5" width="17" height="12" rx="2" /><path d="M9 20h6M12 16.5V20" /></>),
  keyboard: mk(<><rect x="2.5" y="6" width="19" height="12" rx="2.5" /><path d="M6.5 10h1M10.5 10h1M14.5 10h1M17.5 10h.5M7 14h10" /></>),
  flow: mk(<><rect x="8" y="3.5" width="8" height="5" rx="1.2" /><path d="M12 8.5v3" /><path d="M12 11.5 16 15l-4 3.5L8 15z" /><path d="M8 15H4.5v5" /></>),
  tree: mk(<><circle cx="12" cy="12" r="2.6" /><circle cx="4.5" cy="6" r="1.6" /><circle cx="19.5" cy="6" r="1.6" /><circle cx="4.5" cy="18" r="1.6" /><circle cx="19.5" cy="18" r="1.6" /><path d="M9.8 10.4 6 7M14.2 10.4 18 7M9.8 13.6 6 17M14.2 13.6 18 17" /></>),
  branch: mk(<><rect x="3" y="9" width="7" height="6" rx="1.5" /><path d="M10 12h4" /><rect x="14" y="4" width="7" height="5" rx="1.3" /><path d="M14 6.5h-2v11h2" /><rect x="14" y="15" width="7" height="5" rx="1.3" /></>),
  layout: mk(<><rect x="9" y="3.5" width="6" height="4" rx="1" /><rect x="3" y="16.5" width="6" height="4" rx="1" /><rect x="15" y="16.5" width="6" height="4" rx="1" /><path d="M12 7.5v4.5M6 16.5V12h12v4.5" /></>),
  alignLeft: mk(<><path d="M4 3.5v17" /><rect x="7" y="6" width="12" height="4" rx="1" /><rect x="7" y="14" width="7" height="4" rx="1" /></>),
  alignRight: mk(<><path d="M20 3.5v17" /><rect x="5" y="6" width="12" height="4" rx="1" /><rect x="10" y="14" width="7" height="4" rx="1" /></>),
  alignTop: mk(<><path d="M3.5 4h17" /><rect x="6" y="7" width="4" height="12" rx="1" /><rect x="14" y="7" width="4" height="7" rx="1" /></>),
  alignBottom: mk(<><path d="M3.5 20h17" /><rect x="6" y="5" width="4" height="12" rx="1" /><rect x="14" y="10" width="4" height="7" rx="1" /></>),
  alignHC: mk(<><path d="M12 3.5v17" /><rect x="5" y="6" width="14" height="4" rx="1" /><rect x="8" y="14" width="8" height="4" rx="1" /></>),
  alignVC: mk(<><path d="M3.5 12h17" /><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="8" width="4" height="8" rx="1" /></>),
  distH: mk(<><path d="M4 4v16M20 4v16" /><rect x="9.5" y="7" width="5" height="10" rx="1" /></>),
  distV: mk(<><path d="M4 4h16M4 20h16" /><rect x="7" y="9.5" width="10" height="5" rx="1" /></>),
  toFront: mk(<><rect x="9" y="9" width="11" height="11" rx="1.6" fill="currentColor" fillOpacity=".18" /><path d="M15 9V5.6A1.6 1.6 0 0 0 13.4 4H5.6A1.6 1.6 0 0 0 4 5.6v7.8A1.6 1.6 0 0 0 5.6 15H9" /></>),
  toBack: mk(<><rect x="4" y="4" width="11" height="11" rx="1.6" fill="currentColor" fillOpacity=".18" /><path d="M9 15v3.4a1.6 1.6 0 0 0 1.6 1.6h7.8a1.6 1.6 0 0 0 1.6-1.6v-7.8A1.6 1.6 0 0 0 18.4 9H15" /></>),
  forward: mk(<><path d="M12 19V5" /><path d="m7 10 5-5 5 5" /></>),
  backward: mk(<><path d="M12 5v14" /><path d="m7 14 5 5 5-5" /></>),
  group: mk(<><path d="M4 7V4h3M17 4h3v3M20 17v3h-3M7 20H4v-3" /><rect x="7.5" y="7.5" width="5" height="5" rx="1" /><rect x="11.5" y="11.5" width="5" height="5" rx="1" /></>),
  ungroup: mk(<><rect x="4" y="4" width="7" height="7" rx="1.2" /><rect x="13" y="13" width="7" height="7" rx="1.2" /><path d="M15 4h5v5M4 15v5h5" strokeDasharray="2 2" /></>),
  flipH: mk(<><path d="M12 3v18" strokeDasharray="2 2" /><path d="M9 7 4 17h5z" /><path d="m15 7 5 10h-5z" /></>),
  flipV: mk(<><path d="M3 12h18" strokeDasharray="2 2" /><path d="M7 9 17 4v5z" /><path d="m7 15 10 5v-5z" /></>),
  check: mk(<path d="m5 12.5 4.5 4.5L19 7" />),
  info: mk(<><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5M12 8h.01" /></>),
  wand: mk(<><path d="m4 20 11-11" /><path d="m13 7 2-2 4 4-2 2z" /><path d="M8 4v2M5 6h2M18 14v2M17 15h2" /></>),
  sliders: mk(<><path d="M5 6h9M18 6h1M5 12h3M12 12h7M5 18h11M20 18h-1" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></>),
  file: mk(<><path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-11A.5.5 0 0 1 6 20V4a.5.5 0 0 1 .5-.5z" /><path d="M14 3.5V8h4" /></>),
  list: mk(<><path d="M9 6h11M12 12h8M12 18h8" /><circle cx="5" cy="6" r="1" /><circle cx="8" cy="12" r="1" /><circle cx="8" cy="18" r="1" /></>),
  menu: mk(<path d="M4 7h16M4 12h16M4 17h10" />),
  globe: mk(<><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5z" /></>),
  hd: mk(<><rect x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path d="M7.5 9.5v5M10.5 9.5v5M7.5 12h3M13.5 9.5v5h1.5a2.5 2.5 0 0 0 0-5z" /></>),
};

export type IconName = keyof typeof I;
export function Icon({ name, ...rest }: { name: IconName } & P) {
  const C = I[name];
  return <C {...rest} />;
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="logo-mark">
      <rect width="64" height="64" rx="15" fill="var(--accent)" />
      <g fill="none" stroke="var(--bg)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 44 32 20 46 44" />
        <path d="M18 44h28" />
      </g>
      <circle cx="32" cy="20" r="6" fill="var(--bg)" />
      <circle cx="18" cy="44" r="6" fill="var(--bg)" />
      <rect x="40" y="38" width="12" height="12" rx="3" transform="rotate(45 46 44)" fill="var(--sand)" />
    </svg>
  );
}
