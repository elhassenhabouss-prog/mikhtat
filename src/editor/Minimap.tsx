import { useEffect, useRef } from "react";
import { getAPI, CaptureUpdateAction } from "./bridge";
import { useT } from "../i18n";

const W = 208, H = 136, PAD = 10;

/** Lightweight minimap: draws element bounds (not a full render) so it stays fast with thousands of elements. */
export function Minimap({ dark }: { dark: boolean }) {
  const t = useT();
  const ref = useRef<HTMLCanvasElement>(null);
  const tf = useRef({ s: 1, ox: 0, oy: 0 });

  useEffect(() => {
    const api = getAPI();
    if (!api) return;
    let raf = 0;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const cv = ref.current!;
    cv.width = W * dpr; cv.height = H * dpr;
    const ctx = cv.getContext("2d")!;
    const css = getComputedStyle(document.documentElement);

    const draw = () => {
      raf = 0;
      const st = api.getAppState();
      const els = api.getSceneElements() as any[];
      const z = st.zoom.value;
      const vx = -st.scrollX, vy = -st.scrollY, vw = st.width / z, vh = st.height / z;
      let x1 = vx, y1 = vy, x2 = vx + vw, y2 = vy + vh;
      for (const e of els) {
        if (e.containerId) continue;
        x1 = Math.min(x1, e.x); y1 = Math.min(y1, e.y);
        x2 = Math.max(x2, e.x + Math.max(0, e.width)); y2 = Math.max(y2, e.y + Math.max(0, e.height));
        if ("points" in e) for (const p of (e as any).points) { x1 = Math.min(x1, e.x + p[0]); y1 = Math.min(y1, e.y + p[1]); x2 = Math.max(x2, e.x + p[0]); y2 = Math.max(y2, e.y + p[1]); }
      }
      const s = Math.min((W - PAD * 2) / (x2 - x1 || 1), (H - PAD * 2) / (y2 - y1 || 1));
      const ox = PAD + ((W - PAD * 2) - (x2 - x1) * s) / 2 - x1 * s;
      const oy = PAD + ((H - PAD * 2) - (y2 - y1) * s) / 2 - y1 * s;
      tf.current = { s, ox, oy };
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const ink = css.getPropertyValue("--text").trim() || "#1F2421";
      for (const e of els) {
        if (e.containerId || e.isDeleted) continue;
        ctx.globalAlpha = Math.max(0.25, (e.opacity ?? 100) / 100);
        const color = (c: string) => (dark && (c === "#1F2421" || c === "#1e1e1e" || c === "#000000") ? ink : c);
        if ("points" in e && (e as any).points?.length > 1) {
          ctx.beginPath();
          const pts = (e as any).points;
          ctx.moveTo(ox + (e.x + pts[0][0]) * s, oy + (e.y + pts[0][1]) * s);
          for (let i = 1; i < pts.length; i += Math.max(1, Math.floor(pts.length / 24))) ctx.lineTo(ox + (e.x + pts[i][0]) * s, oy + (e.y + pts[i][1]) * s);
          ctx.strokeStyle = color(e.strokeColor);
          ctx.lineWidth = 1;
          ctx.stroke();
        } else {
          const filled = e.backgroundColor && e.backgroundColor !== "transparent";
          ctx.fillStyle = filled ? e.backgroundColor : color(e.strokeColor);
          if (!filled) ctx.globalAlpha *= e.type === "text" ? 0.7 : 0.35;
          ctx.fillRect(ox + e.x * s, oy + e.y * s, Math.max(1.5, e.width * s), Math.max(1.5, e.height * s));
          if (!filled && e.type !== "text") { ctx.globalAlpha = 0.8; ctx.strokeStyle = color(e.strokeColor); ctx.lineWidth = 1; ctx.strokeRect(ox + e.x * s, oy + e.y * s, e.width * s, e.height * s); }
        }
      }
      ctx.globalAlpha = 1;
      const acc = css.getPropertyValue("--accent").trim();
      ctx.fillStyle = acc + "22";
      ctx.strokeStyle = acc;
      ctx.lineWidth = 1.5;
      ctx.fillRect(ox + vx * s, oy + vy * s, vw * s, vh * s);
      ctx.strokeRect(ox + vx * s, oy + vy * s, vw * s, vh * s);
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(draw); };
    schedule();
    const u1 = api.onChange(schedule);
    const u2 = api.onScrollChange(schedule);
    addEventListener("resize", schedule);
    return () => { u1(); u2(); removeEventListener("resize", schedule); cancelAnimationFrame(raf); };
  }, [dark]);

  const goTo = (clientX: number, clientY: number) => {
    const api = getAPI();
    if (!api) return;
    const r = ref.current!.getBoundingClientRect();
    const { s, ox, oy } = tf.current;
    const sx = (clientX - r.left - ox) / s, sy = (clientY - r.top - oy) / s;
    const st = api.getAppState();
    const z = st.zoom.value;
    api.updateScene({ appState: { scrollX: -(sx - st.width / z / 2), scrollY: -(sy - st.height / z / 2) }, captureUpdate: CaptureUpdateAction.NEVER });
  };

  return (
    <div className="minimap" aria-label={t("minimap")}>
      <canvas ref={ref} style={{ width: W, height: H }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); goTo(e.clientX, e.clientY); }}
        onPointerMove={(e) => { if (e.buttons) goTo(e.clientX, e.clientY); }} />
    </div>
  );
}
