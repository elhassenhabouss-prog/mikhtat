/** Local "smart" features — pure geometry, no AI services. */
import { convertToExcalidrawElements, newElementWith, getCommonBounds } from "@excalidraw/excalidraw";
import { routeArrows } from "./route";
import { getAPI, addElements, replaceElements, refreshBindings, startTextEditing, centerOnViewport, CaptureUpdateAction } from "./bridge";

export const BRANCH_COLORS = [
  { stroke: "#0B6E5F", bg: "#D9F0EA" },
  { stroke: "#9A6B1F", bg: "#F6E7C8" },
  { stroke: "#3559A8", bg: "#DCE5F7" },
  { stroke: "#A23B5C", bg: "#F6DCE4" },
  { stroke: "#5B4BA0", bg: "#E5E0F6" },
  { stroke: "#3F7A2E", bg: "#E0EFD6" },
];

const isRTL = () => document.documentElement.dir === "rtl";

/* ================= tree layout ================= */
type Box = { id: string; w: number; h: number; children: Box[]; x?: number; y?: number };

/** Classic tidy layout: depth along the main axis, subtree extents stacked on the cross axis. */
export function layoutTree(root: Box, opts: { dir: "h" | "v"; gapMain: number; gapCross: number; sign: 1 | -1 }) {
  const ext = new Map<Box, number>();
  const cross = (b: Box) => (opts.dir === "h" ? b.h : b.w);
  const main = (b: Box) => (opts.dir === "h" ? b.w : b.h);
  const measure = (b: Box): number => {
    const own = cross(b);
    if (!b.children.length) { ext.set(b, own); return own; }
    const sum = b.children.reduce((s, c) => s + measure(c), 0) + opts.gapCross * (b.children.length - 1);
    const e = Math.max(own, sum);
    ext.set(b, e);
    return e;
  };
  measure(root);
  // depth column widths so siblings at the same depth line up
  const depthMain: number[] = [];
  const walkDepth = (b: Box, d: number) => { depthMain[d] = Math.max(depthMain[d] ?? 0, main(b)); b.children.forEach((c) => walkDepth(c, d + 1)); };
  walkDepth(root, 0);
  const depthOffset: number[] = [0];
  for (let d = 1; d < depthMain.length; d++) depthOffset[d] = depthOffset[d - 1] + depthMain[d - 1] + opts.gapMain;

  const place = (b: Box, d: number, crossStart: number) => {
    const e = ext.get(b)!;
    const c = crossStart + e / 2 - cross(b) / 2;
    let m = depthOffset[d];
    if (opts.sign < 0) m = -m - main(b);
    if (opts.dir === "h") { b.x = m; b.y = c; } else { b.x = c; b.y = m; }
    const childSum = b.children.reduce((s, ch) => s + ext.get(ch)!, 0) + opts.gapCross * Math.max(0, b.children.length - 1);
    let cur = crossStart + (e - childSum) / 2;
    for (const ch of b.children) { place(ch, d + 1, cur); cur += ext.get(ch)! + opts.gapCross; }
  };
  place(root, 0, 0);
  return root;
}

/** Build a forest from arrows that bind two shapes. */
function buildGraph(elements: readonly any[], scopeIds?: Set<string>) {
  const shapes = new Map<string, any>();
  for (const e of elements) {
    if (e.isDeleted || e.type === "arrow" || e.type === "line" || e.type === "freedraw" || e.containerId || e.type === "frame") continue;
    if (scopeIds && !scopeIds.has(e.id)) continue;
    shapes.set(e.id, e);
  }
  const children = new Map<string, string[]>();
  const hasParent = new Set<string>();
  for (const a of elements) {
    if (a.isDeleted || a.type !== "arrow") continue;
    const s = a.startBinding?.elementId, t = a.endBinding?.elementId;
    if (!s || !t || !shapes.has(s) || !shapes.has(t) || hasParent.has(t) || s === t) continue;
    children.set(s, [...(children.get(s) ?? []), t]);
    hasParent.add(t);
  }
  const roots = [...shapes.keys()].filter((id) => !hasParent.has(id) && children.has(id));
  return { shapes, children, roots };
}

