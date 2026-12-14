/** Template library — every template is real, editable engine elements (skeletons), not images. */
import type { Lang } from "../i18n";
import { mindMapSkeleton, BRANCH_COLORS, STICKY_COLORS } from "./smart";
import { routeArrows } from "./route";

type L3 = [string, string, string]; // ar, en, fr
let LANG: Lang = "ar";
const t = (s: L3 | string) => (typeof s === "string" ? s : LANG === "ar" ? s[0] : LANG === "en" ? s[1] : s[2]);

const INK = "#1F2421";
const TEAL = BRANCH_COLORS[0], SAND = BRANCH_COLORS[1], BLUE = BRANCH_COLORS[2], ROSE = BRANCH_COLORS[3], VIOLET = BRANCH_COLORS[4], GREEN = BRANCH_COLORS[5];

const box = (id: string, x: number, y: number, w: number, h: number, text: L3 | string, c = TEAL, extra: any = {}) => ({
  id, type: "rectangle", x, y, width: w, height: h, strokeColor: c.stroke, backgroundColor: c.bg, fillStyle: "solid",
  strokeWidth: 2, roughness: 0, roundness: { type: 3 }, label: { text: t(text), fontSize: extra.fontSize ?? 18, strokeColor: INK, ...(extra.label ?? {}) }, ...extra.el,
});
const shape = (type: string, id: string, x: number, y: number, w: number, h: number, text: L3 | string, c = TEAL, fontSize = 18) => ({
  id, type, x, y, width: w, height: h, strokeColor: c.stroke, backgroundColor: c.bg, fillStyle: "solid", strokeWidth: 2, roughness: 0,
  roundness: type === "rectangle" ? { type: 3 } : type === "diamond" ? { type: 2 } : null, label: { text: t(text), fontSize, strokeColor: INK },
});
const arrow = (from: string, to: string, c = "#5E625C", extra: any = {}) => ({
  type: "arrow", x: 0, y: 0, strokeColor: c, strokeWidth: 2, roughness: 0, start: { id: from }, end: { id: to }, endArrowhead: "arrow", ...extra,
});
const text = (x: number, y: number, s: L3 | string, fontSize = 20, color = INK, extra: any = {}) => ({
  type: "text", x, y, text: t(s), fontSize, strokeColor: color, ...extra,
});
const title = (x: number, y: number, s: L3 | string) => text(x, y, s, 34, INK);
const line = (x: number, y: number, pts: number[][], color = "#8F8775", extra: any = {}) => ({ type: "line", x, y, points: pts, strokeColor: color, strokeWidth: 2, roughness: 0, ...extra });
const frame = (x: number, y: number, w: number, h: number, name: string, children: string[] = []) => ({ type: "frame", x, y, width: w, height: h, name, children });

export type TemplateId = "blank" | "mindmap" | "flowchart" | "org" | "project" | "db" | "wireframe" | "journey" | "swot" | "timeline" | "lesson" | "brainstorm";
export const TEMPLATE_IDS: TemplateId[] = ["blank", "mindmap", "flowchart", "org", "project", "db", "wireframe", "journey", "swot", "timeline", "lesson", "brainstorm"];

