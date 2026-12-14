/**
 * The engine draws text on <canvas> with its own font families, none of which contain Arabic glyphs.
 * We register IBM Plex Sans Arabic under each engine family name, restricted to Arabic code points,
 * so Arabic text on the board renders with Plex (correct shaping, consistent metrics) and Latin
 * text keeps the engine's typefaces.
 */
const ENGINE_FAMILIES = ["Virgil", "Helvetica", "Cascadia", "Excalifont", "Nunito", "Lilita One", "Comic Shanns", "Liberation Sans", "Xiaolai", "Segoe UI Emoji"];
const ARABIC_RANGE = "U+0600-06FF, U+0750-077F, U+0870-08FF, U+FB50-FDFF, U+FE70-FEFF, U+200C-200F";

let ready: Promise<void> | null = null;
export function loadCanvasArabicFonts() {
  if (ready) return ready;
  const url = `${import.meta.env.BASE_URL}fonts/Plex/ibm-plex-sans-arabic-arabic-500-normal.woff2`;
  ready = Promise.all(
    ENGINE_FAMILIES.map(async (family) => {
      try {
        const face = new FontFace(family, `url("${url}") format("woff2")`, { unicodeRange: ARABIC_RANGE, display: "swap" });
        document.fonts.add(face);
        await face.load();
      } catch (e) {
        console.warn("[mikhtat] arabic face", family, e);
      }
    })
  ).then(() => undefined);
  return ready;
}