/** Arrange arrow-linked shapes as trees. Returns false when nothing to arrange. */
export function autoLayout(dir: "h" | "v" = "h") {
  const api = getAPI();
  if (!api) return false;
  const elements = api.getSceneElements() as any[];
  const sel = api.getAppState().selectedElementIds;
  const scope = Object.keys(sel).length > 1 ? new Set(Object.keys(sel)) : undefined;
  const { shapes, children, roots } = buildGraph(elements, scope);
  if (!roots.length) return false;
  const seen = new Set<string>();
  const toBox = (id: string): Box => {
    seen.add(id);
    const e = shapes.get(id);
    const kids = (children.get(id) ?? []).filter((c) => !seen.has(c)).map(toBox);
    if (dir === "v" && isRTL()) kids.reverse();
    return { id, w: e.width, h: e.height, children: kids };
  };
  const moves = new Map<string, { dx: number; dy: number }>();
  let offsetCross = 0;
  for (const r of roots) {
    if (seen.has(r)) continue;
    const root = toBox(r);
    const sign: 1 | -1 = dir === "h" && isRTL() ? -1 : 1;
    layoutTree(root, { dir, gapMain: dir === "h" ? 90 : 70, gapCross: dir === "h" ? 26 : 40, sign });
    const rootEl = shapes.get(r);
    // keep the root where it is
    const ox = rootEl.x - root.x!, oy = rootEl.y - root.y! + (dir === "h" ? offsetCross : 0);
    const walk = (b: Box) => { const e = shapes.get(b.id); moves.set(b.id, { dx: b.x! + ox - e.x, dy: b.y! + oy - e.y }); b.children.forEach(walk); };
    walk(root);
    let maxCross = 0;
    const span = (b: Box) => { maxCross = Math.max(maxCross, dir === "h" ? b.y! + b.h : b.x! + b.w); b.children.forEach(span); };
    span(root);
    offsetCross += 0; // separate trees are kept around their own roots
  }
  const map = new Map<string, any>();
  for (const e of elements) {
    const m = moves.get(e.id) ?? (e.containerId ? moves.get(e.containerId) : undefined);
    if (m && (m.dx || m.dy)) map.set(e.id, newElementWith(e, { x: e.x + m.dx, y: e.y + m.dy }));
  }
  replaceElements(map);
  refreshBindings([...moves.keys()], () => api.updateScene({ appState: { selectedElementIds: {} }, captureUpdate: CaptureUpdateAction.NEVER }));
  return true;
}

/* ================= mind-map branches ================= */
function makeNode(x: number, y: number, text: string, color: { stroke: string; bg: string }, base: any, shape: "rectangle" | "ellipse" = "rectangle") {
  const w = Math.max(120, Math.min(320, text.length * 10 + 48));
  return convertToExcalidrawElements([
    {
      type: shape, x, y, width: w, height: 56,
      strokeColor: color.stroke, backgroundColor: color.bg, fillStyle: "solid",
      strokeWidth: 2, roughness: base?.roughness ?? 1, roundness: { type: 3 },
      label: { text, fontSize: 18, strokeColor: "#1F2421" },
    } as any,
  ]);
}

function bindArrow(from: any, to: any, color: string, base: any) {
  const fx = from.x + from.width / 2, fy = from.y + from.height / 2;
  const tx = to.x + to.width / 2, ty = to.y + to.height / 2;
  const [arrow] = convertToExcalidrawElements([
    { type: "arrow", x: fx, y: fy, points: [[0, 0], [tx - fx, ty - fy]], strokeColor: color, strokeWidth: 2, roughness: base?.roughness ?? 1, endArrowhead: "arrow", roundness: { type: 2 } } as any,
  ]) as any[];
  arrow.startBinding = { elementId: from.id, focus: 0, gap: 6 };
  arrow.endBinding = { elementId: to.id, focus: 0, gap: 6 };
  return arrow;
}

function branchColorFor(parent: any, elements: readonly any[]) {
  // root (no incoming arrow) => pick next palette color; otherwise inherit parent's color
  const incoming = elements.some((a) => !a.isDeleted && a.type === "arrow" && a.endBinding?.elementId === parent.id);
  if (incoming) return { stroke: parent.strokeColor, bg: parent.backgroundColor === "transparent" ? "#FFFFFF" : parent.backgroundColor };
  const kids = elements.filter((a) => !a.isDeleted && a.type === "arrow" && a.startBinding?.elementId === parent.id).length;
  return BRANCH_COLORS[(kids + 1) % BRANCH_COLORS.length];
}

