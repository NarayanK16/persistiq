const C = {
  ink: "#102033",
  muted: "#5c6b7a",
  line: "#d7dee8",
  bg: "#f6f8fb",
  white: "#ffffff",
  blue: "#2563eb",
  cyan: "#06b6d4",
  emerald: "#10b981",
  amber: "#f59e0b",
  rose: "#ef4444",
  navy: "#0f172a",
  slate: "#334155",
};

function line(color = C.line, width = 1) {
  return { style: "solid", fill: color, width };
}

function noLine() {
  return { style: "solid", fill: "#00000000", width: 0 };
}

function bg(slide, ctx, dark = false) {
  ctx.addShape(slide, { x: 0, y: 0, w: ctx.W, h: ctx.H, fill: dark ? C.navy : C.bg, line: noLine() });
}

function label(slide, ctx, text, x, y, w, color = C.blue) {
  ctx.addShape(slide, { x, y: y + 5, w: 10, h: 10, fill: color, line: noLine(), borderRadius: 5, name: "kicker-marker" });
  ctx.addText(slide, { text, x: x + 18, y, w, h: 24, fontSize: 13, bold: true, color, valign: "middle", name: "kicker-label" });
}

function title(slide, ctx, kicker, heading, sub = "", dark = false) {
  label(slide, ctx, kicker, 58, 38, 420, dark ? C.cyan : C.blue);
  ctx.addText(slide, { text: heading, x: 58, y: 75, w: 880, h: 92, fontSize: 39, bold: true, color: dark ? C.white : C.ink, typeface: ctx.fonts.title });
  if (sub) ctx.addText(slide, { text: sub, x: 60, y: 160, w: 780, h: 48, fontSize: 18, color: dark ? "#cbd5e1" : C.muted });
}

function pill(slide, ctx, text, x, y, w, color, fill = "#ffffff") {
  ctx.addShape(slide, { x, y, w, h: 32, fill, line: line(color, 1.5), borderRadius: 16 });
  ctx.addText(slide, { text, x: x + 12, y: y + 5, w: w - 24, h: 22, fontSize: 13, bold: true, color, align: "center", valign: "middle" });
}

function box(slide, ctx, { x, y, w, h, fill = C.white, stroke = C.line, radius = 8, text, color = C.ink, size = 17, bold = false }) {
  ctx.addShape(slide, { x, y, w, h, fill, line: line(stroke, 1.2), borderRadius: radius });
  if (text) ctx.addText(slide, { text, x: x + 16, y: y + 14, w: w - 32, h: h - 22, fontSize: size, bold, color, valign: "top" });
}

function metric(slide, ctx, value, labelText, x, y, color = C.blue, dark = false) {
  ctx.addText(slide, { text: value, x, y, w: 150, h: 42, fontSize: 32, bold: true, color });
  ctx.addText(slide, { text: labelText, x, y: y + 42, w: 165, h: 28, fontSize: 12, color: dark ? "#cbd5e1" : C.muted });
}

function miniBars(slide, ctx, x, y, labels, values, colors) {
  labels.forEach((name, i) => {
    const yy = y + i * 38;
    ctx.addText(slide, { text: name, x, y: yy, w: 170, h: 18, fontSize: 12, color: C.slate });
    ctx.addShape(slide, { x: x + 175, y: yy + 2, w: 210, h: 12, fill: "#e8edf4", line: noLine(), borderRadius: 6 });
    ctx.addShape(slide, { x: x + 175, y: yy + 2, w: 210 * values[i], h: 12, fill: colors[i], line: noLine(), borderRadius: 6 });
  });
}

async function icon(slide, ctx, name, x, y, color = C.blue) {
  await ctx.addLucideIcon(slide, { icon: name, x, y, w: 28, h: 28, color, strokeWidth: 2.2, alt: `${name} icon` });
}

