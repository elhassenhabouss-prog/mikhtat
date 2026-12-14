import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@excalidraw/excalidraw/index.css";
import "./styles/fonts.css";
import "./styles/tokens.css";
import "./styles/app.css";
import "./styles/engine.css";
import { App } from "./App";
import { applyDocument } from "./settings";
import { loadCanvasArabicFonts } from "./fonts";

applyDocument();
loadCanvasArabicFonts();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
