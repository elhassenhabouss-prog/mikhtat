import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Excalidraw, hashElementsVersion, viewportCoordsToSceneCoords } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { getProject, getScene, saveScene, updateProject, type ProjectMeta } from "../db";
import { useSettings, resolvedTheme } from "../settings";
import { useT, engineLang } from "../i18n";
import { loadCanvasArabicFonts } from "../fonts";
import { I, Logo } from "../ui/icons";
import { toast, useMenu, pickFile, type MenuItem } from "../ui/kit";
import { Splash } from "../App";
import { attachEngine, exec, canUndo, canRedo, addElements, startTextEditing, convertToExcalidrawElements, CaptureUpdateAction, getAPI, centerOnViewport } from "./bridge";
import { Toolbar, activateTool, syncVariant, currentVariant, type ToolId } from "./Toolbar";
import { Properties, type PanelSnap } from "./Properties";
import { Minimap } from "./Minimap";
import { applyRecognition, addBranch, autoLayout, triangleSkeleton, stickySkeleton } from "./smart";
import { makeThumbnail, importScene, remapIds } from "./exporter";
import { ExportDialog, MermaidDialog, OutlineDialog, TemplatesDialog, SettingsDialog, ShortcutsDialog, insertTemplate, boardBg, BOARD_BGS } from "../ui/dialogs";

type Loaded = { meta: ProjectMeta; elements: any[]; appState: any; files: any };

export default function Editor({ projectId, onHome }: { projectId: string; onHome: () => void }) {
  const [data, setData] = useState<Loaded | null>(null);
  useEffect(() => {
    let alive = true;
    Promise.all([getProject(projectId), getScene(projectId), loadCanvasArabicFonts()]).then(([meta, scene]) => {
      if (!alive) return;
      if (!meta || !scene) { onHome(); return; }
      setData({ meta, elements: scene.elements ?? [], appState: scene.appState ?? {}, files: scene.files ?? {} });
    });
    return () => { alive = false; };
  }, [projectId]);
  if (!data) return <Splash />;
  return <EditorInner data={data} onHome={onHome} />;
}

function useViewport() {
  const get = () => ({ w: innerWidth, h: innerHeight });
  const [v, setV] = useState(get);
  useEffect(() => { const on = () => setV(get()); addEventListener("resize", on); return () => removeEventListener("resize", on); }, []);
  return { mobile: v.w < 700, compact: v.w < 1180 };
}

type Ui = { snap: PanelSnap; tool: ToolId; locked: boolean; zoom: number; undo: boolean; redo: boolean; count: number; editingText: boolean };

