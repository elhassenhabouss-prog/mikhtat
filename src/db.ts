import { openDB, type DBSchema, type IDBPDatabase } from "idb";

export type ProjectMeta = {
  id: string;
  name: string;
  folderId: string | null;
  favorite: boolean;
  deletedAt: number | null;
  createdAt: number;
  updatedAt: number;
  thumbnail: string | null;
  elementCount: number;
};

export type SceneRecord = {
  id: string;
  elements: any[];
  appState: Record<string, any>;
  files: Record<string, any>;
};

export type Folder = { id: string; name: string; createdAt: number };

interface MikhtatDB extends DBSchema {
  projects: { key: string; value: ProjectMeta; indexes: { updatedAt: number } };
  scenes: { key: string; value: SceneRecord };
  folders: { key: string; value: Folder };
}

let dbp: Promise<IDBPDatabase<MikhtatDB>> | null = null;
export function db() {
  if (!dbp) {
    dbp = openDB<MikhtatDB>("mikhtat", 1, {
      upgrade(d) {
        const p = d.createObjectStore("projects", { keyPath: "id" });
        p.createIndex("updatedAt", "updatedAt");
        d.createObjectStore("scenes", { keyPath: "id" });
        d.createObjectStore("folders", { keyPath: "id" });
      },
    });
  }
  return dbp;
}

export const uid = () =>
  (crypto as any).randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);

/* ---------- change notifications (home page live refresh, other tabs) ---------- */
const bc = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("mikhtat") : null;
const listeners = new Set<() => void>();
export function onDbChange(l: () => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}
function emit(local = true) {
  listeners.forEach((l) => l());
  if (local) bc?.postMessage("changed");
}
bc && (bc.onmessage = () => emit(false));

/* ---------- projects ---------- */
export async function listProjects() {
  return (await db()).getAll("projects");
}
export async function getProject(id: string) {
  return (await db()).get("projects", id);
}
export async function getScene(id: string) {
  return (await db()).get("scenes", id);
}

export async function createProject(name: string, scene?: Partial<SceneRecord>, folderId: string | null = null) {
  const now = Date.now();
  const meta: ProjectMeta = {
    id: uid(), name, folderId, favorite: false, deletedAt: null, createdAt: now, updatedAt: now,
    thumbnail: null, elementCount: scene?.elements?.filter((e) => !e.isDeleted).length ?? 0,
  };
  const d = await db();
  const tx = d.transaction(["projects", "scenes"], "readwrite");
  await tx.objectStore("projects").put(meta);
  await tx.objectStore("scenes").put({ id: meta.id, elements: scene?.elements ?? [], appState: scene?.appState ?? {}, files: scene?.files ?? {} });
  await tx.done;
  emit();
  return meta;
}

/** atomic save of scene + metadata */
export async function saveScene(id: string, scene: SceneRecord, patch: Partial<ProjectMeta>) {
  const d = await db();
  const tx = d.transaction(["projects", "scenes"], "readwrite");
  const ps = tx.objectStore("projects");
  const meta = await ps.get(id);
  if (!meta) { tx.abort(); return; }
  await ps.put({ ...meta, ...patch, updatedAt: Date.now() });
  await tx.objectStore("scenes").put(scene);
  await tx.done;
  emit();
}

export async function updateProject(id: string, patch: Partial<ProjectMeta>, touch = false) {
  const d = await db();
  const meta = await d.get("projects", id);
  if (!meta) return;
  await d.put("projects", { ...meta, ...patch, ...(touch ? { updatedAt: Date.now() } : {}) });
  emit();
}

export async function duplicateProject(id: string, suffix: string) {
  const d = await db();
  const meta = await d.get("projects", id);
  const scene = await d.get("scenes", id);
  if (!meta || !scene) return;
  const now = Date.now();
  const copy: ProjectMeta = { ...meta, id: uid(), name: `${meta.name} ${suffix}`, favorite: false, deletedAt: null, createdAt: now, updatedAt: now };
  const tx = d.transaction(["projects", "scenes"], "readwrite");
  await tx.objectStore("projects").put(copy);
  await tx.objectStore("scenes").put({ ...structuredClone(scene), id: copy.id });
  await tx.done;
  emit();
  return copy;
}

export async function purgeProject(id: string) {
  const d = await db();
  const tx = d.transaction(["projects", "scenes"], "readwrite");
  await tx.objectStore("projects").delete(id);
  await tx.objectStore("scenes").delete(id);
  await tx.done;
  emit();
}

/* ---------- folders ---------- */
export async function listFolders() {
  return (await db()).getAll("folders");
}
export async function saveFolder(f: Folder) {
  await (await db()).put("folders", f);
  emit();
}
export async function deleteFolder(id: string) {
  const d = await db();
  const tx = d.transaction(["folders", "projects"], "readwrite");
  await tx.objectStore("folders").delete(id);
  const ps = tx.objectStore("projects");
  for (const p of await ps.getAll()) if (p.folderId === id) await ps.put({ ...p, folderId: null });
  await tx.done;
  emit();
}

/* ---------- backup ---------- */
export type Backup = { app: "mikhtat"; version: 1; exportedAt: number; projects: ProjectMeta[]; scenes: SceneRecord[]; folders: Folder[] };

export async function makeBackup(): Promise<Backup> {
  const d = await db();
  const tx = d.transaction(["projects", "scenes", "folders"]);
  const [projects, scenes, folders] = await Promise.all([
    tx.objectStore("projects").getAll(),
    tx.objectStore("scenes").getAll(),
    tx.objectStore("folders").getAll(),
  ]);
  return { app: "mikhtat", version: 1, exportedAt: Date.now(), projects, scenes, folders };
}

/** Upsert: never deletes; for an existing id the newer updatedAt wins. Returns number of projects written. */
export async function restoreBackup(b: Backup) {
  if (!b || b.app !== "mikhtat" || !Array.isArray(b.projects) || !Array.isArray(b.scenes)) throw new Error("invalid");
  const scenes = new Map(b.scenes.map((s) => [s.id, s]));
  const d = await db();
  const tx = d.transaction(["projects", "scenes", "folders"], "readwrite");
  let n = 0;
  for (const f of b.folders ?? []) if (!(await tx.objectStore("folders").get(f.id))) await tx.objectStore("folders").put(f);
  for (const p of b.projects) {
    const s = scenes.get(p.id);
    if (!s) continue;
    const cur = await tx.objectStore("projects").get(p.id);
    if (cur && cur.updatedAt >= p.updatedAt) continue;
    await tx.objectStore("projects").put(p);
    await tx.objectStore("scenes").put(s);
    n++;
  }
  await tx.done;
  emit();
  return n;
}

export async function requestPersistence() {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