async function slide01(presentation, ctx) {
  const slide = presentation.slides.add();
  ctx.addShape(slide, { x: 0, y: 0, w: 1280, h: 720, fill: "#f3f6fb", line: noLine() });
  ctx.addShape(slide, { x: 0, y: 0, w: 1280, h: 720, fill: "linear(28deg, #f8fafc 0%, #eef5ff 58%, #eefdf8 100%)", line: noLine() });
  ctx.addShape(slide, { x: 0, y: 0, w: 92, h: 720, fill: C.navy, line: noLine() });
  ctx.addShape(slide, { x: 92, y: 0, w: 9, h: 720, fill: C.blue, line: noLine() });
  ctx.addShape(slide, { x: 101, y: 0, w: 5, h: 720, fill: C.emerald, line: noLine() });
  ctx.addText(slide, { text: "PERSISTIQ", x: 18, y: 580, w: 58, h: 28, fontSize: 13, bold: true, color: C.white, align: "center", typeface: ctx.fonts.title });
  ctx.addShape(slide, { x: 150, y: 70, w: 1035, h: 580, fill: "#ffffff", line: line("#d6e0ee", 1.1), borderRadius: 8 });
  ctx.addShape(slide, { x: 150, y: 70, w: 1035, h: 8, fill: C.blue, line: noLine(), borderRadius: 4 });
  ctx.addText(slide, {
    text: "KLS Gogte Institute of Technology",
    x: 205,
    y: 112,
    w: 920,
    h: 36,
    fontSize: 25,
    bold: true,
    color: C.ink,
    align: "center",
    typeface: ctx.fonts.title,
  });
  ctx.addText(slide, {
    text: "Department of MCA | 2025-26",
    x: 205,
    y: 150,
    w: 920,
    h: 26,
    fontSize: 17,
    color: C.muted,
    align: "center",
  });
  ctx.addShape(slide, { x: 295, y: 205, w: 535, h: 2, fill: "#dbe3ee", line: noLine() });
  ctx.addText(slide, {
    text: "PROJECT PRESENTATION",
    x: 850,
    y: 193,
    w: 230,
    h: 28,
    fontSize: 13,
    bold: true,
    color: C.blue,
    align: "center",
  });
  ctx.addText(slide, {
    text: "PersistIQ An- AI Powered Student Retention Intelligence Platform",
    x: 235,
    y: 255,
    w: 845,
    h: 116,
    fontSize: 38,
    bold: true,
    color: C.ink,
    align: "center",
    typeface: ctx.fonts.title,
  });
  ctx.addText(slide, {
    text: "AI-enabled early warning, explainable risk prediction, and personalized intervention planning for student retention.",
    x: 292,
    y: 388,
    w: 730,
    h: 46,
    fontSize: 17,
    color: C.muted,
    align: "center",
  });
  ctx.addShape(slide, { x: 235, y: 475, w: 460, h: 104, fill: "#f8fbff", line: line("#dbeafe", 1.2), borderRadius: 8 });
  ctx.addShape(slide, { x: 235, y: 475, w: 7, h: 104, fill: C.blue, line: noLine(), borderRadius: 4 });
  ctx.addText(slide, { text: "Presented by", x: 270, y: 494, w: 180, h: 22, fontSize: 14, bold: true, color: C.muted });
  ctx.addText(slide, { text: "Narayan Kadam", x: 270, y: 520, w: 310, h: 30, fontSize: 24, bold: true, color: C.ink });
  ctx.addText(slide, { text: "USN: 2GI24MC047", x: 270, y: 555, w: 250, h: 22, fontSize: 16, color: C.slate });
  ctx.addShape(slide, { x: 730, y: 475, w: 350, h: 104, fill: "#f8fbff", line: line("#d1fae5", 1.2), borderRadius: 8 });
  ctx.addShape(slide, { x: 730, y: 475, w: 7, h: 104, fill: C.emerald, line: noLine(), borderRadius: 4 });
  ctx.addText(slide, { text: "Guide", x: 765, y: 494, w: 160, h: 22, fontSize: 14, bold: true, color: C.muted });
  ctx.addText(slide, { text: "Dr Jayashri Madalgi", x: 765, y: 526, w: 260, h: 30, fontSize: 23, bold: true, color: C.ink });
  ctx.addShape(slide, { x: 295, y: 612, w: 785, h: 2, fill: "#dbe3ee", line: noLine() });
  ctx.addText(slide, { text: "Academic Project Presentation", x: 465, y: 625, w: 445, h: 24, fontSize: 13, color: C.muted, align: "center" });
  return slide;
}