/** Tab: add a child to the selected shape. Shift+Tab: add a sibling. */
export function addBranch(kind: "child" | "sibling", label: string) {
  const api = getAPI();
  if (!api) return false;
  const elements = api.getSceneElements() as any[];
  const ids = Object.keys(api.getAppState().selectedElementIds);
  let target = elements.find((e) => ids.includes(e.id) && !e.containerId && e.type !== "arrow" && e.type !== "line");
  if (!target) return false;
  let parent = target;
  if (kind === "sibling") {
    const inc = elements.find((a) => !a.isDeleted && a.type === "arrow" && a.endBinding?.elementId === target.id);
    const p = inc && elements.find((e) => e.id === inc.startBinding?.elementId);
    if (!p) return addBranch("child", label);
    parent = p;
  }
  const siblings = elements
    .filter((a) => !a.isDeleted && a.type === "arrow" && a.startBinding?.elementId === parent.id)
    .map((a) => elements.find((e) => e.id === a.endBinding?.elementId))
    .filter(Boolean) as any[];
  // grow direction: follow existing children, else the reading direction's end
  let side = isRTL() ? -1 : 1;
  if (siblings.length) side = siblings[0].x + siblings[0].width / 2 >= parent.x + parent.width / 2 ? 1 : -1;
  const color = branchColorFor(parent, elements);
  const lowest = siblings.reduce((m, s) => Math.max(m, s.y + s.height), -Infinity);
  const y = siblings.length ? lowest + 24 : parent.y + parent.height / 2 - 28;
  const nodeEls = makeNode(0, y, label, color, parent) as any[];
  const node = nodeEls.find((e) => !e.containerId);
  node.x = side > 0 ? parent.x + parent.width + 110 : parent.x - 110 - node.width;
  const text = nodeEls.find((e) => e.containerId);
  if (text) { text.x = node.x + (node.width - text.width) / 2; text.y = node.y + (node.height - text.height) / 2; }
  const arrow = bindArrow(parent, node, color.stroke, parent);
  node.boundElements = [...(node.boundElements ?? []), { id: arrow.id, type: "arrow" }];
  const map = new Map([[parent.id, newElementWith(parent, { boundElements: [...(parent.boundElements ?? []), { id: arrow.id, type: "arrow" }] } as any)]]);
  replaceElements(map, [...nodeEls, arrow], { selectedElementIds: { [node.id]: true }, selectedGroupIds: {} });
  refreshBindings([node.id], () => {
    api.updateScene({ appState: { selectedElementIds: { [node.id]: true } }, captureUpdate: CaptureUpdateAction.NEVER });
    const live = api.getSceneElements().find((e) => e.id === node.id);
    if (live) setTimeout(() => startTextEditing(live), 30);
  });
  return true;
}

/* ================= outline → mind map ================= */
export type OutlineNode = { text: string; children: OutlineNode[] };

export function parseOutline(src: string): OutlineNode | null {
  const lines = src.replace(/\t/g, "  ").split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return null;
  const items = lines.map((l) => {
    const m = l.match(/^(\s*)((?:[-*•+]|\d+[.)])\s*)?(.*)$/)!;
    const dashes = (l.trim().match(/^-+/)?.[0].length ?? 1) - 1;
    return { depth: Math.floor(m[1].length / 2) + (m[1].length === 0 ? dashes : 0), text: m[3].replace(/^-+\s*/, "").trim() };
  });
  const root: OutlineNode = { text: items[0].text, children: [] };
  const stack: { depth: number; node: OutlineNode }[] = [{ depth: items[0].depth, node: root }];
  for (const it of items.slice(1)) {
    const node = { text: it.text, children: [] };
    while (stack.length > 1 && stack[stack.length - 1].depth >= it.depth) stack.pop();
    if (it.depth <= stack[0].depth) { root.children.push(node); stack.length = 1; stack.push({ depth: stack[0].depth + 1, node }); continue; }
    stack[stack.length - 1].node.children.push(node);
    stack.push({ depth: it.depth, node });
  }
  return root;
}

