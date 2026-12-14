import { useEffect, useRef, useState, type ReactNode } from "react";
import { I } from "../ui/icons";
import { useT } from "../i18n";
import { exec } from "./bridge";
import { highlightSelection, addBranch } from "./smart";
import { toast } from "../ui/kit";

export const STROKES = ["#1F2421", "#0B6E5F", "#9A6B1F", "#3559A8", "#A23B5C", "#C2410C", "#3F7A2E", "#5B4BA0"];
export const FILLS = ["transparent", "#FFFFFF", "#D9F0EA", "#F6E7C8", "#FFE9A8", "#DCE5F7", "#F6DCE4", "#E0EFD6", "#E5E0F6"];

export type PanelSnap = {
  selected: any[];
  st: any; // relevant appState
  tool: string;
};

const common = <T,>(arr: any[], f: (e: any) => T, fallback: T): T | null => {
  if (!arr.length) return fallback;
  const v = f(arr[0]);
  return arr.every((e) => f(e) === v) ? v : null;
};

function Swatches({ colors, value, onPick, label, allowTransparent }: { colors: string[]; value: string | null; onPick: (c: string) => void; label: string; allowTransparent?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const custom = value && !colors.includes(value) && value !== "transparent";
  return (
    <div className="swatches" role="radiogroup" aria-label={label}>
      {colors.map((c) => (
        <button key={c} role="radio" aria-checked={value === c} title={c === "transparent" ? "∅" : c}
          className={`swatch ${value === c ? "on" : ""} ${c === "transparent" ? "transparent" : ""}`}
          style={{ "--sw": c } as any} onClick={() => onPick(c)} />
      ))}
      <button className={`swatch custom ${custom ? "on" : ""}`} title="#" style={{ "--sw": custom ? value : "conic-gradient(#e85d4a, #f5c542, #49b582, #3a7bd5, #a35bd5, #e85d4a)" } as any}
        onClick={() => ref.current?.click()} aria-label="custom color" />
      <input ref={ref} type="color" className="sr-only" tabIndex={-1} value={custom ? value! : "#0b6e5f"} onChange={(e) => onPick(e.target.value)} />
      {allowTransparent && null}
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="prop-row">
      <legend>{label}</legend>
      {children}
    </fieldset>
  );
}

function Opts<T extends string | number>({ value, options, onPick, label }: { value: T | null; options: { v: T; label: string; icon?: ReactNode }[]; onPick: (v: T) => void; label: string }) {
  return (
    <div className="opts" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.v)} role="radio" aria-checked={value === o.v} title={o.label} className={`opt ${value === o.v ? "on" : ""}`} onClick={() => onPick(o.v)}>
          {o.icon ?? <span>{o.label}</span>}
        </button>
      ))}
    </div>
  );
}

const W = ({ w }: { w: number }) => <svg width="22" height="22" viewBox="0 0 22 22"><path d="M3 11h16" stroke="currentColor" strokeWidth={w} strokeLinecap="round" /></svg>;
const S = ({ d }: { d?: string }) => <svg width="22" height="22" viewBox="0 0 22 22"><path d="M3 11h16" stroke="currentColor" strokeWidth={2} strokeDasharray={d} strokeLinecap="round" /></svg>;
const Rough = ({ r }: { r: number }) => (
  <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round">
    {r === 0 ? <path d="M3 15 8 8l5 6 6-8" /> : r === 1 ? <path d="M3 15c1.5-2 3-5 5-7 1.5 1.6 3.4 5 5 6 2-2.5 4-6 6-8" /> : <><path d="M3 15c1.5-2 3-5 5-7 1.5 1.6 3.4 5 5 6 2-2.5 4-6 6-8" /><path d="M3.5 16c2-2.5 3-5.5 5-7.5 1.4 2 3 4.6 4.6 5.8 2.2-2.6 3.8-5.6 5.9-7.8" opacity=".6" /></>}
  </svg>
);
const Fill = ({ f }: { f: string }) => (
  <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth={1.4}>
    <rect x="3.5" y="3.5" width="15" height="15" rx="3" />
    {f === "solid" && <rect x="3.5" y="3.5" width="15" height="15" rx="3" fill="currentColor" />}
    {f !== "solid" && <path d="M5 13 13 5M7 17l10-10M11 17l6-6" />}
    {f === "cross-hatch" && <path d="M5 9l8 8M5 5l12 12M9 5l8 8" />}
  </svg>
);