const builders: Record<TemplateId, () => any[]> = {
  blank: () => [],

  mindmap: () =>
    mindMapSkeleton({
      text: t(["مشروعي الجديد", "My new project", "Mon nouveau projet"]),
      children: [
        { text: t(["الأهداف", "Goals", "Objectifs"]), children: [{ text: t(["هدف قصير المدى", "Short-term goal", "Objectif court terme"]), children: [] }, { text: t(["هدف بعيد المدى", "Long-term goal", "Objectif long terme"]), children: [] }] },
        { text: t(["الفريق", "Team", "Équipe"]), children: [{ text: t(["الأدوار", "Roles", "Rôles"]), children: [] }, { text: t(["المهارات", "Skills", "Compétences"]), children: [] }] },
        { text: t(["الموارد", "Resources", "Ressources"]), children: [{ text: t(["الميزانية", "Budget", "Budget"]), children: [] }, { text: t(["الأدوات", "Tools", "Outils"]), children: [] }] },
        { text: t(["المخاطر", "Risks", "Risques"]), children: [{ text: t(["الوقت", "Time", "Temps"]), children: [] }, { text: t(["التكلفة", "Cost", "Coût"]), children: [] }] },
      ],
    }, { roughness: 1 }),

  flowchart: () => [
    shape("ellipse", "s", 210, 0, 200, 70, ["البداية", "Start", "Début"], GREEN),
    shape("rectangle", "a", 200, 130, 220, 76, ["استلام الطلب", "Receive request", "Recevoir la demande"], TEAL),
    shape("diamond", "d", 200, 270, 220, 130, ["هل الطلب مكتمل؟", "Is it complete?", "Est-ce complet ?"], SAND, 17),
    shape("rectangle", "b", 200, 460, 220, 76, ["معالجة الطلب", "Process request", "Traiter la demande"], TEAL),
    shape("rectangle", "c", -140, 297, 220, 76, ["طلب معلومات ناقصة", "Ask for missing info", "Demander les infos"], ROSE),
    shape("ellipse", "e", 210, 600, 200, 70, ["النهاية", "End", "Fin"], GREEN),
    arrow("s", "a"), arrow("a", "d"),
    arrow("d", "b", "#5E625C", { label: { text: t(["نعم", "Yes", "Oui"]), fontSize: 16 } }),
    arrow("d", "c", "#5E625C", { label: { text: t(["لا", "No", "Non"]), fontSize: 16 } }),
    arrow("c", "a", "#5E625C", { elbowed: true }),
    arrow("b", "e"),
  ],

  org: () => {
    const W = 200, H = 70;
    return [
      box("ceo", 380, 0, W, H, ["المدير العام", "CEO", "Directeur général"], SAND, { fontSize: 20 }),
      box("o", 80, 140, W, H, ["العمليات", "Operations", "Opérations"], TEAL),
      box("f", 380, 140, W, H, ["المالية", "Finance", "Finance"], TEAL),
      box("t", 680, 140, W, H, ["التقنية", "Technology", "Technologie"], TEAL),
      box("o1", 0, 280, 160, 60, ["اللوجستيات", "Logistics", "Logistique"], BLUE, { fontSize: 16 }),
      box("o2", 180, 280, 160, 60, ["خدمة العملاء", "Support", "Support"], BLUE, { fontSize: 16 }),
      box("f1", 400, 280, 160, 60, ["المحاسبة", "Accounting", "Comptabilité"], BLUE, { fontSize: 16 }),
      box("t1", 620, 280, 160, 60, ["التطوير", "Engineering", "Développement"], BLUE, { fontSize: 16 }),
      box("t2", 800, 280, 160, 60, ["التصميم", "Design", "Design"], BLUE, { fontSize: 16 }),
      ...[["ceo", "o"], ["ceo", "f"], ["ceo", "t"], ["o", "o1"], ["o", "o2"], ["f", "f1"], ["t", "t1"], ["t", "t2"]].map(([a, b]) => arrow(a, b, "#8F8775", { elbowed: true, endArrowhead: null })),
    ];
  },

  project: () => {
    const cols: [L3, typeof TEAL][] = [[["للقيام به", "To do", "À faire"], SAND], [["قيد التنفيذ", "In progress", "En cours"], BLUE], [["مراجعة", "Review", "Revue"], VIOLET], [["منجز", "Done", "Terminé"], GREEN]];
    const tasks: L3[][] = [
      [["تحديد النطاق", "Define scope", "Définir le périmètre"], ["جمع المتطلبات", "Gather requirements", "Recueillir les besoins"], ["تقدير الميزانية", "Estimate budget", "Estimer le budget"]],
      [["تصميم الواجهات", "Design screens", "Concevoir les écrans"], ["إعداد البيانات", "Prepare data", "Préparer les données"]],
      [["اختبار النموذج الأولي", "Prototype testing", "Tester le prototype"]],
      [["اجتماع الانطلاق", "Kick-off meeting", "Réunion de lancement"]],
    ];
    const out: any[] = [title(0, -80, ["خطة المشروع", "Project plan", "Plan de projet"])];
    cols.forEach(([name, c], i) => {
      const x = i * 280;
      out.push({ type: "rectangle", x, y: 0, width: 260, height: 520, strokeColor: c.stroke, backgroundColor: "transparent", strokeWidth: 1, strokeStyle: "dashed", roughness: 0, roundness: { type: 3 } });
      out.push(box(`h${i}`, x + 14, 14, 232, 48, name, c, { fontSize: 18 }));
      tasks[i].forEach((tk, j) => out.push({ ...box(`t${i}${j}`, x + 14, 80 + j * 100, 232, 84, tk, { stroke: "#B9AF9B", bg: "#FFFFFF" }, { fontSize: 16 }) }));
    });
    return out;
  },

  db: () => {
    const table = (id: string, x: number, y: number, name: string, fields: string[], c = TEAL) => [
      box(id, x, y, 240, 44, name, c, { fontSize: 18 }),
      { id: id + "f", type: "rectangle", x, y: y + 44, width: 240, height: fields.length * 30 + 20, strokeColor: c.stroke, backgroundColor: "#FFFFFF", fillStyle: "solid", strokeWidth: 2, roughness: 0 },
      text(x + 14, y + 56, fields.join("\n"), 16, INK, { fontFamily: 3, lineHeight: 1.6 }),
    ];
    return [
      title(0, -90, ["مخطط قاعدة البيانات", "Database schema", "Schéma de base de données"]),
      ...table("users", 0, 0, "users", ["id  uuid  PK", "name  text", "email  text  UQ", "created_at  timestamptz"]),
      ...table("orders", 380, 0, "orders", ["id  uuid  PK", "user_id  uuid  FK", "total  int", "status  text", "created_at  timestamptz"], BLUE),
      ...table("items", 760, 0, "order_items", ["id  uuid  PK", "order_id  uuid  FK", "product_id  uuid  FK", "qty  int"], SAND),
      ...table("products", 760, 260, "products", ["id  uuid  PK", "title  text", "price  int"], VIOLET),
      arrow("usersf", "ordersf", "#5E625C", { label: { text: "1 : N", fontSize: 16 }, elbowed: true }),
      arrow("ordersf", "itemsf", "#5E625C", { label: { text: "1 : N", fontSize: 16 }, elbowed: true }),
      arrow("productsf", "itemsf", "#5E625C", { label: { text: "1 : N", fontSize: 16 }, elbowed: true }),
    ];
  },

  wireframe: () => {
    const g = { stroke: "#5E625C", bg: "#FFFFFF" }, gl = { stroke: "#8F8775", bg: "#F3EEE3" };
    const phone = (x: number, label: L3, inner: any[]) => [
      { type: "rectangle", x, y: 0, width: 300, height: 600, strokeColor: INK, backgroundColor: "#FFFFFF", fillStyle: "solid", strokeWidth: 3, roughness: 0, roundness: { type: 3 } },
      { type: "rectangle", x: x + 115, y: 14, width: 70, height: 10, strokeColor: INK, backgroundColor: INK, fillStyle: "solid", roughness: 0, roundness: { type: 3 } },
      text(x + 20, -40, label, 20, "#5E625C"),
      ...inner,
    ];
    return [
      ...phone(0, ["الشاشة الرئيسية", "Home screen", "Écran d’accueil"], [
        box("hd", 20, 40, 260, 50, ["مِخطاط", "Header", "En-tête"], gl),
        { type: "rectangle", x: 20, y: 105, width: 260, height: 140, strokeColor: g.stroke, backgroundColor: "#EDE7DA", fillStyle: "cross-hatch", roughness: 0, roundness: { type: 3 } },
        text(30, 260, ["عنوان القسم", "Section title", "Titre de section"], 18),
        box("c1", 20, 300, 125, 110, ["بطاقة", "Card", "Carte"], g, { fontSize: 16 }),
        box("c2", 155, 300, 125, 110, ["بطاقة", "Card", "Carte"], g, { fontSize: 16 }),
        box("cta", 20, 430, 260, 50, ["زر الإجراء", "Primary action", "Action principale"], TEAL),
        box("nav", 20, 530, 260, 50, ["⌂    ☰    ✉    ⚙", "⌂    ☰    ✉    ⚙", "⌂    ☰    ✉    ⚙"], gl, { fontSize: 18 }),
      ]),
      ...phone(400, ["شاشة التفاصيل", "Details screen", "Écran de détail"], [
        box("hd2", 420, 40, 260, 50, ["‹  العنوان", "‹  Title", "‹  Titre"], gl),
        { type: "rectangle", x: 420, y: 105, width: 260, height: 180, strokeColor: g.stroke, backgroundColor: "#EDE7DA", fillStyle: "cross-hatch", roughness: 0, roundness: { type: 3 } },
        text(430, 300, ["اسم العنصر", "Item name", "Nom de l’élément"], 22),
        text(430, 340, ["وصف مختصر للعنصر يوضح\nأهم خصائصه.", "A short description that\nexplains the item.", "Une courte description\nde l’élément."], 16, "#5E625C"),
        box("in", 420, 420, 260, 46, ["حقل إدخال", "Input field", "Champ de saisie"], g, { fontSize: 16 }),
        box("cta2", 420, 490, 260, 50, ["تأكيد", "Confirm", "Confirmer"], TEAL),
      ]),
      arrow("cta", "hd2", "#0B6E5F", { elbowed: true }),
    ];
  },

  journey: () => {
    const stages: [L3, L3, string][] = [
      [["الاكتشاف", "Discover", "Découvrir"], ["يرى إعلانًا على الشبكات", "Sees a social post", "Voit une publication"], "🙂"],
      [["التعرّف", "Consider", "Considérer"], ["يقارن العروض والأسعار", "Compares offers", "Compare les offres"], "🤔"],
      [["الشراء", "Purchase", "Acheter"], ["يدفع عبر الهاتف", "Pays on mobile", "Paie sur mobile"], "😟"],
      [["الاستخدام", "Use", "Utiliser"], ["يستعمل الخدمة يوميًا", "Uses it daily", "L’utilise chaque jour"], "😀"],
      [["الولاء", "Loyalty", "Fidélité"], ["يوصي بها لأصدقائه", "Recommends to friends", "Recommande à ses amis"], "🤩"],
    ];
    const out: any[] = [title(0, -90, ["رحلة المستخدم", "User journey", "Parcours utilisateur"])];
    stages.forEach(([s, d, e], i) => {
      const x = i * 230;
      out.push(shape("rectangle", `st${i}`, x, 0, 200, 60, s, [TEAL, BLUE, ROSE, GREEN, SAND][i], 19));
      out.push(box(`d${i}`, x, 90, 200, 90, d, { stroke: "#B9AF9B", bg: "#FFFFFF" }, { fontSize: 16 }));
      out.push(text(x + 84, 205 + [20, 0, 50, -10, -30][i], e, 30));
      if (i) out.push(arrow(`st${i - 1}`, `st${i}`, "#8F8775"));
    });
    out.push(line(10, 250, [[0, 0], [230, -20], [460, 30], [690, -30], [920, -50]], "#0B6E5F", { strokeWidth: 3, roundness: { type: 2 } }));
    out.push(text(-10, 300, ["منحنى المشاعر", "Emotion curve", "Courbe d’émotion"], 16, "#5E625C"));
    return out;
  },

  swot: () => {
    const q: [string, L3, L3, typeof TEAL, number, number][] = [
      ["S", ["نقاط القوة", "Strengths", "Forces"], ["• فريق متمكن\n• منتج مميز", "• Skilled team\n• Distinct product", "• Équipe compétente\n• Produit distinctif"], GREEN, 0, 0],
      ["W", ["نقاط الضعف", "Weaknesses", "Faiblesses"], ["• ميزانية محدودة\n• انتشار ضعيف", "• Limited budget\n• Low reach", "• Budget limité\n• Faible visibilité"], ROSE, 1, 0],
      ["O", ["الفرص", "Opportunities", "Opportunités"], ["• سوق ناشئة\n• شراكات محلية", "• Emerging market\n• Local partners", "• Marché émergent\n• Partenaires locaux"], BLUE, 0, 1],
      ["T", ["التهديدات", "Threats", "Menaces"], ["• منافسون كبار\n• تغير الأنظمة", "• Big competitors\n• Regulation", "• Grands concurrents\n• Réglementation"], SAND, 1, 1],
    ];
    const out: any[] = [title(0, -80, ["تحليل SWOT", "SWOT analysis", "Analyse SWOT"])];
    for (const [k, h, body, c, cx, cy] of q) {
      const x = cx * 380, y = cy * 300;
      out.push({ type: "rectangle", x, y, width: 360, height: 280, strokeColor: c.stroke, backgroundColor: c.bg, fillStyle: "solid", strokeWidth: 2, roughness: 0, roundness: { type: 3 } });
      out.push(text(x + 20, y + 18, `${k} — ${t(h)}`, 24, c.stroke));
      out.push(text(x + 20, y + 70, body, 18, INK, { lineHeight: 1.5 }));
    }
    return out;
  },

  timeline: () => {
    const ev: [string, L3][] = [["2022", ["الفكرة", "The idea", "L’idée"]], ["2023", ["النموذج الأولي", "Prototype", "Prototype"]], ["2024", ["الإطلاق", "Launch", "Lancement"]], ["2025", ["التوسع", "Growth", "Croissance"]], ["2026", ["الريادة", "Leadership", "Leadership"]]];
    const out: any[] = [title(0, -150, ["الخط الزمني", "Timeline", "Frise chronologique"]), line(0, 0, [[0, 0], [1080, 0]], "#8F8775", { strokeWidth: 4 })];
    ev.forEach(([year, label], i) => {
      const x = 40 + i * 250, up = i % 2 === 0;
      const c = [TEAL, SAND, BLUE, ROSE, GREEN][i];
      out.push({ type: "ellipse", x: x - 12, y: -12, width: 24, height: 24, strokeColor: c.stroke, backgroundColor: c.stroke, fillStyle: "solid", roughness: 0 });
      out.push(line(x, up ? -14 : 14, [[0, 0], [0, up ? -40 : 40]], c.stroke, { strokeStyle: "dashed" }));
      out.push(box(`e${i}`, x - 90, up ? -120 : 56, 180, 64, `${year}\n${t(label)}`, c, { fontSize: 17 }));
    });
    return out;
  },

  lesson: () => [
    title(0, -100, ["دورة الماء في الطبيعة", "The water cycle", "Le cycle de l’eau"]),
    shape("ellipse", "sun", 760, -60, 120, 120, ["الشمس", "Sun", "Soleil"], SAND, 18),
    shape("rectangle", "sea", 0, 380, 300, 90, ["البحار والمحيطات", "Seas & oceans", "Mers et océans"], BLUE),
    shape("ellipse", "cloud", 300, 20, 260, 110, ["السحب", "Clouds", "Nuages"], { stroke: "#5E625C", bg: "#FFFFFF" }),
    shape("rectangle", "mount", 620, 380, 260, 90, ["الجبال واليابسة", "Mountains & land", "Montagnes et terre"], GREEN),
    arrow("sea", "cloud", "#3559A8", { label: { text: t(["١. التبخر", "1. Evaporation", "1. Évaporation"]), fontSize: 16 } }),
    arrow("cloud", "mount", "#3559A8", { label: { text: t(["٢. التكاثف والهطول", "2. Condensation & rain", "2. Condensation et pluie"]), fontSize: 16 } }),
    arrow("mount", "sea", "#3559A8", { label: { text: t(["٣. الجريان", "3. Runoff", "3. Ruissellement"]), fontSize: 16 } }),
    { type: "rectangle", id: "note", x: 960, y: 160, width: 240, height: 170, strokeColor: "#8A6D2B", backgroundColor: STICKY_COLORS[0], fillStyle: "solid", strokeWidth: 1, roughness: 0, roundness: { type: 3 },
      label: { text: t(["سؤال للنقاش:\nلماذا تكون مياه\nالمطر عذبة؟", "Discussion:\nwhy is rain water\nfresh?", "Discussion :\npourquoi l’eau de\npluie est-elle douce ?"]), fontSize: 17, strokeColor: INK } },
  ],

  brainstorm: () => {
    const notes: L3[] = [
      ["فكرة سريعة", "Quick idea", "Idée rapide"], ["ماذا لو…؟", "What if…?", "Et si… ?"], ["سؤال مفتوح", "Open question", "Question ouverte"],
      ["حل بديل", "Alternative", "Alternative"], ["مصدر إلهام", "Inspiration", "Inspiration"], ["خطوة تالية", "Next step", "Étape suivante"],
    ];
    const out: any[] = [
      title(0, -90, ["جلسة عصف ذهني", "Brainstorming session", "Séance de remue-méninges"]),
      shape("ellipse", "q", 290, 220, 320, 120, ["السؤال المحوري؟", "The key question?", "La question clé ?"], SAND, 22),
    ];
    const pos = [[0, 0], [340, -10], [680, 0], [0, 440], [340, 450], [680, 440]];
    notes.forEach((n, i) => out.push({
      type: "rectangle", x: pos[i][0], y: pos[i][1], width: 200, height: 150, strokeColor: "#8A6D2B", backgroundColor: STICKY_COLORS[i % STICKY_COLORS.length],
      fillStyle: "solid", strokeWidth: 1, roughness: 0, roundness: { type: 3 }, angle: ((i % 3) - 1) * 0.03, label: { text: t(n), fontSize: 20, strokeColor: INK },
    }));
    return out;
  },
};

export function templateSkeleton(id: TemplateId, lang: Lang) {
  LANG = lang;
  return routeArrows(builders[id]());
}

export const TEMPLATE_ICONS: Record<TemplateId, string> = {
  blank: "file", mindmap: "tree", flowchart: "flow", org: "layout", project: "templates", db: "grid", wireframe: "image",
  journey: "curve", swot: "templates", timeline: "line", lesson: "info", brainstorm: "sticky",
};

export { frame };