/** Skeleton elements for a mind map; root in the middle, branches split on both sides. */
export function mindMapSkeleton(tree: OutlineNode, opts: { roughness?: number } = {}) {
  const measure = (t: string, depth: number) => ({ w: Math.max(depth === 0 ? 180 : 110, Math.min(300, [...t].length * (depth === 0 ? 13 : 10) + 50)), h: depth === 0 ? 76 : 52 });
  type B = Box & { node: OutlineNode; depth: number; color: number };
  let n = 0;
  const mk = (node: OutlineNode, depth: number, color: number): B => {
    const { w, h } = measure(node.text, depth);
    return { id: `n${n++}`, w, h, node, depth, color, children: node.children.map((c, i) => mk(c, depth + 1, depth === 0 ? i % BRANCH_COLORS.length : color)) as any };
  };
  const root = mk(tree, 0, 0);
  const half = Math.ceil(root.children.length / 2);
  const start = root.children.slice(0, half), end = root.children.slice(half);
  const skel: any[] = [];
  const emit = (b: B, ox: number, oy: number) => {
    const c = BRANCH_COLORS[b.color];
    skel.push({
      id: b.id, type: b.depth === 0 ? "ellipse" : "rectangle", x: b.x! + ox, y: b.y! + oy, width: b.w, height: b.h,
      strokeColor: b.depth === 0 ? "#1F2421" : c.stroke, backgroundColor: b.depth === 0 ? "#F4EAD7" : b.depth === 1 ? c.bg : "#FFFFFF",
      fillStyle: "solid", strokeWidth: 2, roughness: opts.roughness ?? 1, roundness: { type: 3 },
      label: { text: b.node.text, fontSize: b.depth === 0 ? 24 : b.depth === 1 ? 19 : 16, strokeColor: "#1F2421" },
    });
    for (const ch of b.children as B[]) {
      emit(ch, ox, oy);
      skel.push({ type: "arrow", x: 0, y: 0, strokeColor: BRANCH_COLORS[ch.color].stroke, strokeWidth: 2, roughness: opts.roughness ?? 1, roundness: { type: 2 }, endArrowhead: null, start: { id: b.id }, end: { id: ch.id } });
    }
  };
  const sides: [B[], 1 | -1][] = [[start as B[], isRTL() ? -1 : 1], [end as B[], isRTL() ? 1 : -1]];
  const rootSkelIdx = skel.length;
  skel.push(null);
  for (const [kids, sign] of sides) {
    if (!kids.length) continue;
    const fake: B = { ...root, children: kids };
    layoutTree(fake, { dir: "h", gapMain: 100, gapCross: 22, sign });
    // anchor at fake root (0,0 at root's top-left in this side's coordinates)
    const ox = -fake.x!, oy = -fake.y!;
    for (const ch of kids as B[]) {
      emit(ch, ox, oy);
      skel.push({ type: "arrow", x: 0, y: 0, strokeColor: BRANCH_COLORS[ch.color].stroke, strokeWidth: 2.5, roughness: opts.roughness ?? 1, roundness: { type: 2 }, endArrowhead: null, start: { id: root.id }, end: { id: ch.id } });
    }
  }
  root.x = 0; root.y = 0;
  skel[rootSkelIdx] = {
    id: root.id, type: "ellipse", x: 0, y: 0, width: root.w, height: root.h, strokeColor: "#1F2421", backgroundColor: "#F4EAD7",
    fillStyle: "solid", strokeWidth: 2.5, roughness: opts.roughness ?? 1, label: { text: tree.text, fontSize: 24, strokeColor: "#1F2421" },
  };
  return routeArrows(skel);
}

export function insertMindMapFromOutline(src: string) {
  const tree = parseOutline(src);
  if (!tree) return false;
  const els = convertToExcalidrawElements(mindMapSkeleton(tree, { roughness: getAPI()?.getAppState().currentItemRoughness ?? 1 }), { regenerateIds: true });
  addElements(centerOnViewport(els as any[]));
  getAPI()?.scrollToContent(undefined, { fitToViewport: true, viewportZoomFactor: 0.85, animate: true });
  return true;
}

