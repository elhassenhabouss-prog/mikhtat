import { lazy, Suspense, useEffect, useState } from "react";
import { Home } from "./Home";
import { AskHost, Toaster, toast } from "./ui/kit";
import { getProject, requestPersistence } from "./db";
import { getSettings } from "./settings";
import { translate } from "./i18n";
import { Logo } from "./ui/icons";
import { registerSW } from "virtual:pwa-register";

const Editor = lazy(() => import("./editor/Editor"));
const OPEN_KEY = "mikhtat:open";

function parseHash() {
  const m = location.hash.match(/^#\/board\/([\w-]+)/);
  return m ? m[1] : null;
}

export function navigate(boardId: string | null) {
  const h = boardId ? `#/board/${boardId}` : "#/";
  if (location.hash !== h) location.hash = h;
}

export function App() {
  const [boardId, setBoardId] = useState<string | null>(() => {
    const fromHash = parseHash();
    if (fromHash) return fromHash;
    const last = localStorage.getItem(OPEN_KEY);
    if (last && getSettings().restoreLast) { history.replaceState(null, "", `#/board/${last}`); return last; }
    return null;
  });

  useEffect(() => {
    const on = () => setBoardId(parseHash());
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);

  useEffect(() => {
    if (boardId) {
      getProject(boardId).then((p) => {
        if (!p || p.deletedAt) { localStorage.removeItem(OPEN_KEY); navigate(null); setBoardId(null); }
      });
      localStorage.setItem(OPEN_KEY, boardId);
      localStorage.setItem("mikhtat:last", boardId);
    } else localStorage.removeItem(OPEN_KEY);
  }, [boardId]);

  useEffect(() => {
    requestPersistence();
    if (import.meta.env.PROD) {
      const update = registerSW({
        onOfflineReady() { toast(translate(getSettings().lang, "offlineReady"), "success"); },
        onNeedRefresh() { toast(translate(getSettings().lang, "updateReady"), "info", { label: translate(getSettings().lang, "reload"), run: () => update(true) }); },
      });
    }
  }, []);

  return (
    <>
      {boardId ? (
        <Suspense fallback={<Splash />}>
          <Editor key={boardId} projectId={boardId} onHome={() => navigate(null)} />
        </Suspense>
      ) : (
        <Home onOpen={(id) => navigate(id)} />
      )}
      <Toaster />
      <AskHost />
    </>
  );
}

export function Splash() {
  return (
    <div className="splash" aria-busy="true">
      <div className="splash-mark"><Logo size={52} /></div>
    </div>
  );
}
