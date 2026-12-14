/** Board background presets (light / dark) — kept engine-free so the projects page stays light. */
export const BOARD_BGS: { key: string; light: string; dark: string; name: string }[] = [
  { key: "ivory", light: "#FBF8F1", dark: "#141615", name: "Ivory" },
  { key: "paper", light: "#FFFFFF", dark: "#101211", name: "Paper" },
  { key: "dune", light: "#F6EEDF", dark: "#1C1914", name: "Dune" },
  { key: "mint", light: "#EDF5F1", dark: "#0F1A17", name: "Mint" },
  { key: "sky", light: "#EDF2F8", dark: "#10151C", name: "Sky" },
  { key: "slate", light: "#EEEEEC", dark: "#1A1B1D", name: "Slate" },
];
export function boardBg(key: string | undefined, dark: boolean) {
  const b = BOARD_BGS.find((x) => x.key === key) ?? BOARD_BGS[0];
  return dark ? b.dark : b.light;
}