async function slide02(presentation, ctx) {
  const slide = presentation.slides.add();
  bg(slide, ctx);
  title(slide, ctx, "INTRODUCTION", "Student retention needs early, explainable signals", "PersistIQ moves institutions from late manual tracking to proactive AI-supported intervention.");
  const items = [
    ["Students", "Avoid lost time, degree disruption, and missed career opportunities.", "GraduationCap", C.blue],
    ["Educators", "See feature-level risk drivers instead of a black-box score.", "Users", C.emerald],
    ["Institution", "Protect reputation, resources, rankings, and tuition continuity.", "Building2", C.amber],
  ];
  items.forEach(async () => {});
  for (let i = 0; i < items.length; i++) {
    const [h, b, ic, col] = items[i];
    box(slide, ctx, { x: 74 + i * 380, y: 255, w: 320, h: 185, fill: C.white, stroke: "#dbe3ee" });
    await icon(slide, ctx, ic, 102 + i * 380, 284, col);
    ctx.addText(slide, { text: h, x: 104 + i * 380, y: 328, w: 250, h: 28, fontSize: 22, bold: true, color: C.ink });
    ctx.addText(slide, { text: b, x: 104 + i * 380, y: 365, w: 250, h: 62, fontSize: 16, color: C.muted });
  }
  pill(slide, ctx, "Grades", 202, 520, 120, C.blue);
  pill(slide, ctx, "Attendance", 352, 520, 135, C.rose);
  pill(slide, ctx, "Engagement", 520, 520, 145, C.emerald);
  pill(slide, ctx, "AI Advisor", 700, 520, 145, C.amber);
  pill(slide, ctx, "Intervention", 884, 520, 150, C.blue);
  ctx.addText(slide, { text: "Inputs are converted into risk predictions, explanations, and personalized action plans.", x: 246, y: 580, w: 780, h: 32, fontSize: 17, color: C.slate, align: "center" });
  return slide;
}

function slide03(presentation, ctx) {
  const slide = presentation.slides.add();
  bg(slide, ctx);
  title(slide, ctx, "PROBLEM STATEMENT", "Traditional retention systems react after risk becomes visible", "Late indicators and opaque models reduce the time educators have to help students.");
  ctx.addText(slide, { text: "Existing approach", x: 95, y: 260, w: 260, h: 26, fontSize: 18, bold: true, color: C.rose });
  ctx.addText(slide, { text: "PersistIQ approach", x: 760, y: 260, w: 260, h: 26, fontSize: 18, bold: true, color: C.emerald });
  const left = ["Midterm failure appears", "Manual review begins", "Intervention arrives late"];
  const right = ["Early warning signals tracked", "Risk score explained", "Action plan generated"];
  left.forEach((t, i) => box(slide, ctx, { x: 78, y: 310 + i * 82, w: 360, h: 58, fill: "#fff7f7", stroke: "#fecaca", text: t, color: C.ink, size: 17 }));
  right.forEach((t, i) => box(slide, ctx, { x: 742, y: 310 + i * 82, w: 360, h: 58, fill: "#f0fdf4", stroke: "#bbf7d0", text: t, color: C.ink, size: 17 }));
  ctx.addShape(slide, { x: 500, y: 300, w: 160, h: 160, fill: "#ffffff", line: line("#e2e8f0", 1.3), borderRadius: 80 });
  ctx.addText(slide, { text: "Key gap", x: 530, y: 342, w: 100, h: 24, fontSize: 18, bold: true, color: C.ink, align: "center" });
  ctx.addText(slide, { text: "Prediction must be early, trusted, and actionable.", x: 522, y: 380, w: 116, h: 62, fontSize: 15, color: C.muted, align: "center" });
  ctx.addText(slide, { text: "Reactive", x: 215, y: 560, w: 120, h: 24, fontSize: 14, bold: true, color: C.rose, align: "center" });
  ctx.addShape(slide, { x: 345, y: 571, w: 500, h: 3, fill: "#cbd5e1", line: noLine() });
  ctx.addText(slide, { text: "Proactive", x: 850, y: 560, w: 120, h: 24, fontSize: 14, bold: true, color: C.emerald, align: "center" });
  return slide;
}

