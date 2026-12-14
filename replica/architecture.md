# Architecture — MIKHTAT | مِخطاط

## Stack (local-first, zero servers)
| layer | choice | why |
|---|---|---|
| app | React 19 + TypeScript + Vite | static build → GitHub Pages; fast HMR; user-requested |
| drawing engine | `@excalidraw/excalidraw` 0.18 (MIT) | mature infinite canvas: binding arrows, elbow connectors, hand-drawn/architect styles, frames, images, eraser, snapping, undo/redo, SVG/PNG export, touch. Rebuilding this is months of work. Its stock chrome (toolbar, menus, panels) is hidden; MIKHTAT ships its own UI and drives the engine through its imperative API. |
| mermaid | `@excalidraw/mermaid-to-excalidraw` (MIT), lazy-loaded | flowchart/sequence/class → editable elements, others → image |
| storage | IndexedDB via `idb` (ISC) | projects, scenes and image files; localStorage only for settings |
| PDF | `jspdf` (MIT), lazy-loaded | raster page from engine PNG export (Arabic shaping stays correct) |
| PWA | `vite-plugin-pwa` (MIT) / Workbox | precache all chunks, fonts, icons → offline after first load |
| fonts | IBM Plex Sans Arabic (OFL) + engine fonts, self-hosted | no CDN at runtime |
| styling | plain CSS with design tokens (CSS variables) | tiny, no runtime |

## Data model (IndexedDB `mikhtat`, v1)
```
projects  key id   {id, name, folderId|null, favorite, deletedAt|null, createdAt, updatedAt, thumbnail(dataURL), elementCount}
          index updatedAt, folderId
scenes    key id   {id(=project id), elements[], appState{viewBackgroundColor, gridSize, gridModeEnabled, scrollX, scrollY, zoom, theme}, files{fileId→BinaryFileData}}
folders   key id   {id, name, createdAt}
```
Rules: soft delete (deletedAt) → trash → restore / purge. Writes are per-project transactions (project+scene together) so metadata and content never diverge. Backup = one JSON file containing all three stores; restore upserts by id (newer updatedAt wins) and never deletes.

## "API" (internal modules instead of routes)
| module | does | flow |
|---|---|---|
| `store/db.ts` | open db, CRUD projects/scenes/folders, backup/restore | F-home, autosave |
| `editor/engine.ts` | wraps excalidrawAPI: tools, style patching, actions | F01, F04 |
| `editor/smart.ts` | align, distribute, auto-layout (tree), mind-map branch, shape recognition | smart |
| `editor/mermaid.ts` | mermaid → elements | F03 |
| `editor/outline.ts` | indented list → mind map | smart |
| `editor/templates.ts` | 12 editable templates as element skeletons | templates |
| `editor/export.ts` | PNG/SVG/PDF/JSON, selection only, import | F02 |

## Parts that bite
- Moving elements outside the engine breaks arrow bindings → geometric ops (align/distribute/auto-layout) must re-run binding updates; use the engine's own actions where possible, and rebuild bindings for our own layout code.
- Arabic glyphs in canvas text: engine fonts have no Arabic → register IBM Plex Sans Arabic under the engine font family names with an Arabic `unicode-range`.
- Autosave races: debounce + serial write queue; flush on `visibilitychange`/`pagehide`.
- Storage quota for images: request `navigator.storage.persist()`.
- Touch: engine already separates pinch/pan from drawing; our UI must not steal pointer events.

## Build order
1. Slice: home → new board → draw → autosave → reopen.
2. Custom toolbar + properties panel + bottom controls + minimap.
3. Smart tools, mermaid, outline, templates.
4. Export/import/backup, settings, i18n, PWA, mobile.
5. Test (replica-test), parity (replica-diff), deploy to GitHub Pages.