function EditorInner({ data, onHome }: { data: Loaded; onHome: () => void }) {
  const t = useT();
  const [settings, setSettings] = useSettings();
  const theme = resolvedTheme(settings);
  const dark = theme === "dark";
  const { mobile, compact } = useViewport();
  const projectId = data.meta.id;

  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  const [name, setName] = useState(data.meta.name);
  const [status, setStatus] = useState<"saved" | "saving" | "unsaved">("saved");
  const [dialog, setDialog] = useState<null | "export" | "mermaid" | "outline" | "templates" | "settings" | "shortcuts">(null);
  const [bgKey, setBgKey] = useState<string>(data.appState.mkBg ?? settings.canvasBgLight);
  const [showGrid, setShowGrid] = useState<boolean>(data.appState.mkGrid ?? settings.gridDefault);
  const [fullscreen, setFullscreen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draft, setDraft] = useState<null | { kind: "triangle"; x0: number; y0: number; x1: number; y1: number }>(null);
  const [menu, openMenu] = useMenu();
  const [ui, setUi] = useState<Ui>({ snap: { selected: [], st: {}, tool: "selection" }, tool: "selection", locked: false, zoom: 1, undo: false, redo: false, count: data.elements.length, editingText: false });

  const gridRef = useRef<HTMLDivElement>(null);
  const uiSig = useRef("");
  const uiRaf = useRef(0);
  const lastVersion = useRef<number | null>(null);
  const saveTimer = useRef<number>(0);
  const saveChain = useRef<Promise<void>>(Promise.resolve());
  const lastThumb = useRef(0);
  const bgRef = useRef(bgKey); bgRef.current = bgKey;
  const gridOnRef = useRef(showGrid); gridOnRef.current = showGrid;
  const nameRef = useRef(name); nameRef.current = name;

  const initialData = useMemo(() => ({
    elements: data.elements,
    files: data.files,
    appState: {
      ...pick(data.appState, ["scrollX", "scrollY", "zoom", "currentItemStrokeColor", "currentItemBackgroundColor", "currentItemFillStyle", "currentItemStrokeWidth", "currentItemRoughness", "currentItemFontFamily", "currentItemFontSize", "currentItemOpacity"]),
      viewBackgroundColor: "transparent",
      gridSize: settings.gridSize,
      gridStep: 5,
      name: data.meta.name,
      currentItemFontFamily: data.appState.currentItemFontFamily ?? 5,
      currentItemRoughness: data.appState.currentItemRoughness ?? 1,
      currentItemStrokeColor: data.appState.currentItemStrokeColor ?? "#1F2421",
    },
    scrollToContent: data.appState.scrollX === undefined && data.elements.length > 0,
  }), []);

  /* ---------------- save ---------------- */
  const doSave = useCallback(async (withThumb = false) => {
    const a = getAPI();
    if (!a) return;
    const els = a.getSceneElements();
    const st = a.getAppState();
    const allFiles = a.getFiles();
    const files: Record<string, any> = {};
    for (const e of els) if (e.type === "image" && (e as any).fileId && allFiles[(e as any).fileId]) files[(e as any).fileId] = allFiles[(e as any).fileId];
    const appState = {
      ...pick(st, ["scrollX", "scrollY", "zoom", "currentItemStrokeColor", "currentItemBackgroundColor", "currentItemFillStyle", "currentItemStrokeWidth", "currentItemRoughness", "currentItemFontFamily", "currentItemFontSize", "currentItemOpacity"]),
      mkBg: bgRef.current, mkGrid: gridOnRef.current,
    };
    const patch: Partial<ProjectMeta> = { elementCount: els.length };
    if (withThumb || Date.now() - lastThumb.current > 5000) {
      try { patch.thumbnail = await makeThumbnail(els as any, st, allFiles, false, boardBg(bgRef.current, false)); lastThumb.current = Date.now(); } catch { /* ignore thumb errors */ }
    }
    await saveScene(projectId, { id: projectId, elements: els as any[], appState, files }, patch);
  }, [projectId]);

  const save = useCallback((withThumb = false) => {
    clearTimeout(saveTimer.current);
    setStatus("saving");
    saveChain.current = saveChain.current
      .then(() => doSave(withThumb))
      .then(() => setStatus((s) => (s === "saving" ? "saved" : s)))
      .catch((e) => { console.error(e); setStatus("unsaved"); toast(String(e?.message ?? e), "error"); });
    return saveChain.current;
  }, [doSave]);

  const settingsRef = useRef(settings); settingsRef.current = settings;
  const scheduleSave = useCallback(() => {
    if (!settingsRef.current.autosave) return;
    clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => save(), settingsRef.current.autosaveDelay);
  }, [save]);

  // flush on hide / unload / leave
  useEffect(() => {
    const flush = () => { if (getAPI()) { clearTimeout(saveTimer.current); doSave(true); } };
    const vis = () => document.visibilityState === "hidden" && flush();
    addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", vis);
    return () => { removeEventListener("pagehide", flush); document.removeEventListener("visibilitychange", vis); };
  }, [doSave]);

  const goHome = async () => {
    if (getAPI()) await save(true);
    onHome();
  };

  /* ---------------- engine change → ui snapshot + autosave ---------------- */
  const computeUi = useCallback(() => {
    uiRaf.current = 0;
    const a = getAPI();
    if (!a) return;
    const st = a.getAppState();
    const els = a.getSceneElements();
    const ids = st.selectedElementIds;
    const selected = els.filter((e) => ids[e.id]);
    const tool = syncVariant(st.activeTool.type, (st.activeTool as any).customType);
    const sig = [
      tool, st.activeTool.locked, st.zoom.value.toFixed(3), selected.map((e) => e.id + ":" + e.version).join(","), els.length,
      st.currentItemStrokeColor, st.currentItemBackgroundColor, st.currentItemFillStyle, st.currentItemStrokeWidth, st.currentItemStrokeStyle,
      st.currentItemRoughness, st.currentItemOpacity, st.currentItemRoundness, st.currentItemFontSize, st.currentItemFontFamily, st.currentItemTextAlign,
      st.currentItemArrowType, st.currentItemStartArrowhead, st.currentItemEndArrowhead, canUndo(), canRedo(), !!(st as any).editingTextElement,
    ].join("|");
    if (sig === uiSig.current) return;
    uiSig.current = sig;
    setUi({
      snap: { selected, st, tool: st.activeTool.type }, tool, locked: !!st.activeTool.locked, zoom: st.zoom.value,
      undo: canUndo(), redo: canRedo(), count: els.length, editingText: !!(st as any).editingTextElement,
    });
  }, []);

  const onChange = useCallback((elements: readonly any[], _st: any, files: any) => {
    if (!uiRaf.current) uiRaf.current = requestAnimationFrame(computeUi);
    const v = hashElementsVersion(elements as any) + Object.keys(files).length * 7919;
    if (lastVersion.current === null) { lastVersion.current = v; return; }
    if (v !== lastVersion.current) {
      lastVersion.current = v;
      setStatus("unsaved");
      scheduleSave();
    }
  }, [computeUi, scheduleSave]);

  /* ---------------- grid layer follows scroll/zoom ---------------- */
  const paintGrid = useCallback(() => {
    const a = getAPI(), el = gridRef.current;
    if (!a || !el) return;
    const st = a.getAppState();
    const g = settingsRef.current.gridSize * st.zoom.value;
    if (g < 7) { el.style.opacity = "0"; return; }
    el.style.opacity = "1";
    const ox = st.scrollX * st.zoom.value, oy = st.scrollY * st.zoom.value;
    el.style.backgroundSize = `${g}px ${g}px, ${g * 5}px ${g * 5}px`;
    el.style.backgroundPosition = `${ox - g / 2}px ${oy - g / 2}px, ${ox - g * 2.5}px ${oy - g * 2.5}px`;
  }, []);

  /* ---------------- engine attach ---------------- */
  const onApi = useCallback((a: ExcalidrawImperativeAPI) => {
    setApi(a);
  }, []);

  useEffect(() => {
    if (!api) return;
    attachEngine(api);
    const unsubs: (() => void)[] = [];
    unsubs.push(api.onScrollChange(() => paintGrid()));
    requestAnimationFrame(() => { paintGrid(); computeUi(); });
    // a saved viewport that shows none of the content (e.g. after an undone insert) → bring content into view
    setTimeout(() => {
      const els = api.getSceneElements();
      if (!els.length) return;
      const s = api.getAppState(), z = s.zoom.value;
      const vx1 = -s.scrollX, vy1 = -s.scrollY, vx2 = vx1 + s.width / z, vy2 = vy1 + s.height / z;
      const visible = els.some((e: any) => e.x < vx2 && e.x + e.width > vx1 && e.y < vy2 && e.y + e.height > vy1);
      if (!visible) api.scrollToContent(undefined, { fitToViewport: true, viewportZoomFactor: 0.85 });
    }, 120);

    // custom tools (triangle / sticky)
    unsubs.push(api.onPointerDown((activeTool: any, pds: any, event: any) => {
      if (activeTool.type !== "custom") return;
      const kind = activeTool.customType as "triangle" | "sticky";
      const x0 = event.clientX, y0 = event.clientY;
      if (kind === "triangle") setDraft({ kind, x0, y0, x1: x0, y1: y0 });
      const move = (e: PointerEvent) => kind === "triangle" && setDraft({ kind, x0, y0, x1: e.clientX, y1: e.clientY });
      const up = (e: PointerEvent) => {
        removeEventListener("pointermove", move);
        removeEventListener("pointerup", up);
        setDraft(null);
        const st = api.getAppState();
        const p0 = viewportCoordsToSceneCoords({ clientX: x0, clientY: y0 }, st as any);
        const p1 = viewportCoordsToSceneCoords({ clientX: e.clientX, clientY: e.clientY }, st as any);
        if (kind === "triangle") {
          let x = Math.min(p0.x, p1.x), y = Math.min(p0.y, p1.y), w = Math.abs(p1.x - p0.x), h = Math.abs(p1.y - p0.y);
          if (w < 8 && h < 8) { w = 160; h = 140; x = p0.x - w / 2; y = p0.y - h / 2; }
          if (e.shiftKey) { const s = Math.max(w, h); w = s; h = s * 0.866; }
          const els = convertToExcalidrawElements([triangleSkeleton(x, y, w, h, st) as any]);
          addElements(els as any[]);
        } else {
          const els = convertToExcalidrawElements([stickySkeleton(p1.x - 100, p1.y - 80, st) as any]);
          addElements(els as any[]);
          const id = (els[0] as any).id;
          if (!st.activeTool.locked) activateTool("selection");
          setTimeout(() => { const live = api.getSceneElements().find((x) => x.id === id); live && startTextEditing(live); }, 30);
          return;
        }
        if (!st.activeTool.locked) activateTool("selection");
      };
      addEventListener("pointermove", move);
      addEventListener("pointerup", up);
    }));

    // freehand → shape
    unsubs.push(api.onPointerUp((activeTool: any) => {
      if (activeTool.type !== "freedraw" || !settingsRef.current.shapeRecognition || currentVariant() === "highlighter") return;
      setTimeout(() => {
        const els = api.getSceneElements();
        const last = els[els.length - 1] as any;
        if (last?.type === "freedraw" && Date.now() - (last.updated ?? 0) < 1500 && applyRecognition(last)) toast(t("recognized"), "success", undefined, 1400);
      }, 30);
    }));
    return () => unsubs.forEach((u) => u());
  }, [api]);

  useEffect(() => { paintGrid(); }, [settings.gridSize, showGrid, paintGrid]);

  useEffect(() => {
    getAPI()?.updateScene({ appState: { gridSize: settings.gridSize, gridStep: 5 } as any, captureUpdate: CaptureUpdateAction.NEVER });
  }, [settings.gridSize]);

  /* ---------------- keyboard ---------------- */
  useEffect(() => {
    const KEYS: Record<string, ToolId> = {
      v: "selection", "1": "selection", h: "hand", p: "freedraw", "7": "freedraw", u: "highlighter", e: "eraser", "0": "eraser",
      r: "rectangle", "2": "rectangle", d: "diamond", "3": "diamond", o: "ellipse", "4": "ellipse", y: "triangle",
      a: "arrow", "5": "arrow", c: "connector", l: "line", "6": "line", j: "curve", t: "text", "8": "text", n: "sticky", "9": "image", f: "frame", k: "laser",
    };
    const onKey = (e: KeyboardEvent) => {
      const a = getAPI();
      if (!a || !e.isTrusted) return;
      const tgt = e.target as HTMLElement;
      if (tgt?.closest?.("input, textarea, select, [contenteditable='true'], .dialog, .menu")) return;
      if (document.querySelector(".dialog-backdrop")) return;
      const st: any = a.getAppState();
      if (st.editingTextElement || st.newElement || st.selectedLinearElement?.isEditing) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      const stop = () => { e.preventDefault(); e.stopPropagation(); };
      if (mod && key === "s") { stop(); save(true); return; }
      if (mod && e.shiftKey && key === "e") { stop(); setDialog("export"); return; }
      if (mod && (e.key === "'" || e.code === "Quote")) { stop(); setSettings({ snapToGrid: !settingsRef.current.snapToGrid }); return; }
      if (e.key === "Tab" && Object.keys(st.selectedElementIds).length) {
        stop();
        if (!addBranch(e.shiftKey ? "sibling" : "child", t("newIdea"))) toast(t("selectToBranch"));
        return;
      }
      if (e.key === "?" ) { stop(); setDialog("shortcuts"); return; }
      if (e.key === "Escape" && Object.keys(st.selectedElementIds).length && st.activeTool?.type === "selection") {
        stop();
        a.updateScene({ appState: { selectedElementIds: {}, selectedGroupIds: {}, editingGroupId: null } as any });
        return;
      }
      if (e.shiftKey && !mod && e.code === "Digit1") { stop(); exec("zoomToFit"); return; }
      if (e.shiftKey && !mod && e.code === "Digit2") { stop(); exec("zoomToFitSelection"); return; }
      if (!mod && !e.altKey && !e.shiftKey && KEYS[key] && e.code !== "Space") { stop(); activateTool(KEYS[key]); return; }
    };
    addEventListener("keydown", onKey, true);
    return () => removeEventListener("keydown", onKey, true);
  }, [save, t]);

  useEffect(() => {
    const on = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);

  // background / grid preference changes count as edits
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } setStatus("unsaved"); scheduleSave(); }, [bgKey, showGrid]);

  // mobile: close the sheet when selection clears
  useEffect(() => { if (!ui.snap.selected.length) setSheetOpen(false); }, [ui.snap.selected.length]);

  /* ---------------- actions ---------------- */
  const renameBoard = async (v: string) => {
    const n = v.trim() || t("untitled");
    setName(n);
    await updateProject(projectId, { name: n }, true);
  };

  const zoomTo = (action: string) => exec(action);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => toast("Fullscreen unavailable", "error"));
  };

  const importInto = async () => {
    const f = await pickFile(".json,.excalidraw,.mikhtat,application/json");
    if (!f) return;
    try {
      const scene = await importScene(f);
      const a = getAPI()!;
      a.addFiles(Object.values(scene.files ?? {}));
      const live = (scene.elements ?? []).filter((e: any) => !e.isDeleted);
      if (!live.length) { toast(t("importFail"), "error"); return; }
      addElements(centerOnViewport(remapIds(live as any[])));
      toast(t("imported"), "success");
    } catch { toast(t("importFail"), "error"); }
  };

  const moreItems = (): MenuItem[] => [
    { label: t("t_laser"), icon: <I.laser size={18} />, hint: "K", onSelect: () => activateTool("laser") },
    { type: "sep" },
    { label: t("templates"), icon: <I.templates size={18} />, onSelect: () => setDialog("templates") },
    { label: t("mermaid"), icon: <I.flow size={18} />, onSelect: () => setDialog("mermaid") },
    { label: t("outline"), icon: <I.list size={18} />, onSelect: () => setDialog("outline") },
    { type: "sep" },
    { label: t("shapeRecognition"), checked: settings.shapeRecognition, onSelect: () => setSettings({ shapeRecognition: !settings.shapeRecognition }) },
  ];

  const smartItems = (): MenuItem[] => [
    { label: t("autoLayout") + " ⟷", icon: <I.tree size={18} />, onSelect: () => { if (!autoLayout("h")) toast(t("noTree")); else toast(t("layoutDone"), "success"); } },
    { label: t("autoLayout") + " ↕", icon: <I.layout size={18} />, onSelect: () => { if (!autoLayout("v")) toast(t("noTree")); else toast(t("layoutDone"), "success"); } },
    { label: t("addBranch"), icon: <I.branch size={18} />, hint: "Tab", onSelect: () => { if (!addBranch("child", t("newIdea"))) toast(t("selectToBranch")); } },
    { label: t("addSibling"), icon: <I.branch size={18} />, hint: "⇧Tab", onSelect: () => { if (!addBranch("sibling", t("newIdea"))) toast(t("selectToBranch")); } },
    { type: "sep" },
    { label: t("distributeH"), icon: <I.distH size={18} />, onSelect: () => (ui.snap.selected.filter((e) => !e.containerId).length >= 3 ? exec("distributeHorizontally") : toast(t("needThree"))) },
    { label: t("distributeV"), icon: <I.distV size={18} />, onSelect: () => (ui.snap.selected.filter((e) => !e.containerId).length >= 3 ? exec("distributeVertically") : toast(t("needThree"))) },
    { label: t("alignHCenter"), icon: <I.alignHC size={18} />, onSelect: () => (ui.snap.selected.length >= 2 ? exec("alignHorizontallyCentered") : toast(t("needTwo"))) },
    { label: t("alignVCenter"), icon: <I.alignVC size={18} />, onSelect: () => (ui.snap.selected.length >= 2 ? exec("alignVerticallyCentered") : toast(t("needTwo"))) },
    { type: "sep" },
    { label: t("mermaid"), icon: <I.flow size={18} />, onSelect: () => setDialog("mermaid") },
    { label: t("outline"), icon: <I.list size={18} />, onSelect: () => setDialog("outline") },
    { label: t("shapeRecognition"), checked: settings.shapeRecognition, onSelect: () => setSettings({ shapeRecognition: !settings.shapeRecognition }) },
  ];

  const boardMenu = (): MenuItem[] => [
    { label: t("home"), icon: <I.home size={18} />, onSelect: goHome },
    { label: t("save"), icon: <I.check size={18} />, hint: "Ctrl+S", onSelect: () => save(true) },
    { label: t("importBoard"), icon: <I.upload size={18} />, onSelect: importInto },
    { label: t("export"), icon: <I.download size={18} />, hint: "Ctrl+Shift+E", onSelect: () => setDialog("export") },
    { type: "sep" },
    { type: "label", label: t("canvasBg") },
    ...BOARD_BGS.map((b) => ({ label: t(`bg_${b.key}` as any), checked: bgKey === b.key, onSelect: () => setBgKey(b.key) })),
    { type: "sep" },
    { label: dark ? t("light") : t("dark"), icon: dark ? <I.sun size={18} /> : <I.moon size={18} />, onSelect: () => setSettings({ theme: dark ? "light" : "dark" }) },
    { label: t("fullscreen"), icon: <I.fullscreen size={18} />, onSelect: toggleFullscreen },
    { label: t("shortcuts"), icon: <I.keyboard size={18} />, hint: "?", onSelect: () => setDialog("shortcuts") },
    { label: t("settings"), icon: <I.settings size={18} />, onSelect: () => setDialog("settings") },
  ];

  const tool = ui.tool;
  const showPanel = !ui.editingText && (ui.snap.selected.length > 0 || ["rectangle", "ellipse", "diamond", "line", "arrow", "freedraw", "text", "custom"].includes(ui.snap.tool));
  const statusLabel = status === "saved" ? t("saved") : status === "saving" ? t("saving") : t("unsaved");

  return (
    <div className={`editor ${mobile ? "is-mobile" : ""} ${compact ? "is-compact" : ""} tool-${tool}`} style={{ "--board-bg": boardBg(bgKey, dark) } as any}>
      <div ref={gridRef} className={`grid-layer ${showGrid ? "" : "off"}`} aria-hidden="true" />
      <div className="engine-host">
        <Excalidraw
          excalidrawAPI={onApi}
          initialData={initialData as any}
          onChange={onChange}
          langCode={engineLang[t.lang]}
          theme={theme}
          gridModeEnabled={settings.snapToGrid}
          objectsSnapModeEnabled={settings.smartGuides}
          handleKeyboardGlobally
          autoFocus
          aiEnabled={false}
          name={name}
          UIOptions={{ canvasActions: { changeViewBackgroundColor: false, clearCanvas: false, export: false, loadScene: false, saveToActiveFile: false, toggleTheme: false, saveAsImage: false }, tools: { image: true } }}
        />
      </div>

      {draft && (
        <svg className="draft-overlay" aria-hidden="true">
          {(() => {
            const x = Math.min(draft.x0, draft.x1), y = Math.min(draft.y0, draft.y1), w = Math.abs(draft.x1 - draft.x0), h = Math.abs(draft.y1 - draft.y0);
            return <path d={`M${x + w / 2} ${y} L${x + w} ${y + h} L${x} ${y + h} Z`} />;
          })()}
        </svg>
      )}

      {/* top bar */}
      <header className="topbar">
        <div className="topbar-start island">
          <button className="brand-btn" onClick={goHome} title={t("home")} aria-label={t("home")}><Logo size={28} /></button>
          {!mobile && <span className="sep-v" />}
          <input className="board-name" value={name} dir="auto" aria-label="name" onChange={(e) => setName(e.target.value)}
            onBlur={(e) => renameBoard(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
          <span className={`save-chip ${status}`} title={statusLabel} role="status" aria-live="polite">
            <span className="dot" />{!mobile && statusLabel}
          </span>
        </div>
        <div className="topbar-end island">
          {!mobile && <button className="btn btn-ghost btn-sm" onClick={() => setDialog("templates")} aria-label={t("templates")} title={t("templates")}><I.templates size={18} />{!compact && t("templates")}</button>}
          <button className="btn btn-ghost btn-sm" onClick={(e) => openMenu({ anchor: e.currentTarget, items: smartItems(), align: "end" })} aria-haspopup="menu" aria-label={t("smart")} title={t("smart")}>
            <I.spark size={18} />{!compact && t("smart")}
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => setDialog("export")} aria-label={t("export")} title={t("export")}><I.download size={18} />{!mobile && t("export")}</button>
          <button className="icon-btn" onClick={(e) => openMenu({ anchor: e.currentTarget, items: boardMenu(), align: "end" })} aria-label={t("more")} aria-haspopup="menu"><I.menu /></button>
        </div>
      </header>

      {/* properties */}
      {showPanel && (!mobile || sheetOpen) && (
        <Properties snap={ui.snap} mobile={mobile} collapsed={!mobile && settings.panelCollapsed}
          onToggle={() => (mobile ? setSheetOpen(false) : setSettings({ panelCollapsed: !settings.panelCollapsed }))} />
      )}

      {/* bottom */}
      <footer className="bottombar">
        <div className="island zoom-controls">
          {!mobile && <>
            <button className="icon-btn" onClick={() => zoomTo("zoomOut")} title={t("zoomOut")} aria-label={t("zoomOut")}><I.minus size={18} /></button>
            <button className="zoom-value" onClick={() => zoomTo("resetZoom")} title={t("zoomReset")}>{Math.round(ui.zoom * 100)}%</button>
            <button className="icon-btn" onClick={() => zoomTo("zoomIn")} title={t("zoomIn")} aria-label={t("zoomIn")}><I.plus size={18} /></button>
          </>}
          <button className="icon-btn" onClick={() => zoomTo("zoomToFit")} title={t("zoomFit")} aria-label={t("zoomFit")}><I.fit size={18} /></button>
          <span className="sep-v" />
          <button className="icon-btn" disabled={!ui.undo} onClick={() => exec("undo")} title={t("undo") + " — Ctrl+Z"} aria-label={t("undo")}><I.undo size={18} className="flip-rtl" /></button>
          <button className="icon-btn" disabled={!ui.redo} onClick={() => exec("redo")} title={t("redo") + " — Ctrl+Shift+Z"} aria-label={t("redo")}><I.redo size={18} className="flip-rtl" /></button>
          {mobile && ui.snap.selected.length > 0 && <>
            <span className="sep-v" />
            <button className={`icon-btn ${sheetOpen ? "on" : ""}`} onClick={() => setSheetOpen((s) => !s)} aria-label={t("props")}><I.sliders size={18} /></button>
            <button className="icon-btn" onClick={() => exec("deleteSelectedElements")} aria-label={t("delete")}><I.trash size={18} /></button>
          </>}
        </div>
        <div className="bottom-end">
          {!mobile && settings.minimap && api && <Minimap dark={dark} />}
          {!(mobile && ui.snap.selected.length > 0) && <div className="island view-toggles">
            <button className={`icon-btn ${showGrid ? "on" : ""}`} aria-pressed={showGrid} onClick={() => setShowGrid(!showGrid)} title={t("grid")} aria-label={t("grid")}><I.grid size={18} /></button>
            {!mobile && <button className={`icon-btn ${settings.snapToGrid ? "on" : ""}`} aria-pressed={settings.snapToGrid} onClick={() => setSettings({ snapToGrid: !settings.snapToGrid })} title={t("snapGrid") + " — Ctrl+'"} aria-label={t("snapGrid")}><I.magnet size={18} /></button>}
            {!mobile && <button className={`icon-btn ${settings.smartGuides ? "on" : ""}`} aria-pressed={settings.smartGuides} onClick={() => setSettings({ smartGuides: !settings.smartGuides })} title={t("smartGuides")} aria-label={t("smartGuides")}><I.guides size={18} /></button>}
            {!mobile && <button className={`icon-btn ${settings.minimap ? "on" : ""}`} aria-pressed={settings.minimap} onClick={() => setSettings({ minimap: !settings.minimap })} title={t("minimap")} aria-label={t("minimap")}><I.map size={18} /></button>}
            <button className="icon-btn" onClick={toggleFullscreen} title={t("fullscreen")} aria-label={t("fullscreen")}>{fullscreen ? <I.exitFullscreen size={18} /> : <I.fullscreen size={18} />}</button>
          </div>}
        </div>
      </footer>

      {!mobile && <Toolbar active={tool} locked={ui.locked} compact={compact} mobile={false} onMore={(el) => openMenu({ anchor: el, items: moreItems(), align: "end", placement: "top" })} />}
      {mobile && (
        <div className="mobile-toolbar-wrap">
          <Toolbar active={tool} locked={ui.locked} compact mobile onMore={(el) => openMenu({ anchor: el, items: moreItems(), align: "end", placement: "top" })} />
        </div>
      )}

      {ui.count === 0 && tool === "selection" && (
        <div className="empty-hint" aria-hidden="true">
          <Logo size={40} />
          <h2>{t("welcomeTitle")}</h2>
          <p>{t("welcomeHint")}</p>
        </div>
      )}

      {menu}
      {dialog === "export" && <ExportDialog name={name} bgKey={bgKey} onClose={() => setDialog(null)} />}
      {dialog === "mermaid" && <MermaidDialog onClose={() => setDialog(null)} />}
      {dialog === "outline" && <OutlineDialog onClose={() => setDialog(null)} />}
      {dialog === "templates" && <TemplatesDialog mode="insert" onClose={() => setDialog(null)} onPick={(id) => insertTemplate(id, t.lang)} />}
      {dialog === "settings" && <SettingsDialog onClose={() => setDialog(null)} />}
      {dialog === "shortcuts" && <ShortcutsDialog onClose={() => setDialog(null)} />}
    </div>
  );
}

function pick(o: any, keys: string[]) {
  const r: any = {};
  for (const k of keys) if (o?.[k] !== undefined) r[k] = o[k];
  return r;
}
