import { useState } from "react";
import { I, type IconName, Icon } from "../ui/icons";
import { useT, type TKey } from "../i18n";
import { getAPI } from "./bridge";

export type ToolId =
  | "selection" | "hand" | "freedraw" | "highlighter" | "eraser"
  | "rectangle" | "ellipse" | "triangle" | "diamond"
  | "line" | "curve" | "arrow" | "connector"
  | "text" | "sticky" | "image" | "frame" | "laser";

export const TOOLS: Record<ToolId, { icon: IconName; label: TKey; key?: string }> = {
  selection: { icon: "select", label: "t_select", key: "V" },
  hand: { icon: "hand", label: "t_hand", key: "H" },
  freedraw: { icon: "pen", label: "t_pen", key: "P" },
  highlighter: { icon: "highlighter", label: "t_highlighter", key: "U" },
  eraser: { icon: "eraser", label: "t_eraser", key: "E" },
  rectangle: { icon: "rect", label: "t_rect", key: "R" },
  ellipse: { icon: "ellipse", label: "t_ellipse", key: "O" },
  triangle: { icon: "triangle", label: "t_triangle", key: "Y" },
  diamond: { icon: "diamond", label: "t_diamond", key: "D" },
  line: { icon: "line", label: "t_line", key: "L" },
  curve: { icon: "curve", label: "t_curve", key: "J" },
  arrow: { icon: "arrow", label: "t_arrow", key: "A" },
  connector: { icon: "connector", label: "t_connector", key: "C" },
  text: { icon: "text", label: "t_text", key: "T" },
  sticky: { icon: "sticky", label: "t_sticky", key: "N" },
  image: { icon: "image", label: "t_image", key: "9" },
  frame: { icon: "frame", label: "t_frame", key: "F" },
  laser: { icon: "laser", label: "t_laser", key: "K" },
};

const GROUPS: ToolId[][] = [
  ["selection", "hand"],
  ["freedraw", "highlighter", "eraser"],
  ["rectangle", "ellipse", "triangle", "diamond"],
  ["line", "curve", "arrow", "connector"],
  ["text", "sticky", "image", "frame"],
];

/* --- tool activation --- */
let variant: ToolId | null = null;
let savedPen: { color: string; opacity: number; width: number } | null = null;
let shapeRoundness: "round" | "sharp" = "round";

export function currentVariant() {
  return variant;
}

function restorePen() {
  const api = getAPI();
  if (!api || !savedPen) return;
  api.updateScene({ appState: { currentItemStrokeColor: savedPen.color, currentItemOpacity: savedPen.opacity, currentItemStrokeWidth: savedPen.width } as any });
  savedPen = null;
}

export function activateTool(id: ToolId) {
  const api = getAPI();
  if (!api) return;
  const st = api.getAppState();
  const locked = st.activeTool.locked;
  if (variant === "highlighter" && id !== "highlighter") restorePen();
  const prev = variant;
  variant = id;
  switch (id) {
    case "highlighter":
      if (!savedPen) savedPen = { color: st.currentItemStrokeColor, opacity: st.currentItemOpacity, width: st.currentItemStrokeWidth };
      api.updateScene({ appState: { currentItemStrokeColor: "#F5C542", currentItemOpacity: 45, currentItemStrokeWidth: 4 } as any });
      api.setActiveTool({ type: "freedraw", locked });
      return;
    case "line":
    case "curve":
      if (prev !== "line" && prev !== "curve" && st.currentItemRoundness) shapeRoundness = st.currentItemRoundness as any;
      api.updateScene({ appState: { currentItemRoundness: id === "curve" ? "round" : "sharp" } as any });
      api.setActiveTool({ type: "line", locked });
      return;
    case "arrow":
    case "connector":
      api.updateScene({ appState: { currentItemArrowType: id === "connector" ? "elbow" : "round" } as any });
      api.setActiveTool({ type: "arrow", locked });
      return;
    case "rectangle":
    case "diamond":
    case "ellipse":
      api.updateScene({ appState: { currentItemRoundness: shapeRoundness } as any });
      api.setActiveTool({ type: id, locked });
      return;
    case "triangle":
    case "sticky":
      api.setActiveTool({ type: "custom", customType: id, locked } as any);
      return;
    default:
      api.setActiveTool({ type: id as any, locked });
  }
}