async function slide04(presentation, ctx) {
  const slide = presentation.slides.add();
  bg(slide, ctx);
  title(slide, ctx, "OBJECTIVES", "Build a retention intelligence platform, not just a predictor", "The project objectives connect prediction, transparency, action, and secure access.");
  const pillars = [
    ["Predict", "Identify High, Medium, and Low dropout risk using historical and live academic metrics.", "Gauge", C.blue],
    ["Explain", "Use XAI-style feature attribution so educators know why a student is flagged.", "Search", C.emerald],
    ["Intervene", "Generate personalized AI Advisor recommendations and intervention plans.", "Lightbulb", C.amber],
    ["Secure", "Apply authentication, RBAC, approval gates, JWT validation, and Supabase RLS.", "ShieldCheck", C.rose],
  ];
  for (let i = 0; i < pillars.length; i++) {
    const [h, b, ic, col] = pillars[i];
    const x = 80 + i * 292;
    ctx.addShape(slide, { x, y: 260, w: 238, h: 270, fill: C.white, line: line("#dbe3ee", 1.2), borderRadius: 8 });
    ctx.addShape(slide, { x: x + 22, y: 286, w: 50, h: 50, fill: `${col}22`, line: noLine(), borderRadius: 8 });
    await icon(slide, ctx, ic, x + 34, 298, col);
    ctx.addText(slide, { text: h, x: x + 24, y: 365, w: 180, h: 30, fontSize: 25, bold: true, color: C.ink });
    ctx.addText(slide, { text: b, x: x + 24, y: 410, w: 190, h: 92, fontSize: 16, color: C.muted });
  }
  return slide;
}

function slide05(presentation, ctx) {
  const slide = presentation.slides.add();
  bg(slide, ctx);
  title(slide, ctx, "SYSTEM ARCHITECTURE", "A three-tier platform with ML and explainable advisory services", "React dashboards call FastAPI services, which coordinate model inference, persistence, security, and AI assistance.");
  const lanes = [
    ["Users", 78, "#eff6ff", C.blue, ["Admin", "Teacher", "Student"]],
    ["Frontend", 288, "#f0f9ff", C.cyan, ["React + Vite", "TypeScript", "Tailwind UI", "Charts"]],
    ["Backend", 505, "#fff7ed", C.amber, ["FastAPI", "Pydantic", "JWT guards", "Routers"]],
    ["AI / ML", 722, "#f0fdf4", C.emerald, ["Scikit-learn", "Gradient Boosting", "XAI drivers", "AI Advisor"]],
    ["Data", 940, "#fff1f2", C.rose, ["Supabase Auth", "PostgreSQL", "RLS policies", "Audit logs"]],
  ];
  lanes.forEach(([name, x, fill, col, rows]) => {
    ctx.addShape(slide, { x, y: 258, w: 170, h: 350, fill, line: line(col, 1.5), borderRadius: 8 });
    ctx.addText(slide, { text: name, x: x + 18, y: 278, w: 130, h: 26, fontSize: 20, bold: true, color: col, align: "center" });
    rows.forEach((r, i) => box(slide, ctx, { x: x + 20, y: 330 + i * 58, w: 130, h: 38, fill: C.white, stroke: "#dce5ef", text: r, size: 13, bold: true, color: C.slate }));
  });
  for (let i = 0; i < 4; i++) {
    ctx.addShape(slide, { x: 250 + i * 217, y: 430, w: 42, h: 3, fill: C.slate, line: noLine() });
    ctx.addShape(slide, { x: 284 + i * 217, y: 423, w: 12, h: 17, fill: C.slate, line: noLine() });
  }
  ctx.addText(slide, { text: "HTTPS API calls, validated payloads, model inference, secured persistence", x: 270, y: 636, w: 750, h: 22, fontSize: 15, color: C.muted, align: "center" });
  return slide;
}

