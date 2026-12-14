import { useEffect, useMemo, useRef, useState } from "react";
import { exportToSvg, convertToExcalidrawElements } from "@excalidraw/excalidraw";
import { Dialog, Segmented, Switch, toast } from "./kit";
import { I, Icon, type IconName } from "./icons";
import { useT, type Lang, type TKey } from "../i18n";
import { useSettings, resolvedTheme } from "../settings";
import { doExport, copyPng, pickElements, renderPng, type ExportFormat } from "../editor/exporter";
import { templateSkeleton, TEMPLATE_IDS, TEMPLATE_ICONS, type TemplateId } from "../editor/templates";
import { parseOutline, mindMapSkeleton } from "../editor/smart";
import { getAPI, addElements, centerOnViewport } from "../editor/bridge";

export { BOARD_BGS, boardBg } from "./boards";
import { BOARD_BGS, boardBg } from "./boards";

/* ================= export ================= */
export function ExportDialog({ name, onClose, bgKey }: { name: string; onClose: () => void; bgKey?: string }) {
  const t = useT();
  const api = getAPI()!;
  const st = api.getAppState();
  const hasSel = Object.keys(st.selectedElementIds).length > 0;
  const [format, setFormat] = useState<ExportFormat>("png");
  const [onlySelected, setOnlySelected] = useState(hasSel);
  const [background, setBackground] = useState(true);
  const [dark, setDark] = useState(false);
  const [scale, setScale] = useState(2);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const opts = { format, onlySelected, background, dark, scale, bg: boardBg(bgKey, false) };
  const els = useMemo(() => pickElements(api.getSceneElements(), st, onlySelected), [onlySelected]);

  useEffect(() => {
    let url: string | null = null, alive = true;
    if (!els.length) { setPreview(null); return; }
    renderPng(els, st, api.getFiles(), { ...opts, scale: 1 }).then((b) => { if (!alive) return; url = URL.createObjectURL(b); setPreview(url); });
    return () => { alive = false; url && URL.revokeObjectURL(url); };
  }, [els, background, dark]);

  const run = async () => {
    if (!els.length) return toast(t("nothingToExport"), "error");
    setBusy(true);
    try { await doExport(name, els, st, api.getFiles(), opts); toast(t("exported"), "success"); onClose(); }
    catch (e) { console.error(e); toast(String(e), "error"); }
    finally { setBusy(false); }
  };

  const fmts: { v: ExportFormat; icon: IconName; d: TKey }[] = [
    { v: "png", icon: "image", d: "pngDesc" }, { v: "svg", icon: "curve", d: "svgDesc" }, { v: "pdf", icon: "file", d: "pdfDesc" }, { v: "json", icon: "templates", d: "jsonDesc" },
  ];
  return (
    <Dialog title={t("exportTitle")} onClose={onClose} wide
      footer={<>
        {(format === "png") && "ClipboardItem" in window && (
          <button className="btn btn-ghost" disabled={busy || !els.length} onClick={async () => { try { await copyPng(els, st, api.getFiles(), opts); toast(t("copied"), "success"); } catch (e) { toast(String(e), "error"); } }}>
            <I.copy size={18} /> {t("copyPng")}
          </button>
        )}
        <button className="btn btn-primary" disabled={busy || !els.length} onClick={run}><I.download size={18} /> {t("download")}</button>
      </>}>
      <div className="export-grid">
        <div className={`export-preview ${dark ? "dark" : ""} ${background ? "" : "checker"}`}>
          {preview ? <img src={preview} alt={t("preview")} /> : <span className="muted">{t("nothingToExport")}</span>}
        </div>
        <div className="export-opts">
          <div className="fmt-list" role="radiogroup" aria-label={t("format")}>
            {fmts.map((f) => (
              <button key={f.v} role="radio" aria-checked={format === f.v} className={`fmt ${format === f.v ? "on" : ""}`} onClick={() => setFormat(f.v)}>
                <Icon name={f.icon} size={20} />
                <span><b>{f.v.toUpperCase()}</b><small>{t(f.d)}</small></span>
              </button>
            ))}
          </div>
          <label className="field-label">{t("scope")}</label>
          <Segmented value={onlySelected ? "sel" : "all"} label={t("scope")} onChange={(v) => setOnlySelected(v === "sel")}
            options={[{ value: "all", label: t("wholeBoard") }, ...(hasSel ? [{ value: "sel" as const, label: t("selectionOnly") }] : [])]} />
          {format !== "json" && <>
            <Switch checked={background} onChange={setBackground} label={t("withBackground")} />
            <Switch checked={dark} onChange={setDark} label={t("darkExport")} />
          </>}
          {(format === "png" || format === "pdf") && <>
            <label className="field-label">{t("scale")}</label>
            <Segmented value={scale} label={t("scale")} onChange={(v) => setScale(Number(v))} options={[{ value: 1, label: "1×" }, { value: 2, label: "2×" }, { value: 3, label: "3×" }, { value: 4, label: "4×" }]} />
          </>}
        </div>
      </div>
    </Dialog>
  );
}

