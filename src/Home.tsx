import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  listProjects, listFolders, onDbChange, createProject, updateProject, duplicateProject, purgeProject,
  saveFolder, deleteFolder, makeBackup, restoreBackup, uid, type ProjectMeta, type Folder,
} from "./db";
import { useT, formatDate, type TKey } from "./i18n";
import { useSettings } from "./settings";
import { I, Logo } from "./ui/icons";
import { toast, useMenu, promptText, confirmAction, downloadBlob, pickFile, type MenuItem } from "./ui/kit";
import { boardBg } from "./ui/boards";
import type { TemplateId } from "./editor/templates";

// the drawing engine is heavy: load it only when a dialog or a template needs it
const TemplatesDialog = lazy(() => import("./ui/dialogs").then((m) => ({ default: m.TemplatesDialog })));
const SettingsDialog = lazy(() => import("./ui/dialogs").then((m) => ({ default: m.SettingsDialog })));
import { loadCanvasArabicFonts } from "./fonts";

type View = { kind: "all" } | { kind: "favorites" } | { kind: "trash" } | { kind: "folder"; id: string };

export function Home({ onOpen }: { onOpen: (id: string) => void }) {
  const t = useT();
  const [settings, setSettings] = useSettings();
  const [projects, setProjects] = useState<ProjectMeta[] | null>(null);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [view, setView] = useState<View>({ kind: "all" });
  const [q, setQ] = useState("");
  const [dialog, setDialog] = useState<null | "templates" | "settings">(null);
  const [menu, openMenu] = useMenu();

  useEffect(() => {
    const load = () => Promise.all([listProjects(), listFolders()]).then(([p, f]) => { setProjects(p); setFolders(f.sort((a, b) => a.createdAt - b.createdAt)); });
    load();
    return onDbChange(load);
  }, []);

  const lastId = localStorage.getItem("mikhtat:last");
  const visible = useMemo(() => {
    if (!projects) return [];
    let list = projects.filter((p) => (view.kind === "trash" ? p.deletedAt : !p.deletedAt));
    if (view.kind === "favorites") list = list.filter((p) => p.favorite);
    if (view.kind === "folder") list = list.filter((p) => p.folderId === view.id);
    const needle = q.trim().toLowerCase();
    if (needle) list = list.filter((p) => p.name.toLowerCase().includes(needle));
    const s = settings.sort;
    return list.sort((a, b) => (s === "name" ? a.name.localeCompare(b.name, t.lang) : s === "created" ? b.createdAt - a.createdAt : b.updatedAt - a.updatedAt));
  }, [projects, view, q, settings.sort, t.lang]);

  const live = projects?.filter((p) => !p.deletedAt) ?? [];
  const lastOpened = live.find((p) => p.id === lastId) ?? null;
  const trashCount = projects?.filter((p) => p.deletedAt).length ?? 0;

  const open = (id: string) => { localStorage.setItem("mikhtat:last", id); onOpen(id); };

  const newBoard = async (tpl: TemplateId = "blank") => {
    await loadCanvasArabicFonts();
    let elements: any[] = [];
    if (tpl !== "blank") {
      const [{ convertToExcalidrawElements }, { templateSkeleton }] = await Promise.all([import("@excalidraw/excalidraw"), import("./editor/templates")]);
      elements = convertToExcalidrawElements(templateSkeleton(tpl, t.lang), { regenerateIds: true });
    }
    const name = tpl === "blank" ? t("untitled") : t(`tpl_${tpl}` as TKey);
    const p = await createProject(name, { elements: elements as any[], appState: {} }, view.kind === "folder" ? view.id : null);
    open(p.id);
  };

  const rename = async (p: ProjectMeta) => {
    const n = await promptText(t("rename"), p.name, t("save"), t("cancel"));
    if (n) updateProject(p.id, { name: n }, true);
  };

  const cardMenu = (p: ProjectMeta): MenuItem[] =>
    p.deletedAt
      ? [
          { label: t("restore"), icon: <I.restore size={18} />, onSelect: () => updateProject(p.id, { deletedAt: null }) },
          { label: t("deleteForever"), icon: <I.trash size={18} />, danger: true, onSelect: async () => { if (await confirmAction(t("confirmDeleteForever"), t("deleteForever"), t("cancel"))) purgeProject(p.id); } },
        ]
      : [
          { label: t("open"), icon: <I.chevStart size={18} className="flip-rtl" />, onSelect: () => open(p.id) },
          { label: t("rename"), icon: <I.edit size={18} />, onSelect: () => rename(p) },
          { label: t("duplicate"), icon: <I.copy size={18} />, onSelect: () => duplicateProject(p.id, t("copySuffix")) },
          { label: p.favorite ? t("removeFavorite") : t("addFavorite"), icon: p.favorite ? <I.starFill size={18} /> : <I.star size={18} />, onSelect: () => updateProject(p.id, { favorite: !p.favorite }) },
          { type: "sep" },
          { type: "label", label: t("moveTo") },
          { label: t("noFolder"), checked: !p.folderId, onSelect: () => updateProject(p.id, { folderId: null }) },
          ...folders.map((f) => ({ label: f.name, checked: p.folderId === f.id, onSelect: () => updateProject(p.id, { folderId: f.id }) })),
          { type: "sep" },
          { label: t("delete"), icon: <I.trash size={18} />, danger: true, onSelect: () => {
            updateProject(p.id, { deletedAt: Date.now() });
            toast(`${p.name} → ${t("trash")}`, "info", { label: t("restore"), run: () => updateProject(p.id, { deletedAt: null }) });
          } },
        ];

  const newFolder = async () => {
    const n = await promptText(t("newFolder"), t("folderName"), t("save"), t("cancel"));
    if (n) { const f = { id: uid(), name: n, createdAt: Date.now() }; await saveFolder(f); setView({ kind: "folder", id: f.id }); }
  };

  const folderMenu = (f: Folder): MenuItem[] => [
    { label: t("rename"), icon: <I.edit size={18} />, onSelect: async () => { const n = await promptText(t("rename"), f.name, t("save"), t("cancel")); if (n) saveFolder({ ...f, name: n }); } },
    { label: t("deleteFolder"), icon: <I.trash size={18} />, danger: true, onSelect: async () => { if (await confirmAction(t("confirmDeleteFolder"), t("delete"), t("cancel"))) { await deleteFolder(f.id); setView({ kind: "all" }); } } },
  ];

  const backup = async () => {
    const b = await makeBackup();
    const d = new Date().toISOString().slice(0, 10);
    downloadBlob(new Blob([JSON.stringify(b)], { type: "application/json" }), `mikhtat-backup-${d}.json`);
    toast(t("backupDone"), "success");
  };

  const importAny = async () => {
    const f = await pickFile(".json,.excalidraw,.mikhtat,application/json");
    if (!f) return;
    try {
      const text = await f.text();
      const json = JSON.parse(text);
      if (json?.app === "mikhtat") {
        const n = await restoreBackup(json);
        toast(t("restoreDone", { n }), "success");
        return;
      }
      const { loadFromBlob } = await import("@excalidraw/excalidraw");
      const scene = await loadFromBlob(new Blob([text], { type: "application/json" }), null, null);
      const name = (json?.appState?.name as string) || f.name.replace(/\.(mikhtat\.json|excalidraw|json)$/i, "");
      const p = await createProject(name, { elements: scene.elements as any[], appState: {}, files: scene.files }, view.kind === "folder" ? view.id : null);
      toast(t("imported"), "success");
      open(p.id);
    } catch (e) {
      console.error(e);
      toast(t("importFail"), "error");
    }
  };

  const emptyTrash = async () => {
    if (!(await confirmAction(t("confirmEmptyTrash"), t("emptyTrash"), t("cancel")))) return;
    for (const p of projects!.filter((x) => x.deletedAt)) await purgeProject(p.id);
  };

  const navBtn = (v: View, label: string, icon: React.ReactNode, count?: number, onMenu?: (el: HTMLElement) => void) => {
    const on = v.kind === view.kind && (v.kind !== "folder" || (view.kind === "folder" && view.id === v.id));
    return (
      <div className={`nav-item ${on ? "on" : ""}`} key={v.kind + ((v as any).id ?? "")}>
        <button className="nav-btn" onClick={() => setView(v)} aria-current={on ? "page" : undefined}>
          {icon}<span>{label}</span>{count !== undefined && count > 0 && <span className="count">{count}</span>}
        </button>
        {onMenu && <button className="icon-btn sm nav-more" aria-label={t("more")} onClick={(e) => onMenu(e.currentTarget)}><I.dots size={16} /></button>}
      </div>
    );
  };

  const title = view.kind === "all" ? t("all") : view.kind === "favorites" ? t("favorites") : view.kind === "trash" ? t("trash") : folders.find((f) => f.id === (view as any).id)?.name ?? "";
  const dark = document.documentElement.dataset.theme === "dark";

  return (
    <div className="home">
      <aside className="home-side">
        <div className="brand">
          <Logo size={40} />
          <div>
            <h1>{t("appName")}<span className="brand-latin">{t.lang === "ar" ? " MIKHTAT" : ""}</span></h1>
            <p>{t("tagline")}</p>
          </div>
        </div>
        <nav className="home-nav" aria-label={t("folders")}>
          {navBtn({ kind: "all" }, t("all"), <I.templates size={18} />, live.length)}
          {navBtn({ kind: "favorites" }, t("favorites"), <I.star size={18} />, live.filter((p) => p.favorite).length)}
          {navBtn({ kind: "trash" }, t("trash"), <I.trash size={18} />, trashCount)}
          <div className="nav-head">
            <span>{t("folders")}</span>
            <button className="icon-btn sm" onClick={newFolder} title={t("newFolder")} aria-label={t("newFolder")}><I.folderPlus size={16} /></button>
          </div>
          {folders.map((f) => navBtn({ kind: "folder", id: f.id }, f.name, <I.folder size={18} />, live.filter((p) => p.folderId === f.id).length, (el) => openMenu({ anchor: el, items: folderMenu(f), align: "end" })))}
        </nav>
        <div className="home-side-foot">
          <button className="btn btn-ghost btn-sm" onClick={backup}><I.download size={16} />{t("backup")}</button>
          <button className="btn btn-ghost btn-sm" onClick={importAny}><I.upload size={16} />{t("restoreBackup")} / {t("importFile")}</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setDialog("settings")}><I.settings size={16} />{t("settings")}</button>
        </div>
      </aside>

      <main className="home-main">
        <header className="home-head">
          <div className="search">
            <I.search size={18} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} aria-label={t("search")} dir="auto" />
            {q && <button className="icon-btn sm" onClick={() => setQ("")} aria-label={t("close")}><I.close size={16} /></button>}
          </div>
          <div className="home-actions">
            <button className="btn btn-ghost" onClick={() => setSettings({ theme: dark ? "light" : "dark" })} aria-label={t("theme")} title={t("theme")}>{dark ? <I.sun size={18} /> : <I.moon size={18} />}</button>
            <button className="btn btn-secondary" onClick={() => setDialog("templates")}><I.templates size={18} />{t("fromTemplate")}</button>
            <button className="btn btn-primary" onClick={() => newBoard()}><I.plus size={18} />{t("newBoard")}</button>
          </div>
        </header>

        {view.kind === "all" && !q && lastOpened && (
          <section className="continue" onClick={() => open(lastOpened.id)} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && open(lastOpened.id)}>
            <div className="continue-thumb" style={{ background: boardBg(undefined, false) }}>
              {lastOpened.thumbnail ? <img src={lastOpened.thumbnail} alt="" /> : <Logo size={36} />}
            </div>
            <div className="continue-text">
              <span className="eyebrow">{t("continueLast")}</span>
              <h2 dir="auto">{lastOpened.name}</h2>
              <span className="muted small">{t("modified")} {formatDate(t.lang, lastOpened.updatedAt)} · {lastOpened.elementCount} {t("elements")}</span>
            </div>
            <I.chevStart size={22} className="flip-rtl continue-go" />
          </section>
        )}

        <div className="section-head">
          <h2>{title}</h2>
          <div className="section-tools">
            {view.kind === "trash" && trashCount > 0 && <button className="btn btn-danger-ghost btn-sm" onClick={emptyTrash}><I.trash size={16} />{t("emptyTrash")}</button>}
            <label className="sort">
              <span>{t("sortBy")}</span>
              <select value={settings.sort} onChange={(e) => setSettings({ sort: e.target.value as any })}>
                <option value="updated">{t("sortUpdated")}</option>
                <option value="created">{t("sortCreated")}</option>
                <option value="name">{t("sortName")}</option>
              </select>
            </label>
          </div>
        </div>

        {projects === null ? (
          <div className="cards">{[0, 1, 2].map((i) => <div key={i} className="card skeleton" />)}</div>
        ) : visible.length === 0 ? (
          <div className="empty">
            <div className="empty-art" aria-hidden="true">
              <svg viewBox="0 0 160 110" width="160" height="110" fill="none" strokeLinecap="round" strokeLinejoin="round">
                <rect x="14" y="14" width="56" height="36" rx="8" stroke="var(--accent)" strokeWidth="2.5" fill="var(--accent-soft)" />
                <path d="M100 74l20-34 20 34z" stroke="var(--sand-ink)" strokeWidth="2.5" fill="var(--sand-soft)" />
                <circle cx="44" cy="84" r="14" stroke="var(--text-muted)" strokeWidth="2.5" />
                <path d="M70 32c18 0 24 8 34 18M58 82c18 0 28-2 42-8" stroke="var(--border-input)" strokeWidth="2" strokeDasharray="4 5" />
              </svg>
            </div>
            <h3>{q ? t("noResults") : view.kind === "trash" ? t("trashEmpty") : t("noProjects")}</h3>
            <p className="muted">{view.kind === "trash" ? t("trashHint") : q ? "" : t("noProjectsHint")}</p>
            {view.kind !== "trash" && !q && (
              <div className="empty-actions">
                <button className="btn btn-primary" onClick={() => newBoard()}><I.plus size={18} />{t("newBoard")}</button>
                <button className="btn btn-secondary" onClick={() => setDialog("templates")}><I.templates size={18} />{t("fromTemplate")}</button>
              </div>
            )}
          </div>
        ) : (
          <div className="cards">
            {view.kind !== "trash" && !q && (
              <button className="card card-new" onClick={() => newBoard()}>
                <span className="plus"><I.plus size={28} /></span>
                <span>{t("newBoard")}</span>
              </button>
            )}
            {visible.map((p) => (
              <article key={p.id} className={`card ${p.deletedAt ? "is-deleted" : ""}`}
                onContextMenu={(e) => { e.preventDefault(); openMenu({ anchor: { x: e.clientX, y: e.clientY }, items: cardMenu(p) }); }}>
                <button className="card-thumb" onClick={() => (p.deletedAt ? null : open(p.id))} aria-label={`${t("open")} ${p.name}`} style={{ background: boardBg(undefined, false) }} disabled={!!p.deletedAt}>
                  {p.thumbnail ? <img src={p.thumbnail} alt="" loading="lazy" /> : <span className="thumb-empty"><Logo size={30} /></span>}
                </button>
                <div className="card-body">
                  <div className="card-title-row">
                    <h3 dir="auto" title={p.name} onDoubleClick={() => !p.deletedAt && rename(p)}>{p.name}</h3>
                    {!p.deletedAt && (
                      <button className={`icon-btn sm star ${p.favorite ? "on" : ""}`} onClick={() => updateProject(p.id, { favorite: !p.favorite })} aria-label={p.favorite ? t("removeFavorite") : t("addFavorite")} title={p.favorite ? t("removeFavorite") : t("addFavorite")}>
                        {p.favorite ? <I.starFill size={17} /> : <I.star size={17} />}
                      </button>
                    )}
                    <button className="icon-btn sm" onClick={(e) => openMenu({ anchor: e.currentTarget, items: cardMenu(p), align: "end" })} aria-label={t("more")}><I.dots size={17} /></button>
                  </div>
                  <div className="card-meta">
                    <span title={new Date(p.updatedAt).toLocaleString()}>{t("modified")} {formatDate(t.lang, p.updatedAt)}</span>
                    <span>·</span>
                    <span title={new Date(p.createdAt).toLocaleString()}>{t("created")} {formatDate(t.lang, p.createdAt)}</span>
                  </div>
                  <div className="card-meta">
                    <span>{p.elementCount} {t("elements")}</span>
                    {p.folderId && <span className="folder-tag"><I.folder size={13} />{folders.find((f) => f.id === p.folderId)?.name}</span>}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      {menu}
      <Suspense fallback={null}>
        {dialog === "templates" && <TemplatesDialog mode="create" onClose={() => setDialog(null)} onPick={(id) => newBoard(id)} />}
        {dialog === "settings" && <SettingsDialog onClose={() => setDialog(null)} />}
      </Suspense>
    </div>
  );
}