function slide06(presentation, ctx) {
  const slide = presentation.slides.add();
  bg(slide, ctx);
  title(slide, ctx, "AI PREDICTION WORKFLOW", "The ML pipeline turns student metrics into explainable intervention signals", "The repository implements Logistic Regression, Random Forest, and Gradient Boosting, selecting the best model by AUC.");
  const steps = [
    ["Student metrics", "Attendance, exam score, assignments, participation, absences, failed subjects, study hours"],
    ["Feature engineering", "Engagement score plus low-attendance, failing-grade, and disengaged flags"],
    ["Model selection", "Logistic Regression, Random Forest, Gradient Boosting; best model selected by AUC"],
    ["Risk output", "Dropout probability, risk badge, confidence, and intervention suggestions"],
  ];
  steps.forEach((s, i) => {
    const x = 72 + i * 292;
    box(slide, ctx, { x, y: 270, w: 245, h: 142, fill: C.white, stroke: i === 2 ? C.emerald : "#dbe3ee" });
    ctx.addText(slide, { text: String(i + 1).padStart(2, "0"), x: x + 18, y: 288, w: 42, h: 24, fontSize: 15, bold: true, color: [C.blue, C.cyan, C.emerald, C.amber][i] });
    ctx.addText(slide, { text: s[0], x: x + 18, y: 322, w: 200, h: 28, fontSize: 21, bold: true, color: C.ink });
    ctx.addText(slide, { text: s[1], x: x + 18, y: 364, w: 200, h: 56, fontSize: 13.5, color: C.muted });
    if (i < 3) ctx.addShape(slide, { x: x + 250, y: 338, w: 38, h: 3, fill: C.slate, line: noLine() });
  });
  box(slide, ctx, { x: 96, y: 500, w: 475, h: 110, fill: "#ffffff", stroke: "#dbe3ee" });
  ctx.addText(slide, { text: "Top risk-driver view", x: 122, y: 522, w: 250, h: 24, fontSize: 18, bold: true, color: C.ink });
  miniBars(slide, ctx, 122, 560, ["Attendance rate", "Study hours", "Assignment completion"], [0.86, 0.68, 0.52], [C.rose, C.amber, C.blue]);
  box(slide, ctx, { x: 650, y: 500, w: 385, h: 110, fill: "#f0fdf4", stroke: "#bbf7d0", text: "XAI converts model output into educator trust: the score is paired with concrete factors that explain why support is needed.", size: 17, color: C.ink });
  return slide;
}