/* ================= mermaid ================= */
const MERMAID_SAMPLE: Record<Lang, string> = {
  ar: `flowchart TD
  A[الفكرة] --> B{هل هي قابلة للتنفيذ؟}
  B -->|نعم| C[خطة العمل]
  B -->|لا| D[إعادة الصياغة]
  D --> A
  C --> E((الإطلاق))`,
  en: `flowchart TD
  A[Idea] --> B{Feasible?}
  B -->|Yes| C[Action plan]
  B -->|No| D[Rethink]
  D --> A
  C --> E((Launch))`,
  fr: `flowchart TD
  A[Idée] --> B{Réalisable ?}
  B -->|Oui| C[Plan d’action]
  B -->|Non| D[Reformuler]
  D --> A
  C --> E((Lancement))`,
};

export function MermaidDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [src, setSrc] = useState(MERMAID_SAMPLE[t.lang]);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<{ elements: any[]; files: any } | null>(null);
  const prev = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    const h = setTimeout(async () => {
      try {
        const { parseMermaidToExcalidraw } = await import("@excalidraw/mermaid-to-excalidraw");
        const { elements, files } = await parseMermaidToExcalidraw(src, { themeVariables: { fontSize: "18px" } } as any);
        const els = convertToExcalidrawElements(elements as any, { regenerateIds: true });
        if (!alive) return;
        setResult({ elements: els as any[], files });
        setErr(null);
        const svg = await exportToSvg({ elements: els as any, files: files ?? null, appState: { exportBackground: false }, exportPadding: 12 } as any);
        if (alive && prev.current) { prev.current.innerHTML = ""; svg.style.maxWidth = "100%"; svg.style.height = "auto"; prev.current.appendChild(svg); }
      } catch (e: any) {
        if (!alive) return;
        setErr(String(e?.message ?? e).split("\n").slice(0, 3).join(" "));
        setResult(null);
      }
    }, 350);
    return () => { alive = false; clearTimeout(h); };
  }, [src]);

  const insert = () => {
    if (!result) return;
    addElements(centerOnViewport(result.elements), true, result.files);
    onClose();
  };

  return (
    <Dialog title={t("mermaidTitle")} onClose={onClose} wide="xl"
      footer={<><span className="muted small grow">{t("mermaidHint")}</span><button className="btn btn-primary" disabled={!result} onClick={insert}>{t("insert")}</button></>}>
      <div className="split">
        <textarea className="input code" dir="ltr" spellCheck={false} value={src} onChange={(e) => setSrc(e.target.value)} aria-label="Mermaid" />
        <div className="split-preview">
          {err ? <div className="error-box">{t("invalid")}: {err}</div> : null}
          <div ref={prev} className="svg-preview" style={{ display: err ? "none" : undefined }} />
        </div>
      </div>
    </Dialog>
  );
}