/** keep `variant` honest when the engine changes the tool by itself (keyboard, after drawing…) */
export function syncVariant(engineType: string, customType?: string | null): ToolId {
  const base: Record<string, ToolId[]> = { freedraw: ["freedraw", "highlighter"], line: ["line", "curve"], arrow: ["arrow", "connector"] };
  if (engineType === "custom") return (customType as ToolId) ?? "selection";
  const allowed = base[engineType];
  if (allowed && variant && allowed.includes(variant)) return variant;
  if (variant === "highlighter" && engineType !== "freedraw") restorePen();
  variant = (engineType as ToolId) ?? "selection";
  return variant;
}

export function Toolbar({ active, locked, compact, mobile, onMore }: {
  active: ToolId; locked: boolean; compact: boolean; mobile: boolean; onMore: (el: HTMLElement) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState<number | null>(null);
  const [lastInGroup, setLastInGroup] = useState<Record<number, ToolId>>({});

  const btn = (id: ToolId, i?: number) => (
    <button key={id} className={`tool ${active === id ? "on" : ""}`} aria-pressed={active === id}
      title={`${t(TOOLS[id].label)}${TOOLS[id].key ? ` — ${TOOLS[id].key}` : ""}`} aria-label={t(TOOLS[id].label)}
      onClick={() => { activateTool(id); if (i !== undefined) { setLastInGroup((s) => ({ ...s, [i]: id })); setOpen(null); } }}>
      <Icon name={TOOLS[id].icon} />
      {!mobile && TOOLS[id].key && !compact && <span className="tool-key">{TOOLS[id].key}</span>}
    </button>
  );

  const lockBtn = (
    <button className={`tool tool-lock ${locked ? "on" : ""}`} aria-pressed={locked} title={t("t_lock") + " — Q"} aria-label={t("t_lock")}
      onClick={() => { const api = getAPI(); if (!api) return; const st = api.getAppState(); api.setActiveTool({ ...(st.activeTool as any), locked: !locked }); }}>
      {locked ? <I.lock /> : <I.unlock />}
    </button>
  );

  if (!compact && !mobile) {
    return (
      <div className="toolbar" role="toolbar" aria-label={t("tools")}>
        {lockBtn}
        {GROUPS.map((g, i) => <div key={i} className="tool-group">{g.map((id) => btn(id))}</div>)}
        <div className="tool-group">
          <button className="tool" title={t("more")} aria-label={t("more")} onClick={(e) => onMore(e.currentTarget)}><I.more /></button>
        </div>
      </div>
    );
  }

  // compact / mobile: each group collapses into one button with a flyout
  const shown = (i: number) => {
    const g = GROUPS[i];
    if (g.includes(active)) return active;
    return lastInGroup[i] ?? g[0];
  };
  const groups = mobile ? [0, 1, 2, 3, 4] : [0, 1, 2, 3, 4];
  return (
    <div className={`toolbar ${mobile ? "toolbar-mobile" : "toolbar-compact"}`} role="toolbar" aria-label={t("tools")}>
      {!mobile && lockBtn}
      {mobile && <>{btn("selection")}{btn("hand")}</>}
      {groups.filter((i) => !(mobile && i === 0)).map((i) => {
        const id = shown(i);
        const g = GROUPS[i];
        return (
          <div key={i} className="tool-flyout-wrap">
            <button className={`tool ${g.includes(active) ? "on" : ""}`} aria-haspopup="true" aria-expanded={open === i}
              title={t(TOOLS[id].label)} aria-label={t(TOOLS[id].label)}
              onClick={() => { if (g.includes(active) || open === i) setOpen(open === i ? null : i); else { activateTool(id); setOpen(null); } }}
              onContextMenu={(e) => { e.preventDefault(); setOpen(i); }}>
              <Icon name={TOOLS[id].icon} />
              <span className="tool-caret" />
            </button>
            {open === i && <div className={`tool-flyout ${mobile ? "up" : ""}`} onPointerLeave={() => !mobile && setOpen(null)}>{g.map((x) => btn(x, i))}</div>}
          </div>
        );
      })}
      <button className="tool" title={t("more")} aria-label={t("more")} onClick={(e) => onMore(e.currentTarget)}><I.more /></button>
    </div>
  );
}