async function slide07(presentation, ctx) {
  const slide = presentation.slides.add();
  bg(slide, ctx);
  title(slide, ctx, "CORE MODULES", "Role-based dashboards keep each user focused on the right action", "Admin, Teacher, and Student experiences are separated through authentication, approval, RBAC, and protected routes.");
  const roles = [
    ["Admin", "Approvals, cohort analytics, bulk upload, alerts, audit logs", "UserCog", C.blue],
    ["Teacher", "Student details, risk review, intervention tracking, reports", "ClipboardList", C.emerald],
    ["Student", "Personal academic standing, risk predictor, AI advisor", "UserRound", C.amber],
  ];
  for (let i = 0; i < roles.length; i++) {
    const [r, d, ic, col] = roles[i];
    const y = 258 + i * 145;
    ctx.addShape(slide, { x: 80, y, w: 245, h: 96, fill: C.white, line: line(col, 1.4), borderRadius: 8 });
    await icon(slide, ctx, ic, 108, y + 28, col);
    ctx.addText(slide, { text: r, x: 152, y: y + 20, w: 135, h: 24, fontSize: 21, bold: true, color: C.ink });
    ctx.addText(slide, { text: d, x: 152, y: y + 50, w: 170, h: 36, fontSize: 12.5, color: C.muted });
  }
  const modules = [
    ["Analytics", "Risk distribution, trend charts, cohort overview"],
    ["Prediction", "Single and batch ML inference"],
    ["XAI Panel", "Feature-level drivers and explanation"],
    ["AI Advisor", "Personalized intervention recommendations"],
    ["Reports", "CSV/PDF student and cohort reports"],
    ["Security", "JWT, RBAC, RLS, approval gate"],
  ];
  modules.forEach((m, i) => {
    const x = 455 + (i % 3) * 235;
    const y = 276 + Math.floor(i / 3) * 170;
    box(slide, ctx, { x, y, w: 190, h: 110, fill: "#ffffff", stroke: "#dbe3ee" });
    ctx.addText(slide, { text: m[0], x: x + 18, y: y + 20, w: 150, h: 24, fontSize: 18, bold: true, color: C.ink });
    ctx.addText(slide, { text: m[1], x: x + 18, y: y + 52, w: 150, h: 42, fontSize: 12.5, color: C.muted });
  });
  return slide;
}

function slide08(presentation, ctx) {
  const slide = presentation.slides.add();
  bg(slide, ctx);
  title(slide, ctx, "TESTING AND VALIDATION", "The project validates API behavior, workflows, integrations, and security boundaries", "Evidence from the report covers unit, functional, integration, and verification testing.");
  const tests = [
    ["Unit", "Login, batch limit, AI heuristics, pending students API", "Postman, Python console, Browser DevTools"],
    ["Functional", "Onboarding, batch prediction, AI advisor, admin deletion", "Manual browser testing"],
    ["Integration", "React to Supabase Auth, FastAPI to DB, ML to predictions", "Postman, Supabase Dashboard"],
    ["Verification", "Schema, privacy, session security, known test dataset", "Supabase, DevTools, Python"],
  ];
  tests.forEach((t, i) => {
    const y = 260 + i * 82;
    ctx.addText(slide, { text: t[0], x: 86, y: y + 12, w: 120, h: 26, fontSize: 19, bold: true, color: [C.blue, C.emerald, C.amber, C.rose][i] });
    ctx.addShape(slide, { x: 220, y, w: 850, h: 58, fill: C.white, line: line("#dbe3ee", 1.1), borderRadius: 8 });
    ctx.addText(slide, { text: t[1], x: 245, y: y + 12, w: 465, h: 22, fontSize: 15.5, bold: true, color: C.ink });
    ctx.addText(slide, { text: t[2], x: 735, y: y + 12, w: 300, h: 22, fontSize: 14, color: C.muted });
  });
  metric(slide, ctx, "91.2%", "Prediction accuracy shown in dashboard", 120, 620, C.emerald);
  metric(slide, ctx, "401/403", "Protected route rejection behavior", 390, 620, C.rose);
  metric(slide, ctx, "4", "Testing layers documented", 665, 620, C.blue);
  return slide;
}