/* ================= outline → mind map ================= */
const OUTLINE_SAMPLE: Record<Lang, string> = {
  ar: `تعلم البرمجة
  الأساسيات
    المتغيرات
    الشروط
    الحلقات
  المشاريع
    موقع شخصي
    تطبيق مهام
  المصادر
    الكتب
    الدورات المجانية
  الممارسة اليومية`,
  en: `Learn to code
  Basics
    Variables
    Conditions
    Loops
  Projects
    Personal site
    Todo app
  Resources
    Books
    Free courses
  Daily practice`,
  fr: `Apprendre à coder
  Bases
    Variables
    Conditions
    Boucles
  Projets
    Site personnel
    Appli de tâches
  Ressources
    Livres
    Cours gratuits
  Pratique quotidienne`,
};

export function OutlineDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [src, setSrc] = useState(OUTLINE_SAMPLE[t.lang]);
  const prev = useRef<HTMLDivElement>(null);
  const tree = useMemo(() => parseOutline(src), [src]);
  useEffect(() => {
    let alive = true;
    const h = setTimeout(async () => {
      if (!tree || !prev.current) return;
      const els = convertToExcalidrawElements(mindMapSkeleton(tree, { roughness: 1 }), { regenerateIds: true });
      const svg = await exportToSvg({ elements: els as any, files: null, appState: { exportBackground: false }, exportPadding: 12 } as any);
      if (alive && prev.current) { prev.current.innerHTML = ""; svg.style.maxWidth = "100%"; svg.style.height = "auto"; prev.current.appendChild(svg); }
    }, 250);
    return () => { alive = false; clearTimeout(h); };
  }, [tree]);
  const insert = () => {
    if (!tree) return toast(t("invalid"), "error");
    const els = convertToExcalidrawElements(mindMapSkeleton(tree, { roughness: getAPI()?.getAppState().currentItemRoughness ?? 1 }), { regenerateIds: true });
    addElements(centerOnViewport(els as any[]));
    setTimeout(() => getAPI()?.scrollToContent(getAPI()!.getSceneElements().filter((e) => getAPI()!.getAppState().selectedElementIds[e.id]), { fitToViewport: true, viewportZoomFactor: 0.8, animate: true }), 50);
    onClose();
  };
  return (
    <Dialog title={t("outlineTitle")} onClose={onClose} wide="xl"
      footer={<><span className="muted small grow">{t("outlineHint")}</span><button className="btn btn-primary" disabled={!tree} onClick={insert}>{t("generate")}</button></>}>
      <div className="split">
        <textarea className="input outline-input" dir="auto" spellCheck={false} value={src} onChange={(e) => setSrc(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Tab") { e.preventDefault(); const el = e.currentTarget; const s = el.selectionStart; setSrc(src.slice(0, s) + "  " + src.slice(el.selectionEnd)); requestAnimationFrame(() => el.setSelectionRange(s + 2, s + 2)); } }}
          aria-label={t("outline")} />
        <div className="split-preview"><div ref={prev} className="svg-preview" /></div>
      </div>
    </Dialog>
  );
}

/* ================= templates ================= */
function TemplateThumb({ id, lang }: { id: TemplateId; lang: Lang }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let alive = true;
    const els = convertToExcalidrawElements(templateSkeleton(id, lang), { regenerateIds: true });
    if (!els.length) return;
    exportToSvg({ elements: els as any, files: null, appState: { exportBackground: false }, exportPadding: 16 } as any).then((svg) => {
      if (!alive || !ref.current) return;
      svg.removeAttribute("width"); svg.removeAttribute("height"); svg.classList.add("tpl-svg");
      ref.current.innerHTML = ""; ref.current.appendChild(svg);
    });
    return () => { alive = false; };
  }, [id, lang]);
  return <div ref={ref} className="tpl-thumb">{id === "blank" && <Icon name="plus" size={30} />}</div>;
}

export function TemplatesDialog({ onClose, onPick, mode }: { onClose: () => void; onPick: (id: TemplateId) => void; mode: "create" | "insert" }) {
  const t = useT();
  return (
    <Dialog title={t("templatesTitle")} onClose={onClose} wide="xl">
      <div className="tpl-grid">
        {TEMPLATE_IDS.filter((id) => mode === "create" || id !== "blank").map((id) => (
          <button key={id} className="tpl-card" onClick={() => { onPick(id); onClose(); }}>
            <TemplateThumb id={id} lang={t.lang} />
            <span className="tpl-name"><Icon name={TEMPLATE_ICONS[id] as IconName} size={16} /> {t(`tpl_${id}` as TKey)}</span>
          </button>
        ))}
      </div>
    </Dialog>
  );
}

