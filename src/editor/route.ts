/** Give skeleton arrows (start/end by id) real geometry: from the edge of one shape to the edge of the other. */
type Sk = any;

function edgePoint(el: Sk, toward: { x: number; y: number }, gap = 6) {
  const cx = el.x + el.width / 2, cy = el.y + el.height / 2;
  const dx = toward.x - cx, dy = toward.y - cy;
  const a = el.width / 2, b = el.height / 2;
  if (!dx && !dy) return { x: cx, y: cy };
  let t: number;
  if (el.type === "ellipse") t = 1 / Math.sqrt((dx / a) ** 2 + (dy / b) ** 2);
  else if (el.type === "diamond") t = 1 / (Math.abs(dx) / a + Math.abs(dy) / b);
  else t = Math.min(a / Math.abs(dx || 1e-9), b / Math.abs(dy || 1e-9));
  const len = Math.hypot(dx, dy);
  const g = gap / len;
  return { x: cx + dx * (t + g), y: cy + dy * (t + g) };
}

export function routeArrows(skel: Sk[]) {
  const byId = new Map(skel.filter((e) => e?.id).map((e) => [e.id, e]));
  for (const a of skel) {
    if (!a || a.type !== "arrow" || !a.start?.id || !a.end?.id) continue;
    const s = byId.get(a.start.id), e = byId.get(a.end.id);
    if (!s || !e || s.width == null || e.width == null) continue;
    const sc = { x: s.x + s.width / 2, y: s.y + s.height / 2 }, ec = { x: e.x + e.width / 2, y: e.y + e.height / 2 };
    const p0 = edgePoint(s, ec), p1 = edgePoint(e, sc);
    a.x = p0.x; a.y = p0.y;
    a.points = [[0, 0], [p1.x - p0.x, p1.y - p0.y]];
    a.width = Math.abs(p1.x - p0.x); a.height = Math.abs(p1.y - p0.y);
    delete a.elbowed;
  }
  return skel;
}