export function Properties({ snap, mobile, collapsed, onToggle }: { snap: PanelSnap; mobile: boolean; collapsed: boolean; onToggle: () => void }) {
  const t = useT();
  const { selected, st, tool } = snap;
  const [section, setSection] = useState<"style" | "arrange">("style");
  useEffect(() => { if (!selected.length) setSection("style"); }, [selected.length]);

  const drawingTool = ["rectangle", "ellipse", "diamond", "line", "arrow", "freedraw", "text", "custom"].includes(tool);
  if (!selected.length && !drawingTool) return null;

  const els = selected.filter((e) => !e.containerId);
  const types = new Set((els.length ? els : [{ type: tool === "custom" ? "rectangle" : tool }]).map((e: any) => e.type));
  const texts = selected.filter((e) => e.type === "text");
  const hasText = texts.length > 0 || tool === "text";
  const hasShape = [...types].some((x) => ["rectangle", "ellipse", "diamond", "line", "freedraw", "image", "frame"].includes(x));
  const fillable = [...types].some((x) => ["rectangle", "ellipse", "diamond", "line", "freedraw"].includes(x));
  const hasArrow = types.has("arrow");
  const roundable = [...types].some((x) => ["rectangle", "diamond", "line"].includes(x));
  const sketchable = [...types].some((x) => x !== "text" && x !== "image" && x !== "frame");
  const sel = selected.length > 0;

  const v = {
    stroke: sel ? common(els.length ? els : selected, (e) => e.strokeColor, st.currentItemStrokeColor) : st.currentItemStrokeColor,
    bg: sel ? common(els, (e) => e.backgroundColor, st.currentItemBackgroundColor) : st.currentItemBackgroundColor,
    fillStyle: sel ? common(els, (e) => e.fillStyle, st.currentItemFillStyle) : st.currentItemFillStyle,
    width: sel ? common(els, (e) => e.strokeWidth, st.currentItemStrokeWidth) : st.currentItemStrokeWidth,
    strokeStyle: sel ? common(els, (e) => e.strokeStyle, st.currentItemStrokeStyle) : st.currentItemStrokeStyle,
    rough: sel ? common(els, (e) => e.roughness, st.currentItemRoughness) : st.currentItemRoughness,
    opacity: sel ? common(selected, (e) => e.opacity, st.currentItemOpacity) : st.currentItemOpacity,
    round: sel ? common(els.filter((e) => e.type !== "ellipse"), (e) => (e.roundness ? "round" : "sharp"), st.currentItemRoundness) : st.currentItemRoundness,
    fontSize: texts.length ? common(texts, (e) => e.fontSize, st.currentItemFontSize) : st.currentItemFontSize,
    fontFamily: texts.length ? common(texts, (e) => e.fontFamily, st.currentItemFontFamily) : st.currentItemFontFamily,
    align: texts.length ? common(texts, (e) => e.textAlign, st.currentItemTextAlign) : st.currentItemTextAlign,
    arrowType: sel ? common(els.filter((e) => e.type === "arrow"), (e) => (e.elbowed ? "elbow" : e.roundness ? "round" : "sharp"), st.currentItemArrowType) : st.currentItemArrowType,
    endHead: sel ? common(els.filter((e) => e.type === "arrow"), (e) => e.endArrowhead, st.currentItemEndArrowhead) : st.currentItemEndArrowhead,
    startHead: sel ? common(els.filter((e) => e.type === "arrow"), (e) => e.startArrowhead, st.currentItemStartArrowhead) : st.currentItemStartArrowhead,
  };

  const locked = sel && selected.every((e) => e.locked);
  const grouped = sel && els.some((e) => e.groupIds?.length);
  const multi = els.length >= 2;

  const styleTab = (
    <>
      <Row label={t("stroke")}>
        <Swatches colors={STROKES} value={v.stroke} label={t("stroke")} onPick={(c) => exec("changeStrokeColor", { currentItemStrokeColor: c })} />
      </Row>
      {(fillable || !sel) && tool !== "text" && !(sel && !fillable) && (
        <Row label={t("fill")}>
          <Swatches colors={FILLS} value={v.bg} label={t("fill")} onPick={(c) => exec("changeBackgroundColor", { currentItemBackgroundColor: c })} />
        </Row>
      )}
      {fillable && v.bg !== "transparent" && (
        <Row label={t("fillStyle")}>
          <Opts value={v.fillStyle} label={t("fillStyle")} onPick={(x) => exec("changeFillStyle", x)}
            options={[{ v: "solid", label: t("solid"), icon: <Fill f="solid" /> }, { v: "hachure", label: t("hachure"), icon: <Fill f="hachure" /> }, { v: "cross-hatch", label: t("crossHatch"), icon: <Fill f="cross-hatch" /> }]} />
        </Row>
      )}
      {(hasShape || hasArrow || !sel) && tool !== "text" && (
        <Row label={t("strokeWidth")}>
          <Opts value={v.width} label={t("strokeWidth")} onPick={(x) => exec("changeStrokeWidth", x)}
            options={[{ v: 1, label: t("thin"), icon: <W w={1.2} /> }, { v: 2, label: t("bold"), icon: <W w={2.4} /> }, { v: 4, label: t("extraBold"), icon: <W w={4.2} /> }]} />
        </Row>
      )}
      {(hasShape || hasArrow || !sel) && tool !== "text" && tool !== "freedraw" && (
        <Row label={t("strokeStyle")}>
          <Opts value={v.strokeStyle} label={t("strokeStyle")} onPick={(x) => exec("changeStrokeStyle", x)}
            options={[{ v: "solid", label: t("solidLine"), icon: <S /> }, { v: "dashed", label: t("dashed"), icon: <S d="5 4" /> }, { v: "dotted", label: t("dotted"), icon: <S d=".5 4" /> }]} />
        </Row>
      )}
      {sketchable && tool !== "freedraw" && tool !== "text" && (
        <Row label={t("sloppiness")}>
          <Opts value={v.rough} label={t("sloppiness")} onPick={(x) => exec("changeSloppiness", x)}
            options={[{ v: 0, label: t("architect"), icon: <Rough r={0} /> }, { v: 1, label: t("artist"), icon: <Rough r={1} /> }, { v: 2, label: t("cartoonist"), icon: <Rough r={2} /> }]} />
        </Row>
      )}
      {(roundable || (!sel && ["rectangle", "diamond", "custom"].includes(tool))) && (
        <Row label={t("edges")}>
          <Opts value={v.round} label={t("edges")} onPick={(x) => exec("changeRoundness", x)}
            options={[{ v: "sharp", label: t("sharp"), icon: <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth={1.6}><path d="M4 18V4h14" /></svg> },
              { v: "round", label: t("round"), icon: <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth={1.6}><path d="M4 18V10a6 6 0 0 1 6-6h8" /></svg> }]} />
        </Row>
      )}
      {(hasArrow || (!sel && tool === "arrow")) && (
        <>
          <Row label={t("arrowType")}>
            <Opts value={v.arrowType} label={t("arrowType")} onPick={(x) => exec("changeArrowType", x)}
              options={[{ v: "sharp", label: t("aSharp"), icon: <I.line size={20} /> }, { v: "round", label: t("aCurve"), icon: <I.curve size={20} /> }, { v: "elbow", label: t("aElbow"), icon: <I.connector size={20} /> }]} />
          </Row>
          <Row label={t("arrowheads")}>
            <div className="opts">
              <button className={`opt ${v.startHead ? "on" : ""}`} title="start" onClick={() => exec("changeArrowhead", { position: "start", type: v.startHead ? null : "arrow" })}>
                <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round"><path d="M4 11h14" /><path d="m8 7-4 4 4 4" /></svg>
              </button>
              <button className={`opt ${v.endHead ? "on" : ""}`} title="end" onClick={() => exec("changeArrowhead", { position: "end", type: v.endHead ? null : "arrow" })}>
                <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round"><path d="M4 11h14" /><path d="m14 7 4 4-4 4" /></svg>
              </button>
              <button className={`opt ${v.endHead === "triangle" ? "on" : ""}`} title="▶" onClick={() => exec("changeArrowhead", { position: "end", type: "triangle" })}>
                <svg width="22" height="22" viewBox="0 0 22 22" stroke="currentColor" strokeWidth={1.6}><path d="M4 11h10" /><path d="m13 7 5 4-5 4z" fill="currentColor" /></svg>
              </button>
              <button className={`opt ${v.endHead === "dot" ? "on" : ""}`} title="●" onClick={() => exec("changeArrowhead", { position: "end", type: "dot" })}>
                <svg width="22" height="22" viewBox="0 0 22 22" stroke="currentColor" strokeWidth={1.6}><path d="M4 11h10" /><circle cx="16" cy="11" r="2.6" fill="currentColor" /></svg>
              </button>
            </div>
          </Row>
        </>
      )}
      {(hasText || selected.some((e) => e.boundElements?.some((b: any) => b.type === "text"))) && (
        <>
          <Row label={t("fontSize")}>
            <Opts value={v.fontSize} label={t("fontSize")} onPick={(x) => exec("changeFontSize", x)}
              options={[{ v: 16, label: "S" }, { v: 20, label: "M" }, { v: 28, label: "L" }, { v: 36, label: "XL" }]} />
          </Row>
          <Row label={t("fontFamily")}>
            <Opts value={v.fontFamily} label={t("fontFamily")} onPick={(x) => exec("changeFontFamily", { currentItemFontFamily: x })}
              options={[{ v: 5, label: t("fHand") }, { v: 6, label: t("fNormal") }, { v: 8, label: t("fCode") }]} />
          </Row>
          <Row label={t("textAlign")}>
            <Opts value={v.align} label={t("textAlign")} onPick={(x) => exec("changeTextAlign", x)}
              options={[
                { v: "left", label: t("left"), icon: <svg width="22" height="22" viewBox="0 0 22 22" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round"><path d="M4 6h14M4 11h9M4 16h12" /></svg> },
                { v: "center", label: t("center"), icon: <svg width="22" height="22" viewBox="0 0 22 22" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round"><path d="M4 6h14M6.5 11h9M5 16h12" /></svg> },
                { v: "right", label: t("right"), icon: <svg width="22" height="22" viewBox="0 0 22 22" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round"><path d="M4 6h14M9 11h9M6 16h12" /></svg> },
              ]} />
          </Row>
        </>
      )}
      <Row label={t("opacity")}>
        <div className="range-row">
          <input type="range" min={0} max={100} step={5} value={v.opacity ?? 100} aria-label={t("opacity")}
            onChange={(e) => exec("changeOpacity", Number(e.target.value))} />
          <output>{v.opacity ?? "—"}</output>
        </div>
      </Row>
    </>
  );

  const A = ({ name, label, icon, value, disabled }: { name: string; label: string; icon: ReactNode; value?: any; disabled?: boolean }) => (
    <button className="opt" title={label} aria-label={label} disabled={disabled} onClick={() => exec(name, value)}>{icon}</button>
  );

  const arrangeTab = sel && (
    <>
      <Row label={t("layers")}>
        <div className="opts">
          <A name="sendToBack" label={t("toBack")} icon={<I.toBack size={20} />} />
          <A name="sendBackward" label={t("backward")} icon={<I.backward size={20} />} />
          <A name="bringForward" label={t("forward")} icon={<I.forward size={20} />} />
          <A name="bringToFront" label={t("toFront")} icon={<I.toFront size={20} />} />
        </div>
      </Row>
      {multi && (
        <Row label={t("align")}>
          <div className="opts wrap">
            <A name="alignLeft" label={t("alignLeft")} icon={<I.alignLeft size={20} />} />
            <A name="alignHorizontallyCentered" label={t("alignHCenter")} icon={<I.alignHC size={20} />} />
            <A name="alignRight" label={t("alignRight")} icon={<I.alignRight size={20} />} />
            <A name="alignTop" label={t("alignTop")} icon={<I.alignTop size={20} />} />
            <A name="alignVerticallyCentered" label={t("alignVCenter")} icon={<I.alignVC size={20} />} />
            <A name="alignBottom" label={t("alignBottom")} icon={<I.alignBottom size={20} />} />
            <button className="opt" title={t("distributeH")} aria-label={t("distributeH")} onClick={() => (els.length >= 3 ? exec("distributeHorizontally") : toast(t("needThree")))}><I.distH size={20} /></button>
            <button className="opt" title={t("distributeV")} aria-label={t("distributeV")} onClick={() => (els.length >= 3 ? exec("distributeVertically") : toast(t("needThree")))}><I.distV size={20} /></button>
          </div>
        </Row>
      )}
      <Row label={t("actions")}>
        <div className="opts wrap">
          <A name="duplicateSelection" label={t("duplicate")} icon={<I.copy size={20} />} />
          {multi && !grouped && <A name="group" label={t("group")} icon={<I.group size={20} />} />}
          {grouped && <A name="ungroup" label={t("ungroup")} icon={<I.ungroup size={20} />} />}
          <A name="toggleElementLock" label={locked ? t("unlock") : t("lock")} icon={locked ? <I.unlock size={20} /> : <I.lock size={20} />} />
          <A name="flipHorizontal" label={t("flipH")} icon={<I.flipH size={20} />} />
          <A name="flipVertical" label={t("flipV")} icon={<I.flipV size={20} />} />
          <button className="opt" title={t("t_highlighter")} aria-label={t("t_highlighter")} onClick={() => highlightSelection()}><I.highlighter size={20} /></button>
          {els.length === 1 && !["arrow", "line", "freedraw"].includes(els[0].type) && (
            <button className="opt" title={`${t("addBranch")} — Tab`} aria-label={t("addBranch")} onClick={() => addBranch("child", t("newIdea"))}><I.branch size={20} /></button>
          )}
          <A name="wrapSelectionInFrame" label={t("wrapFrame")} icon={<I.frame size={20} />} />
          <A name="deleteSelectedElements" label={t("delete")} icon={<I.trash size={20} />} />
        </div>
      </Row>
    </>
  );

  return (
    <aside className={`props ${mobile ? "props-sheet" : ""} ${collapsed ? "collapsed" : ""}`} aria-label={t("props")}>
      <header className="props-head">
        {sel ? (
          <div className="props-tabs" role="tablist">
            <button role="tab" aria-selected={section === "style"} className={section === "style" ? "on" : ""} onClick={() => { setSection("style"); collapsed && onToggle(); }}>{t("props")}</button>
            <button role="tab" aria-selected={section === "arrange"} className={section === "arrange" ? "on" : ""} onClick={() => { setSection("arrange"); collapsed && onToggle(); }}>{t("actions")}</button>
          </div>
        ) : <span className="props-title">{t("props")}</span>}
        <button className="icon-btn sm" onClick={onToggle} aria-label={collapsed ? t("expand") : t("collapse")} title={collapsed ? t("expand") : t("collapse")}>
          <I.chevDown size={18} style={{ transform: collapsed ? "rotate(180deg)" : undefined }} />
        </button>
      </header>
      {!collapsed && <div className="props-body">{section === "arrange" && sel ? arrangeTab : styleTab}</div>}
    </aside>
  );
}