export function insertTemplate(id: TemplateId, lang: Lang) {
  const els = convertToExcalidrawElements(templateSkeleton(id, lang), { regenerateIds: true });
  if (!els.length) return;
  addElements(centerOnViewport(els as any[]));
  setTimeout(() => {
    const api = getAPI();
    if (!api) return;
    const sel = api.getAppState().selectedElementIds;
    api.scrollToContent(api.getSceneElements().filter((e) => sel[e.id]), { fitToViewport: true, viewportZoomFactor: 0.85, animate: true });
  }, 60);
}

/* ================= settings ================= */
export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [s, set] = useSettings();
  const [usage, setUsage] = useState<{ used: number; quota: number; persisted: boolean } | null>(null);
  useEffect(() => {
    (async () => {
      const e = await navigator.storage?.estimate?.();
      const p = (await navigator.storage?.persisted?.()) ?? false;
      setUsage({ used: e?.usage ?? 0, quota: e?.quota ?? 0, persisted: p });
    })();
  }, []);
  const mb = (n: number) => (n / 1024 / 1024).toFixed(1) + " MB";
  const dark = resolvedTheme(s) === "dark";
  return (
    <Dialog title={t("settings")} onClose={onClose} wide>
      <div className="settings">
        <section>
          <label className="field-label"><I.globe size={16} /> {t("language")}</label>
          <Segmented value={s.lang} label={t("language")} onChange={(lang) => set({ lang })}
            options={[{ value: "ar", label: "العربية" }, { value: "fr", label: "Français" }, { value: "en", label: "English" }]} />
        </section>
        <section>
          <label className="field-label">{t("theme")}</label>
          <Segmented value={s.theme} label={t("theme")} onChange={(theme) => set({ theme })}
            options={[{ value: "light", label: t("light"), icon: <span className="seg-ic"><I.sun size={16} />{t("light")}</span> }, { value: "dark", label: t("dark"), icon: <span className="seg-ic"><I.moon size={16} />{t("dark")}</span> }, { value: "system", label: t("system"), icon: <span className="seg-ic"><I.monitor size={16} />{t("system")}</span> }]} />
        </section>
        <section>
          <label className="field-label">{t("canvasBg")}</label>
          <div className="bg-swatches">
            {BOARD_BGS.map((b) => (
              <button key={b.key} className={`bg-swatch ${s.canvasBgLight === b.key ? "on" : ""}`} style={{ background: dark ? b.dark : b.light }} title={t(`bg_${b.key}` as any)} aria-label={t(`bg_${b.key}` as any)}
                onClick={() => set({ canvasBgLight: b.key })} />
            ))}
          </div>
        </section>
        <section>
          <label className="field-label">{t("gridSize")}</label>
          <Segmented value={s.gridSize} label={t("gridSize")} onChange={(gridSize) => set({ gridSize })} options={[{ value: 10, label: "10" }, { value: 20, label: "20" }, { value: 40, label: "40" }]} />
          <Switch checked={s.gridDefault} onChange={(gridDefault) => set({ gridDefault })} label={t("gridStyle")} />
          <Switch checked={s.snapToGrid} onChange={(snapToGrid) => set({ snapToGrid })} label={t("snapGrid")} />
          <Switch checked={s.smartGuides} onChange={(smartGuides) => set({ smartGuides })} label={t("smartGuides")} />
          <Switch checked={s.shapeRecognition} onChange={(shapeRecognition) => set({ shapeRecognition })} label={t("shapeRecognition")} />
        </section>
        <section>
          <Switch checked={s.autosave} onChange={(autosave) => set({ autosave })} label={t("autosave")} />
          {s.autosave && <>
            <label className="field-label">{t("autosaveDelay")}</label>
            <Segmented value={s.autosaveDelay} label={t("autosaveDelay")} onChange={(autosaveDelay) => set({ autosaveDelay })}
              options={[{ value: 300, label: `0.3 ${t("seconds")}` }, { value: 700, label: `0.7 ${t("seconds")}` }, { value: 2000, label: `2 ${t("seconds")}` }, { value: 5000, label: `5 ${t("seconds")}` }]} />
          </>}
          <Switch checked={s.restoreLast} onChange={(restoreLast) => set({ restoreLast })} label={t("restoreLast")} />
        </section>
        {usage && (
          <section>
            <label className="field-label">{t("storage")}</label>
            <p className="muted small">{mb(usage.used)} {t("storageUsed")} / {mb(usage.quota)} — {usage.persisted ? t("persistOn") : t("persistOff")}</p>
          </section>
        )}
        <section>
          <label className="field-label">{t("about")}</label>
          <p className="muted small">{t("aboutText")} · v1.0.0</p>
        </section>
      </div>
    </Dialog>
  );
}