/* ================= highlight selected ================= */
export function highlightSelection(color = "#FFE58A") {
  const api = getAPI();
  if (!api) return false;
  const els = api.getSceneElements() as any[];
  const ids = api.getAppState().selectedElementIds;
  const sel = els.filter((e) => ids[e.id]);
  if (!sel.length) return false;
  const map = new Map<string, any>();
  const extra: any[] = [];
  for (const e of sel) {
    if (e.type === "text" && !e.containerId) {
      const [hl] = convertToExcalidrawElements([{ type: "rectangle", x: e.x - 6, y: e.y - 4, width: e.width + 12, height: e.height + 8, backgroundColor: color, fillStyle: "solid", strokeColor: "transparent", roughness: 0, opacity: 70, roundness: { type: 3 } } as any]) as any[];
      const g = `hl-${hl.id}`;
      hl.groupIds = [g];
      extra.push(hl);
      map.set(e.id, newElementWith(e, { groupIds: [...e.groupIds, g] } as any));
    } else if (["rectangle", "ellipse", "diamond", "line"].includes(e.type)) {
      map.set(e.id, newElementWith(e, { backgroundColor: color, fillStyle: "solid" } as any));
    }
  }
  // put highlight rectangles behind everything else
  const all = api.getSceneElementsIncludingDeleted().map((e) => map.get(e.id) ?? e);
  api.updateScene({ elements: [...extra, ...all], captureUpdate: CaptureUpdateAction.IMMEDIATELY });
  return true;
}

/* ================= freehand → shape recognition ================= */
type Pt = [number, number];
const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function rdp(pts: Pt[], eps: number): Pt[] {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  let idx = 0, max = 0;
  const L = dist(a, b) || 1e-9;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    const d = Math.abs((b[1] - a[1]) * p[0] - (b[0] - a[0]) * p[1] + b[0] * a[1] - b[1] * a[0]) / L;
    if (d > max) { max = d; idx = i; }
  }
  if (max > eps) return [...rdp(pts.slice(0, idx + 1), eps).slice(0, -1), ...rdp(pts.slice(idx), eps)];
  return [a, b];
}

/** Closed polyline simplification: split at the farthest point from the start, simplify both halves. */
function simplifyClosed(pts: Pt[], eps: number) {
  let far = 0, fd = 0;
  pts.forEach((p, i) => { const d = dist(p, pts[0]); if (d > fd) { fd = d; far = i; } });
  const a = rdp(pts.slice(0, far + 1), eps), b = rdp([...pts.slice(far), pts[0]], eps);
  let poly = [...a.slice(0, -1), ...b.slice(0, -1)];
  // merge vertices that are too close
  poly = poly.filter((p, i) => dist(p, poly[(i + 1) % poly.length]) > eps * 1.2);
  // drop nearly straight vertices
  return poly.filter((p, i) => {
    const prev = poly[(i - 1 + poly.length) % poly.length], next = poly[(i + 1) % poly.length];
    const v1 = [p[0] - prev[0], p[1] - prev[1]], v2 = [next[0] - p[0], next[1] - p[1]];
    const cos = (v1[0] * v2[0] + v1[1] * v2[1]) / ((Math.hypot(v1[0], v1[1]) * Math.hypot(v2[0], v2[1])) || 1);
    return cos < 0.92;
  });
}

export type Recognized = { kind: "rectangle" | "ellipse" | "diamond" | "triangle" | "line"; x: number; y: number; w: number; h: number; pts?: Pt[] };

