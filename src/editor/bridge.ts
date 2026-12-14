/**
 * Bridge between MIKHTAT's own UI and the Excalidraw engine.
 * The engine's stock chrome is hidden; every button here drives the engine through
 * its public imperative API, plus its own (already-tested) actions via a registered bridge action.
 */
import { CaptureUpdateAction, convertToExcalidrawElements, newElementWith, getCommonBounds } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";

export type API = ExcalidrawImperativeAPI;
let api: API | null = null;
let app: any = null;

const BRIDGE_KEY = "F24";

export function attachEngine(a: API) {
  api = a;
  app = null;
  a.registerAction({
    name: "mikhtatBridge" as any,
    label: "mikhtat",
    trackEvent: false,
    perform: (_els: any, _st: any, _v: any, appInstance: any) => {
      app = appInstance;
      return false as any;
    },
    keyTest: (e: KeyboardEvent) => e.key === BRIDGE_KEY && e.altKey && e.shiftKey,
  } as any);
  grabApp();
}

function grabApp() {
  if (app) return app;
  const ev = new KeyboardEvent("keydown", { key: BRIDGE_KEY, code: BRIDGE_KEY, altKey: true, shiftKey: true, bubbles: true, cancelable: true });
  document.dispatchEvent(ev);
  return app;
}

export function getAPI() {
  return api;
}
export function getApp() {
  return app ?? grabApp();
}

/** Run one of the engine's built-in actions (align, group, lock, layers, undo…) */
export function exec(name: string, value?: any) {
  const a = getApp();
  const action = a?.actionManager?.actions?.[name];
  if (!action) {
    console.warn("[mikhtat] engine action unavailable:", name);
    return false;
  }
  a.actionManager.executeAction(action, "ui", value);
  return true;
}

export function canUndo() {
  const h = getApp()?.history;
  return h ? !h.isUndoStackEmpty : false;
}
export function canRedo() {
  const h = getApp()?.history;
  return h ? !h.isRedoStackEmpty : false;
}

export function startTextEditing(container: any) {
  const a = getApp();
  if (!a?.startTextEditing) return;
  a.startTextEditing({ sceneX: container.x + container.width / 2, sceneY: container.y + container.height / 2, container, insertAtParentCenter: true });
}

export function selectedElements() {
  if (!api) return [];
  const ids = api.getAppState().selectedElementIds;
  return api.getSceneElements().filter((e) => ids[e.id]);
}

export function addElements(newEls: any[], select = true, files?: any) {
  if (!api) return;
  if (files) api.addFiles(Object.values(files));
  const sel: Record<string, true> = {};
  if (select) for (const e of newEls) if (!e.containerId) sel[e.id] = true;
  api.updateScene({
    elements: [...api.getSceneElementsIncludingDeleted(), ...newEls],
    appState: select ? { selectedElementIds: sel, selectedGroupIds: {} } : undefined,
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  if (select) revealElements(newEls);
}

/** Scroll (and zoom out if needed) so `els` are visible; does nothing when they already are. */
export function revealElements(els: any[]) {
  if (!api || !els.length) return;
  const [x1, y1, x2, y2] = getCommonBounds(els);
  const s = api.getAppState();
  const z = s.zoom.value;
  const vx1 = -s.scrollX, vy1 = -s.scrollY, vx2 = vx1 + s.width / z, vy2 = vy1 + s.height / z;
  if (x1 >= vx1 && y1 >= vy1 && x2 <= vx2 && y2 <= vy2) return;
  const fits = x2 - x1 < (vx2 - vx1) * 0.8 && y2 - y1 < (vy2 - vy1) * 0.8;
  const ids = new Set(els.map((e) => e.id));
  const live = api.getSceneElements().filter((e) => ids.has(e.id));
  setTimeout(() => api?.scrollToContent(live, fits ? { animate: true } : { fitToViewport: true, viewportZoomFactor: 0.85, animate: true }), 30);
}

export function replaceElements(map: Map<string, any>, extra: any[] = [], appState?: any) {
  if (!api) return;
  const els = api.getSceneElementsIncludingDeleted().map((e) => map.get(e.id) ?? e);
  api.updateScene({ elements: [...els, ...extra], appState, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
}

/** scene point at the visual center of the viewport */
export function viewportCenter() {
  const s = api!.getAppState();
  return { x: -s.scrollX + s.width / 2 / s.zoom.value, y: -s.scrollY + s.height / 2 / s.zoom.value };
}

/**
 * Move freshly created elements so their bbox is centered on the viewport;
 * if that would land on existing content, place them beside it instead.
 */
export function centerOnViewport(els: any[]) {
  const [x1, y1, x2, y2] = getCommonBounds(els);
  const c = viewportCenter();
  let dx = c.x - (x1 + x2) / 2, dy = c.y - (y1 + y2) / 2;
  const existing = api?.getSceneElements() ?? [];
  if (existing.length) {
    const [ex1, ey1, ex2, ey2] = getCommonBounds(existing as any);
    const nx1 = x1 + dx, nx2 = x2 + dx, ny1 = y1 + dy, ny2 = y2 + dy;
    const overlaps = nx1 < ex2 && nx2 > ex1 && ny1 < ey2 && ny2 > ey1;
    if (overlaps) {
      const rtl = document.documentElement.dir === "rtl";
      dx = rtl ? ex1 - 160 - x2 : ex2 + 160 - x1;
      dy = (ey1 + ey2) / 2 - (y1 + y2) / 2;
    }
  }
  return els.map((e) => ({ ...e, x: e.x + dx, y: e.y + dy }));
}

/**
 * Ask the engine to re-route arrows bound to `ids` after we moved them programmatically:
 * select them and nudge by one step and back — the engine's own move logic updates bindings.
 */
export function refreshBindings(ids: string[], then?: () => void) {
  if (!api || !ids.length) return Promise.resolve();
  const sel: Record<string, true> = {};
  ids.forEach((id) => (sel[id] = true));
  api.updateScene({ appState: { selectedElementIds: sel, selectedGroupIds: {} }, captureUpdate: CaptureUpdateAction.NEVER });
  const fire = (key: string) =>
    document.dispatchEvent(new KeyboardEvent("keydown", { key, code: key, bubbles: true, cancelable: true }));
  const frame = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  // wait until the engine has committed the selection before nudging
  return frame()
    .then(() => { fire("ArrowRight"); return frame(); })
    .then(() => { fire("ArrowLeft"); return frame(); })
    .then(() => then?.());
}

export { convertToExcalidrawElements, newElementWith, CaptureUpdateAction };

if (import.meta.env.DEV) (window as any).__mk = { getAPI, getApp, exec, selectedElements };
