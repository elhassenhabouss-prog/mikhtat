import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { I } from "./icons";

/* ---------------- toast ---------------- */
type ToastItem = { id: number; text: string; kind: "info" | "error" | "success"; action?: { label: string; run: () => void } };
let toasts: ToastItem[] = [];
const tl = new Set<() => void>();
let tid = 1;
export function toast(text: string, kind: ToastItem["kind"] = "info", action?: ToastItem["action"], ms = 3200) {
  const id = tid++;
  toasts = [...toasts, { id, text, kind, action }];
  tl.forEach((l) => l());
  setTimeout(() => { toasts = toasts.filter((t) => t.id !== id); tl.forEach((l) => l()); }, action ? ms * 2.5 : ms);
}
export function Toaster() {
  const list = useSyncExternalStore((l) => (tl.add(l), () => tl.delete(l)), () => toasts);
  return (
    <div className="toaster" role="status" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`}>
          <span>{t.text}</span>
          {t.action && <button className="btn btn-ghost btn-sm" onClick={t.action.run}>{t.action.label}</button>}
        </div>
      ))}
    </div>
  );
}

/* ---------------- dialog ---------------- */
export function Dialog({ title, onClose, children, wide, footer, className = "" }: {
  title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean | "xl"; footer?: ReactNode; className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>("[autofocus], input, textarea, button.btn-primary") ?? ref.current;
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); closeRef.current(); }
      if (e.key === "Tab" && ref.current) {
        const f = [...ref.current.querySelectorAll<HTMLElement>("button, input, textarea, select, [tabindex]:not([tabindex='-1'])")].filter((x) => !x.hasAttribute("disabled"));
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => { window.removeEventListener("keydown", onKey, true); prev?.focus?.(); };
  }, []);
  return createPortal(
    <div className="dialog-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} className={`dialog ${wide === "xl" ? "dialog-xl" : wide ? "dialog-wide" : ""} ${className}`} role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined}>
        <header className="dialog-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="close"><I.close /></button>
        </header>
        <div className="dialog-body">{children}</div>
        {footer && <footer className="dialog-foot">{footer}</footer>}
      </div>
    </div>,
    document.body
  );
}

/* ---------------- popover menu ---------------- */
export type MenuItem =
  | { type?: "item"; label: string; icon?: ReactNode; onSelect: () => void; danger?: boolean; hint?: string; disabled?: boolean; checked?: boolean }
  | { type: "sep" }
  | { type: "label"; label: string };

export function Menu({ anchor, items, onClose, align = "start", placement = "bottom" }: {
  anchor: HTMLElement | { x: number; y: number }; items: MenuItem[]; onClose: () => void; align?: "start" | "end"; placement?: "bottom" | "top";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const w = el.offsetWidth, h = el.offsetHeight;
    let left: number, top: number;
    if ("x" in anchor) { left = anchor.x; top = anchor.y; }
    else {
      const r = anchor.getBoundingClientRect();
      const rtl = document.documentElement.dir === "rtl";
      const startEdge = rtl ? r.right - w : r.left;
      const endEdge = rtl ? r.left : r.right - w;
      left = align === "start" ? startEdge : endEdge;
      top = placement === "bottom" ? r.bottom + 6 : r.top - h - 6;
    }
    left = Math.max(8, Math.min(left, innerWidth - w - 8));
    if (top + h > innerHeight - 8) top = Math.max(8, innerHeight - h - 8);
    setPos({ left, top: Math.max(8, top) });
  }, [anchor, align, placement]);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const close = () => closeRef.current();
    const down = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); close(); }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const b = [...ref.current!.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
        const i = b.indexOf(document.activeElement as HTMLButtonElement);
        b[(i + (e.key === "ArrowDown" ? 1 : -1) + b.length) % b.length]?.focus();
      }
    };
    const timer = setTimeout(() => window.addEventListener("pointerdown", down, true));
    window.addEventListener("keydown", key, true);
    ref.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("keydown", key, true);
    };
  }, []);
  return createPortal(
    <div ref={ref} className="menu" role="menu" style={{ left: pos?.left ?? -9999, top: pos?.top ?? -9999 }}>
      {items.map((it, i) =>
        it.type === "sep" ? <div key={i} className="menu-sep" /> :
        it.type === "label" ? <div key={i} className="menu-label">{it.label}</div> :
        <button key={i} role="menuitem" disabled={it.disabled} className={`menu-item ${it.danger ? "danger" : ""}`}
          onClick={() => { onClose(); it.onSelect(); }}>
          <span className="menu-icon">{it.checked !== undefined ? (it.checked ? <I.check size={16} /> : null) : it.icon}</span>
          <span className="menu-text">{it.label}</span>
          {it.hint && <kbd>{it.hint}</kbd>}
        </button>
      )}
    </div>,
    document.body
  );
}

export function useMenu() {
  const [m, setM] = useState<{ anchor: HTMLElement | { x: number; y: number }; items: MenuItem[]; align?: "start" | "end"; placement?: "bottom" | "top" } | null>(null);
  const node = m ? <Menu {...m} onClose={() => setM(null)} /> : null;
  return [node, setM] as const;
}

/* ---------------- prompt/confirm dialogs (promise based) ---------------- */
type Ask = { kind: "prompt" | "confirm"; title: string; value?: string; okLabel: string; cancelLabel: string; danger?: boolean; resolve: (v: any) => void };
let ask: Ask | null = null;
const al = new Set<() => void>();
const setAsk = (a: Ask | null) => { ask = a; al.forEach((l) => l()); };
export const promptText = (title: string, value: string, okLabel: string, cancelLabel: string) =>
  new Promise<string | null>((resolve) => setAsk({ kind: "prompt", title, value, okLabel, cancelLabel, resolve }));
export const confirmAction = (title: string, okLabel: string, cancelLabel: string, danger = true) =>
  new Promise<boolean>((resolve) => setAsk({ kind: "confirm", title, okLabel, cancelLabel, danger, resolve }));

export function AskHost() {
  const a = useSyncExternalStore((l) => (al.add(l), () => al.delete(l)), () => ask);
  const [v, setV] = useState("");
  useEffect(() => { if (a) setV(a.value ?? ""); }, [a]);
  if (!a) return null;
  const done = (val: any) => { a.resolve(val); setAsk(null); };
  return (
    <Dialog title={a.title} onClose={() => done(a.kind === "prompt" ? null : false)}
      footer={<>
        <button className="btn btn-ghost" onClick={() => done(a.kind === "prompt" ? null : false)}>{a.cancelLabel}</button>
        <button className={`btn ${a.danger ? "btn-danger" : "btn-primary"}`} onClick={() => done(a.kind === "prompt" ? v.trim() || null : true)}>{a.okLabel}</button>
      </>}>
      {a.kind === "prompt" && (
        <input className="input" autoFocus value={v} onChange={(e) => setV(e.target.value)} dir="auto"
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={(e) => { if (e.key === "Enter") done(v.trim() || null); }} />
      )}
    </Dialog>
  );
}

/* ---------------- small controls ---------------- */
export function Segmented<T extends string | number>({ value, options, onChange, label }: {
  value: T | null; options: { value: T; label: string; icon?: ReactNode }[]; onChange: (v: T) => void; label: string;
}) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} role="radio" aria-checked={value === o.value} title={o.label}
          className={`seg-btn ${value === o.value ? "on" : ""}`} onClick={() => onChange(o.value)}>
          {o.icon ?? o.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="switch-row">
      <span>{label}</span>
      <button role="switch" aria-checked={checked} className={`switch ${checked ? "on" : ""}`} onClick={() => onChange(!checked)}><span /></button>
    </label>
  );
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.click();
  });
}

export const safeName = (s: string) => (s || "mikhtat").replace(/[\\/:*?"<>|]+/g, "-").slice(0, 80);