function slide09(presentation, ctx) {
  const slide = presentation.slides.add();
  bg(slide, ctx);
  title(slide, ctx, "FUTURE SCOPE", "The roadmap expands automation, intelligence, accessibility, and scale", "Future enhancements turn PersistIQ from a strong project platform into an institution-wide retention operating system.");
  const lanes = [
    ["Automation", "Trigger counselor appointments, triage support levels"],
    ["Advanced AI", "LSTM/time-series models, NLP on teacher notes and feedback"],
    ["Reporting", "Predictive cohort dashboards, custom exportable reports"],
    ["Mobile", "React Native apps, push notifications, offline sync"],
    ["Integration", "LMS, SIS, Power BI/Tableau, e-sign approvals"],
    ["Security & Scale", "Field encryption, granular RBAC, audit trails, Docker/Kubernetes"],
  ];
  lanes.forEach((l, i) => {
    const x = 92 + (i % 3) * 365;
    const y = 260 + Math.floor(i / 3) * 170;
    const col = [C.blue, C.emerald, C.amber, C.cyan, C.rose, C.slate][i];
    ctx.addShape(slide, { x, y, w: 300, h: 116, fill: C.white, line: line("#dbe3ee", 1.1), borderRadius: 8 });
    ctx.addShape(slide, { x, y, w: 8, h: 116, fill: col, line: noLine(), borderRadius: 4 });
    ctx.addText(slide, { text: l[0], x: x + 28, y: y + 22, w: 245, h: 26, fontSize: 21, bold: true, color: C.ink });
    ctx.addText(slide, { text: l[1], x: x + 28, y: y + 58, w: 235, h: 44, fontSize: 14, color: C.muted });
  });
  return slide;
}

function slide10(presentation, ctx) {
  const slide = presentation.slides.add();
  bg(slide, ctx, true);
  ctx.addShape(slide, { x: 0, y: 0, w: 1280, h: 720, fill: "linear(45deg, #0f172a 0%, #1e3a8a 60%, #064e3b 100%)", line: noLine() });
  label(slide, ctx, "CONCLUSION", 70, 58, 260, C.cyan);
  ctx.addText(slide, { text: "PersistIQ creates a predictive safety net for student success.", x: 72, y: 122, w: 835, h: 108, fontSize: 44, bold: true, color: C.white, typeface: ctx.fonts.title });
  ctx.addText(slide, { text: "The project combines React dashboards, FastAPI services, Supabase security, Scikit-learn models, XAI-style explanations, and AI Advisor recommendations into one practical retention platform.", x: 76, y: 250, w: 760, h: 92, fontSize: 21, color: "#dbeafe" });
  const summary = [
    ["Earlier detection", "Risk is flagged before failure becomes permanent."],
    ["Trusted decisions", "Predictions are explained through visible drivers."],
    ["Actionable support", "Educators receive intervention-ready recommendations."],
    ["Secure delivery", "RBAC, JWT validation, and RLS protect student records."],
  ];
  summary.forEach((s, i) => {
    const x = 82 + (i % 2) * 445;
    const y = 420 + Math.floor(i / 2) * 95;
    ctx.addShape(slide, { x, y, w: 365, h: 70, fill: "#ffffff14", line: line("#ffffff33", 1), borderRadius: 8 });
    ctx.addText(slide, { text: s[0], x: x + 20, y: y + 13, w: 280, h: 22, fontSize: 18, bold: true, color: C.white });
    ctx.addText(slide, { text: s[1], x: x + 20, y: y + 39, w: 315, h: 18, fontSize: 13, color: "#cbd5e1" });
  });
  ctx.addText(slide, { text: "From dropout prediction to retention action", x: 820, y: 610, w: 340, h: 26, fontSize: 18, bold: true, color: C.cyan, align: "right" });
  return slide;
}

export async function buildSlide(presentation, ctx, number) {
  const map = { 1: slide01, 2: slide02, 3: slide03, 4: slide04, 5: slide05, 6: slide06, 7: slide07, 8: slide08, 9: slide09, 10: slide10 };
  return map[number](presentation, ctx);
}