export function recognize(el: any): Recognized | null {
  const raw: Pt[] = (el.points as Pt[]).map((p) => [el.x + p[0], el.y + p[1]]);
  if (raw.length < 8) return null;
  const xs = raw.map((p) => p[0]), ys = raw.map((p) => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y;
  const size = Math.max(w, h);
  if (size < 24) return null;
  let len = 0;
  for (let i = 1; i < raw.length; i++) len += dist(raw[i - 1], raw[i]);
  const gap = dist(raw[0], raw[raw.length - 1]);
  if (gap / size > 0.28) {
    // open stroke: only a straight line is recognized
    if (gap / len > 0.94) return { kind: "line", x, y, w, h, pts: [raw[0], raw[raw.length - 1]] };
    return null;
  }
  const poly = simplifyClosed(raw, size * 0.09);
  const cx = x + w / 2, cy = y + h / 2;
  if (poly.length === 3) return { kind: "triangle", x, y, w, h, pts: poly };
  // ellipse error
  const rx = w / 2 || 1, ry = h / 2 || 1;
  const eErr = raw.reduce((s, p) => s + Math.abs(Math.hypot((p[0] - cx) / rx, (p[1] - cy) / ry) - 1), 0) / raw.length;
  // rectangle error: distance to nearest bbox edge
  const rErr = raw.reduce((s, p) => s + Math.min(Math.abs(p[0] - x), Math.abs(p[0] - x - w), Math.abs(p[1] - y), Math.abs(p[1] - y - h)), 0) / raw.length / size;
  if (poly.length === 4) {
    const mids: Pt[] = [[cx, y], [x + w, cy], [cx, y + h], [x, cy]];
    const nearMid = poly.every((p) => mids.some((m) => dist(p, m) < size * 0.2));
    if (nearMid) return { kind: "diamond", x, y, w, h };
    if (rErr < 0.08) return { kind: "rectangle", x, y, w, h };
  }
  if (eErr < 0.16 && eErr * 0.6 < rErr * 2.2) return { kind: "ellipse", x, y, w, h };
  if (rErr < 0.05) return { kind: "rectangle", x, y, w, h };
  return null;
}

export function applyRecognition(el: any): boolean {
  const r = recognize(el);
  if (!r) return false;
  const style = {
    strokeColor: el.strokeColor, backgroundColor: el.backgroundColor, fillStyle: el.fillStyle,
    strokeWidth: el.strokeWidth, strokeStyle: el.strokeStyle, roughness: el.roughness, opacity: el.opacity, frameId: el.frameId,
  };
  let skel: any;
  if (r.kind === "line") {
    const [a, b] = r.pts!;
    skel = { type: "line", x: a[0], y: a[1], points: [[0, 0], [b[0] - a[0], b[1] - a[1]]], ...style };
  } else if (r.kind === "triangle") {
    const p = r.pts!;
    skel = { type: "line", x: p[0][0], y: p[0][1], points: [...p, p[0]].map((q) => [q[0] - p[0][0], q[1] - p[0][1]]), ...style };
  } else {
    skel = { type: r.kind, x: r.x, y: r.y, width: r.w, height: r.h, ...style, roundness: r.kind === "rectangle" ? { type: 3 } : r.kind === "diamond" ? { type: 2 } : null };
  }
  const [shape] = convertToExcalidrawElements([skel]) as any[];
  if (el.frameId) shape.frameId = el.frameId;
  const map = new Map([[el.id, newElementWith(el, { isDeleted: true } as any)]]);
  replaceElements(map, [shape], { selectedElementIds: {} });
  return true;
}

/* ================= triangle & sticky creation ================= */
export function triangleSkeleton(x: number, y: number, w: number, h: number, st: any) {
  return {
    type: "line", x: x + w / 2, y,
    points: [[0, 0], [w / 2, h], [-w / 2, h], [0, 0]],
    strokeColor: st.currentItemStrokeColor, backgroundColor: st.currentItemBackgroundColor, fillStyle: st.currentItemFillStyle,
    strokeWidth: st.currentItemStrokeWidth, strokeStyle: st.currentItemStrokeStyle, roughness: st.currentItemRoughness, opacity: st.currentItemOpacity,
  };
}

export const STICKY_COLORS = ["#FFE9A8", "#FBD3C4", "#CFEBDD", "#D6E4F7", "#E9DDF6", "#F4EAD7"];

export function stickySkeleton(x: number, y: number, st: any, color = STICKY_COLORS[0]) {
  return {
    type: "rectangle", x, y, width: 200, height: 160,
    strokeColor: "#8A6D2B", backgroundColor: color, fillStyle: "solid", strokeWidth: 1, roughness: 0, opacity: 100,
    roundness: { type: 3 },
    customData: { mikhtat: "sticky" },
  };
}

export function boundsOf(els: readonly any[]) {
  return getCommonBounds(els as any);
}
