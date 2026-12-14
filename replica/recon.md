# Recon map — Excalidraw (web) → MIKHTAT | مِخطاط

Scope: web app, core loop = "open canvas → draw shapes/arrows/text → arrange → export/save".
Audience: Arabic-first users (Mauritania / MENA), teachers, students, product people. Free, local-first, no login.
Method: public app at https://excalidraw.com/ inspected in the browser at human speed (UI + behaviour only). No bundles read, no endpoints copied.
Reference screenshots: `replica/screens/` (never shipped).

## Sources
| source | url | gives |
|---|---|---|
| live app | https://excalidraw.com/ | toolbar, properties panel, menus, canvas behaviour |
| npm package docs | https://docs.excalidraw.com | embeddable engine API (MIT) |
| mermaid-to-excalidraw | https://github.com/excalidraw/mermaid-to-excalidraw | Mermaid → editable elements (MIT) |

## Screen inventory
| ID | screen | how | purpose | key components | states |
|---|---|---|---|---|---|
| S01 | Canvas | `/` | infinite whiteboard | top floating toolbar, left menu, right context panel, bottom zoom + undo/redo + minimap | empty (welcome hints), drawing, selection, multi-select, text editing |
| S02 | More-tools menu | toolbar `⋮` | image, frame, embed, laser, convert-drawing-to-shape, lasso; Mermaid import | dropdown | open/closed |
| S03 | Context properties | select element | stroke, background, fill, width, style, sloppiness, edges, opacity, layers, align, duplicate, delete | swatches, segmented buttons, slider | single, multi, text, arrow |
| S04 | Main menu | ☰ | open/save/export image/reset/theme/language/background | menu | — |
| S05 | Export dialog | menu | PNG/SVG/clipboard, background, dark, scale, selected-only | modal with preview | — |
| S06 | Mermaid dialog | more tools | paste mermaid → preview → insert | split editor/preview | error |
| S07 | Help / shortcuts | `?` | keyboard shortcuts | modal | — |
| S08 | Library sidebar | library btn | reusable shapes | sidebar | empty |

Excalidraw has **no project list**: one scene per browser. MIKHTAT adds S09 Home (projects, folders, trash, favourites, templates) — this is the main gap.

## Flows
- F01 Draw a flowchart: S01 pick rect → drag → Enter to type → arrow from shape to shape (binds) → move shape, arrow follows. ~6 clicks per node.
- F02 Export: S04 → S05 → choose PNG/SVG → download (3 clicks).
- F03 Mermaid: S02 → S06 → paste → insert (4 clicks).
- F04 Restyle: select → S03 swatch (1 click per property).
- edge: Arabic text, RTL, touch pinch vs draw, huge scenes, image files.

## Components
floating toolbar (tool buttons with number shortcuts, active state, lock toggle), properties panel (colour swatches + custom picker, segmented option groups, range slider), zoom control, undo/redo pair, dropdown menus, modal dialogs, toasts, context menu (right-click), selection handles + rotation handle, snapping guides.

## Inferred data model (engine-level, high confidence — public JSON format)
- Element: id, type (rectangle|ellipse|diamond|line|arrow|freedraw|text|image|frame), x, y, width, height, angle, strokeColor, backgroundColor, fillStyle, strokeWidth, strokeStyle, roughness, opacity, roundness, groupIds, frameId, boundElements, locked, version, isDeleted; arrows add points, startBinding, endBinding; text adds text, fontSize, fontFamily, textAlign, containerId.
- Scene: elements[], appState (viewBackgroundColor, gridSize, zoom, scroll), files{id→dataURL}.
- MIKHTAT adds Project{id, name, folderId, favorite, deletedAt, createdAt, updatedAt, thumbnail} and Folder{id, name}. (our design)

## What cannot / will not be cloned (skip)
- Excalidraw+ cloud, live collaboration servers, share links (needs servers) — out of scope: local-first, no paid servers.
- AI "text to diagram" / "wireframe to code" — require paid AI; user forbids fake AI.
- Brand: logo, Virgil/Excalifont-based identity, purple palette, copy, library items.

## Size
1 canvas screen + home + 6 dialogs, ~10 flows. Hard parts: (1) arrow binding & engine precision (solved by reusing the MIT engine), (2) Arabic text in canvas + exports, (3) mobile gesture conflicts. Size: M.
