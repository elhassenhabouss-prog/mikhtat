import { exportToBlob, exportToSvg, serializeAsJSON, loadFromBlob, exportToCanvas } from "@excalidraw/excalidraw";
import { downloadBlob, safeName } from "../ui/kit";

export type ExportFormat = "png" | "svg" | "pdf" | "json";
export type ExportOpts = { format: ExportFormat; onlySelected: boolean; background: boolean; dark: boolean; scale: number; bg: string };

/** elements to export: everything, or the selection plus bound texts / frame children */
export function pickElements(all: readonly any[], appState: any, onlySelected: boolean) {
  const live = all.filter((e) => !e.isDeleted);
  if (!onlySelected) return live;
  const ids = new Set(Object.keys(appState.selectedElementIds).filter((k) => appState.selectedElementIds[k]));
  for (const e of live) if (ids.has(e.id) && e.type === "frame") live.forEach((c) => c.frameId === e.id && ids.add(c.id));
  for (const e of live) if (e.containerId && ids.has(e.containerId)) ids.add(e.id);
  for (const e of live) if (e.boundElements) for (const b of e.boundElements) if (b.type === "text" && ids.has(e.id)) ids.add(b.id);
  return live.filter((e) => ids.has(e.id));
}

function exportState(appState: any, o: ExportOpts) {
  return {
    ...appState,
    exportBackground: o.background,
    viewBackgroundColor: o.bg,
    exportWithDarkMode: o.dark,
    exportScale: o.scale,
    exportEmbedScene: false,
  };
}

export async function renderPng(elements: any[], appState: any, files: any, o: ExportOpts) {
  return exportToBlob({ elements, appState: exportState(appState, o), files, mimeType: "image/png", exportPadding: 32, quality: 1, getDimensions: (w: number, h: number) => ({ width: w * o.scale, height: h * o.scale, scale: o.scale }) } as any);
}

export async function renderSvg(elements: any[], appState: any, files: any, o: ExportOpts) {
  const svg = await exportToSvg({ elements, appState: exportState(appState, o), files, exportPadding: 32 } as any);
  svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  // make Arabic text render with our Arabic face when the viewer lacks it
  const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
  style.textContent = `text{unicode-bidi:plaintext}`;
  svg.prepend(style);
  return svg;
}

export async function doExport(name: string, elements: any[], appState: any, files: any, o: ExportOpts) {
  const base = safeName(name);
  if (o.format === "png") {
    downloadBlob(await renderPng(elements, appState, files, o), `${base}.png`);
  } else if (o.format === "svg") {
    const svg = await renderSvg(elements, appState, files, o);
    downloadBlob(new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" }), `${base}.svg`);
  } else if (o.format === "pdf") {
    const blob = await renderPng(elements, appState, files, { ...o, scale: Math.max(o.scale, 2) });
    const url = URL.createObjectURL(blob);
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const { jsPDF } = await import("jspdf");
    // page in points; keep the image's aspect ratio, fit inside an A4-ish long edge of 842pt but never upscale tiny drawings
    const ratio = img.width / img.height;
    const landscape = ratio >= 1;
    const pdf = new jsPDF({ orientation: landscape ? "landscape" : "portrait", unit: "pt", format: "a4", compress: true });
    const pw = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight();
    const m = 28;
    let w = pw - m * 2, h = w / ratio;
    if (h > ph - m * 2) { h = ph - m * 2; w = h * ratio; }
    pdf.setProperties({ title: name, creator: "Mikhtat" });
    pdf.addImage(img, "PNG", (pw - w) / 2, (ph - h) / 2, w, h, undefined, "FAST");
    URL.revokeObjectURL(url);
    downloadBlob(pdf.output("blob"), `${base}.pdf`);
  } else {
    const json = serializeAsJSON(elements, { ...appState, name }, files, "local");
    downloadBlob(new Blob([json], { type: "application/json" }), `${base}.mikhtat.json`);
  }
}

export async function copyPng(elements: any[], appState: any, files: any, o: ExportOpts) {
  const blob = await renderPng(elements, appState, files, o);
  await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
}

export async function importScene(file: Blob) {
  return loadFromBlob(file, null, null);
}

/**
 * Give imported elements fresh ids (so a board can import a copy of itself)
 * while keeping every internal reference — bindings, bound text, frames, groups — consistent.
 */
export function remapIds(elements: any[]) {
  const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const ids = new Map<string, string>(), groups = new Map<string, string>();
  for (const e of elements) ids.set(e.id, rid());
  const id = (x: string | null | undefined) => (x && ids.get(x)) || x;
  const g = (x: string) => { if (!groups.has(x)) groups.set(x, rid()); return groups.get(x)!; };
  const bind = (b: any) => (b ? { ...b, elementId: id(b.elementId) } : b);
  return elements.map((e) => ({
    ...e,
    id: ids.get(e.id),
    containerId: id(e.containerId),
    frameId: id(e.frameId),
    groupIds: (e.groupIds ?? []).map(g),
    boundElements: e.boundElements ? e.boundElements.filter((b: any) => ids.has(b.id)).map((b: any) => ({ ...b, id: ids.get(b.id) })) : e.boundElements,
    startBinding: bind(e.startBinding),
    endBinding: bind(e.endBinding),
  }));
}

/** small thumbnail for the projects page */
export async function makeThumbnail(elements: any[], appState: any, files: any, dark: boolean, bg: string) {
  const live = elements.filter((e) => !e.isDeleted);
  if (!live.length) return null;
  const canvas = await exportToCanvas({
    elements: live, files,
    appState: { ...appState, exportBackground: true, viewBackgroundColor: bg, exportWithDarkMode: dark },
    maxWidthOrHeight: 480, exportPadding: 24,
  } as any);
  return canvas.toDataURL("image/webp", 0.82);
}