/* ================= shortcuts ================= */
export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl";
  const rows: [string, string[]][] = [
    [t("shortcut_tools"), []],
    [t("t_select"), ["V", "1"]], [t("t_hand"), ["H"]], [t("t_pen"), ["P", "7"]], [t("t_highlighter"), ["U"]], [t("t_eraser"), ["E", "0"]],
    [t("t_rect"), ["R", "2"]], [t("t_diamond"), ["D", "3"]], [t("t_ellipse"), ["O", "4"]], [t("t_triangle"), ["Y"]],
    [t("t_arrow"), ["A", "5"]], [t("t_connector"), ["C"]], [t("t_line"), ["L", "6"]], [t("t_curve"), ["J"]],
    [t("t_text"), ["T", "8"]], [t("t_sticky"), ["N"]], [t("t_image"), ["9"]], [t("t_frame"), ["F"]], [t("t_laser"), ["K"]], [t("t_lock"), ["Q"]],
    [t("shortcut_edit"), []],
    [t("undo"), [`${mod}+Z`]], [t("redo"), [`${mod}+Shift+Z`, `${mod}+Y`]], [t("sc_dup"), [`${mod}+D`]], [t("sc_delete"), ["Delete"]],
    [t("copy"), [`${mod}+C`]], [t("paste"), [`${mod}+V`]], [t("selectAll"), [`${mod}+A`]],
    [t("sc_group"), [`${mod}+G`, `${mod}+Shift+G`]], [t("sc_lock"), [`${mod}+Shift+L`]],
    [t("sc_layer"), [`${mod}+[`, `${mod}+]`]], [t("align"), [`${mod}+Shift+←↑→↓`]], [t("distributeH"), ["Alt+H"]], [t("distributeV"), ["Alt+V"]],
    [t("flipH"), ["Shift+H"]], [t("flipV"), ["Shift+V"]], [t("sc_editText"), [t("dblclick")]], [t("sc_finish"), ["Esc"]],
    [t("sc_branch"), ["Tab"]], [t("sc_sibling"), ["Shift+Tab"]],
    [t("shortcut_view"), []],
    [t("sc_pan"), [t("spaceDrag")]], [t("sc_zoom"), [t("wheel"), `${mod}+ +/-`]], [t("zoomFit"), ["Shift+1"]], [t("zoomReset"), [`${mod}+0`]],
    [t("snapGrid"), [`${mod}+'`]], [t("export"), [`${mod}+Shift+E`]], [t("sc_help"), ["?"]],
  ];
  return (
    <Dialog title={t("shortcuts")} onClose={onClose} wide="xl">
      <div className="shortcuts">
        {rows.map(([label, keys], i) =>
          keys.length === 0 ? <h3 key={i}>{label}</h3> : (
            <div key={i} className="sc-row"><span>{label}</span><span className="sc-keys">{keys.map((k) => <kbd key={k} dir="ltr">{k}</kbd>)}</span></div>
          )
        )}
      </div>
    </Dialog>
  );
}
