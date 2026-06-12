const C = {
  navy: "#112543",
  navy2: "#102238",
  teal: "#0f6b7e",
  cyan: "#13c9e7",
  white: "#ffffff",
  soft: "#dbeafe",
  muted: "#a9c2d8",
  line: "#c7d7e4",
  emerald: "#35d89b",
  amber: "#fbbf24",
  rose: "#fb7185",
  blue: "#60a5fa",
};

function noLine() {
  return { style: "solid", fill: "#00000000", width: 0 };
}

function line(color = "#ffffff66", width = 1) {
  return { style: "solid", fill: color, width };
}

function bg(slide, ctx) {
  ctx.addShape(slide, { x: 0, y: 0, w: ctx.W, h: ctx.H, fill: "linear(32deg, #112543 0%, #10294f 52%, #0f6b7e 100%)", line: noLine() });
  ctx.addShape(slide, { x: 0, y: 668, w: ctx.W, h: 8, fill: "#ffffff55", line: noLine() });
}

function marker(slide, ctx, text, x = 72, y = 50) {
  ctx.addShape(slide, { x, y: y + 5, w: 16, h: 16, fill: C.cyan, line: noLine() });
  ctx.addText(slide, { text, x: x + 30, y, w: 720, h: 28, fontSize: 15, bold: true, color: C.cyan, typeface: ctx.fonts.title });
}

function heading(slide, ctx, section, title, sub = "") {
  bg(slide, ctx);
  marker(slide, ctx, section);
  ctx.addText(slide, { text: title, x: 72, y: 96, w: 910, h: 86, fontSize: 36, bold: true, color: C.white, typeface: ctx.fonts.title });
  if (sub) ctx.addText(slide, { text: sub, x: 74, y: 178, w: 775, h: 46, fontSize: 17, color: C.soft });
}

function card(slide, ctx, x, y, w, h, title, body, color = C.cyan) {
  ctx.addShape(slide, { x, y, w, h, fill: "#ffffff12", line: line("#ffffff2f", 1), borderRadius: 6 });
  ctx.addShape(slide, { x, y, w: 7, h, fill: color, line: noLine(), borderRadius: 3 });
  ctx.addText(slide, { text: title, x: x + 22, y: y + 18, w: w - 38, h: 28, fontSize: 19, bold: true, color: C.white });
  ctx.addText(slide, { text: body, x: x + 22, y: y + 52, w: w - 38, h: h - 64, fontSize: 13.5, color: C.soft });
}

function node(slide, ctx, x, y, w, h, title, body, color = C.cyan) {
  ctx.addShape(slide, { x, y, w, h, fill: "#ffffff", line: line("#ffffff", 0), borderRadius: 6 });
  ctx.addShape(slide, { x, y, w, h: 7, fill: color, line: noLine(), borderRadius: 3 });
  ctx.addText(slide, { text: title, x: x + 14, y: y + 18, w: w - 28, h: 24, fontSize: 15.5, bold: true, color: C.navy });
  ctx.addText(slide, { text: body, x: x + 14, y: y + 45, w: w - 28, h: h - 52, fontSize: 11.5, color: "#41556d" });
}

function arrow(slide, ctx, x, y, w, color = "#ffffff88") {
  ctx.addShape(slide, { x, y, w, h: 2, fill: color, line: noLine() });
  ctx.addShape(slide, { x: x + w - 8, y: y - 6, w: 13, h: 13, fill: color, line: noLine() });
}

async function icon(slide, ctx, name, x, y, color = C.cyan) {
  await ctx.addLucideIcon(slide, { icon: name, x, y, w: 28, h: 28, color, strokeWidth: 2.2, alt: `${name} icon` });
}

function footer(slide, ctx, n) {
  ctx.addText(slide, { text: `PersistIQ | ${String(n).padStart(2, "0")}`, x: 1030, y: 626, w: 180, h: 26, fontSize: 12, color: "#ffffffaa", align: "right" });
}

async function slide01(presentation, ctx) {
  const slide = presentation.slides.add();
  bg(slide, ctx);
  ctx.addText(slide, { text: "PersistIQ", x: 72, y: 45, w: 410, h: 82, fontSize: 62, bold: true, color: C.white, typeface: ctx.fonts.title });
  marker(slide, ctx, "AI POWERED STUDENT RETENTION INTELLIGENCE PLATFORM", 230, 156);
  ctx.addText(slide, {
    text: "An explainable early-warning system for identifying at-risk students and turning predictions into intervention plans.",
    x: 72,
    y: 335,
    w: 600,
    h: 92,
    fontSize: 23,
    color: C.soft,
  });
  ctx.addShape(slide, { x: 908, y: 582, w: 412, h: 2, fill: C.line, line: noLine() });
  ctx.addText(slide, { text: "Narayan Kadam\nUSN : 2GI24MC047", x: 996, y: 606, w: 250, h: 58, fontSize: 22, color: C.white });
  return slide;
}

function slide02(presentation, ctx) {
  const slide = presentation.slides.add();
  bg(slide, ctx);
  marker(slide, ctx, "TABLE OF CONTENTS");
  ctx.addText(slide, { text: "Presentation Flow", x: 72, y: 104, w: 560, h: 56, fontSize: 42, bold: true, color: C.white, typeface: ctx.fonts.title });
  const items = [
    "Introduction",
    "Problem Statement",
    "Objectives",
    "System Architecture",
    "AI Prediction Workflow",
    "Core Modules",
    "Testing and Validation",
    "Future Scope",
    "Conclusion",
  ];
  items.forEach((item, i) => {
    const col = i < 5 ? 0 : 1;
    const row = col === 0 ? i : i - 5;
    const x = col === 0 ? 105 : 655;
    const y = 215 + row * 78;
    ctx.addText(slide, { text: String(i + 1).padStart(2, "0"), x, y, w: 52, h: 32, fontSize: 21, bold: true, color: C.cyan });
    ctx.addShape(slide, { x: x + 70, y: y + 16, w: 295, h: 1.5, fill: "#ffffff44", line: noLine() });
    ctx.addText(slide, { text: item, x: x + 385, y: y - 3, w: 260, h: 34, fontSize: 21, color: C.white });
  });
  footer(slide, ctx, 2);
  return slide;
}

async function slide03(presentation, ctx) {
  const slide = presentation.slides.add();
  heading(slide, ctx, "INTRODUCTION", "Student retention needs early, explainable signals", "PersistIQ moves institutions from late manual tracking to proactive AI-supported intervention.");
  const items = [
    ["Students", "Avoid lost time, degree disruption, and missed career opportunities.", "GraduationCap", C.blue],
    ["Educators", "See feature-level risk drivers instead of a black-box score.", "Users", C.emerald],
    ["Institution", "Protect reputation, resources, rankings, and tuition continuity.", "Building2", C.amber],
  ];
  for (let i = 0; i < items.length; i++) {
    const [h, b, ic, col] = items[i];
    card(slide, ctx, 72 + i * 382, 278, 310, 176, h, b, col);
    await icon(slide, ctx, ic, 98 + i * 382, 470, col);
  }
  ctx.addShape(slide, { x: 210, y: 548, w: 865, h: 2, fill: "#ffffff75", line: noLine() });
  ctx.addText(slide, { text: "Grades -> Attendance -> Engagement -> AI Advisor -> Intervention", x: 235, y: 568, w: 820, h: 28, fontSize: 20, bold: true, color: C.cyan, align: "center" });
  footer(slide, ctx, 3);
  return slide;
}

function slide04(presentation, ctx) {
  const slide = presentation.slides.add();
  heading(slide, ctx, "PROBLEM STATEMENT", "Traditional retention systems react after risk becomes visible", "Late indicators and opaque models reduce the time educators have to help students.");
  const left = ["Midterm failure appears", "Manual review begins", "Intervention arrives late"];
  const right = ["Early warning signals tracked", "Risk score explained", "Action plan generated"];
  ctx.addText(slide, { text: "Existing approach", x: 95, y: 270, w: 240, h: 28, fontSize: 18, bold: true, color: C.rose });
  ctx.addText(slide, { text: "PersistIQ approach", x: 810, y: 270, w: 240, h: 28, fontSize: 18, bold: true, color: C.emerald });
  left.forEach((t, i) => node(slide, ctx, 72, 320 + i * 82, 355, 52, t, "", C.rose));
  right.forEach((t, i) => node(slide, ctx, 780, 320 + i * 82, 355, 52, t, "", C.emerald));
  ctx.addShape(slide, { x: 520, y: 330, w: 150, h: 150, fill: "#ffffff14", line: line("#ffffff40", 1), borderRadius: 75 });
  ctx.addText(slide, { text: "Key gap", x: 548, y: 374, w: 94, h: 24, fontSize: 19, bold: true, color: C.white, align: "center" });
  ctx.addText(slide, { text: "Prediction must be early, trusted, and actionable.", x: 543, y: 407, w: 105, h: 58, fontSize: 13, color: C.soft, align: "center" });
  footer(slide, ctx, 4);
  return slide;
}

async function slide05(presentation, ctx) {
  const slide = presentation.slides.add();
  heading(slide, ctx, "OBJECTIVES", "Build a retention intelligence platform, not just a predictor", "The objectives connect prediction, transparency, action, and secure access.");
  const pillars = [
    ["Predict", "Identify High, Medium, and Low dropout risk using student academic metrics.", "Gauge", C.blue],
    ["Explain", "Use XAI-style feature attribution so educators know why a student is flagged.", "Search", C.emerald],
    ["Intervene", "Generate personalized AI Advisor recommendations and action plans.", "Lightbulb", C.amber],
    ["Secure", "Apply authentication, RBAC, approval gates, JWT validation, and Supabase RLS.", "ShieldCheck", C.rose],
  ];
  for (let i = 0; i < pillars.length; i++) {
    const [h, b, ic, col] = pillars[i];
    card(slide, ctx, 72 + i * 292, 285, 235, 230, h, b, col);
    await icon(slide, ctx, ic, 95 + i * 292, 532, col);
  }
  footer(slide, ctx, 5);
  return slide;
}

function slide06(presentation, ctx) {
  const slide = presentation.slides.add();
  heading(slide, ctx, "SYSTEM ARCHITECTURE", "A three-tier platform with ML and explainable advisory services", "React dashboards call FastAPI services that coordinate inference, persistence, security, and AI assistance.");
  const lanes = [
    ["Users", "Admin\nTeacher\nStudent", C.blue],
    ["Frontend", "React + Vite\nTypeScript\nTailwind\nCharts", C.cyan],
    ["Backend", "FastAPI\nPydantic\nJWT guards\nRouters", C.amber],
    ["AI / ML", "Scikit-learn\nGradient Boosting\nXAI drivers\nAI Advisor", C.emerald],
    ["Data", "Supabase Auth\nPostgreSQL\nRLS policies\nAudit logs", C.rose],
  ];
  lanes.forEach((l, i) => {
    const x = 70 + i * 235;
    node(slide, ctx, x, 300, 180, 190, l[0], l[1], l[2]);
    if (i < 4) arrow(slide, ctx, x + 190, 392, 45);
  });
  ctx.addText(slide, { text: "HTTPS API calls, validated payloads, model inference, secured persistence", x: 248, y: 555, w: 780, h: 28, fontSize: 18, color: C.soft, align: "center" });
  footer(slide, ctx, 6);
  return slide;
}

function slide07(presentation, ctx) {
  const slide = presentation.slides.add();
  heading(slide, ctx, "AI PREDICTION WORKFLOW", "The ML pipeline turns student metrics into explainable intervention signals", "The repository implements Logistic Regression, Random Forest, and Gradient Boosting, selecting the best model by AUC.");
  const steps = [
    ["Student Metrics", "Attendance, exam score, assignments, participation, absences, failed subjects, study hours"],
    ["Feature Engineering", "Engagement score plus low-attendance, failing-grade, and disengaged flags"],
    ["Model Selection", "Logistic Regression, Random Forest, Gradient Boosting; best by AUC"],
    ["Risk Output", "Dropout probability, risk badge, confidence, and intervention suggestions"],
  ];
  steps.forEach((s, i) => {
    const x = 72 + i * 292;
    node(slide, ctx, x, 295, 235, 145, s[0], s[1], [C.blue, C.cyan, C.emerald, C.amber][i]);
    if (i < 3) arrow(slide, ctx, x + 243, 365, 42);
  });
  card(slide, ctx, 160, 505, 420, 92, "Top risk drivers", "Attendance rate, study hours, and assignment completion are translated into visible explanation cues.", C.rose);
  card(slide, ctx, 680, 505, 390, 92, "Educator trust", "XAI turns a probability score into a reasoned support decision.", C.emerald);
  footer(slide, ctx, 7);
  return slide;
}

async function slide08(presentation, ctx) {
  const slide = presentation.slides.add();
  heading(slide, ctx, "CORE MODULES", "Role-based dashboards keep each user focused on the right action", "Admin, Teacher, and Student experiences are separated through authentication, approval, RBAC, and protected routes.");
  const roles = [
    ["Admin", "Approvals, cohort analytics, bulk upload, alerts, audit logs", "UserCog", C.blue],
    ["Teacher", "Student details, risk review, intervention tracking, reports", "ClipboardList", C.emerald],
    ["Student", "Personal academic standing, risk predictor, AI advisor", "UserRound", C.amber],
  ];
  for (let i = 0; i < roles.length; i++) {
    card(slide, ctx, 75, 265 + i * 112, 330, 82, roles[i][0], roles[i][1], roles[i][3]);
    await icon(slide, ctx, roles[i][2], 365, 291 + i * 112, roles[i][3]);
  }
  const modules = ["Analytics", "Prediction", "XAI Panel", "AI Advisor", "Reports", "Security"];
  modules.forEach((m, i) => node(slide, ctx, 520 + (i % 3) * 210, 275 + Math.floor(i / 3) * 150, 160, 90, m, i === 5 ? "JWT, RBAC, RLS" : "Project feature module", [C.cyan, C.blue, C.emerald, C.amber, C.rose, C.soft][i]));
  footer(slide, ctx, 8);
  return slide;
}

function slide09(presentation, ctx) {
  const slide = presentation.slides.add();
  heading(slide, ctx, "TESTING AND VALIDATION", "The project validates API behavior, workflows, integrations, and security boundaries", "Evidence from the report covers unit, functional, integration, and verification testing.");
  const rows = [
    ["Unit", "Login, batch limit, AI heuristics, pending students API", "Postman, Python, DevTools"],
    ["Functional", "Onboarding, batch prediction, AI advisor, admin deletion", "Manual browser testing"],
    ["Integration", "React to Supabase Auth, FastAPI to DB, ML to predictions", "Postman, Supabase"],
    ["Verification", "Schema, privacy, session security, known test dataset", "Supabase, Python"],
  ];
  rows.forEach((r, i) => {
    const y = 265 + i * 76;
    ctx.addText(slide, { text: r[0], x: 95, y: y + 13, w: 130, h: 25, fontSize: 18, bold: true, color: [C.blue, C.emerald, C.amber, C.rose][i] });
    node(slide, ctx, 260, y, 790, 54, r[1], r[2], [C.blue, C.emerald, C.amber, C.rose][i]);
  });
  ctx.addText(slide, { text: "91.2%", x: 175, y: 604, w: 100, h: 34, fontSize: 31, bold: true, color: C.emerald });
  ctx.addText(slide, { text: "Prediction accuracy shown in dashboard", x: 290, y: 615, w: 300, h: 22, fontSize: 14, color: C.soft });
  ctx.addText(slide, { text: "4 testing layers documented", x: 760, y: 615, w: 260, h: 22, fontSize: 14, color: C.cyan });
  footer(slide, ctx, 9);
  return slide;
}

function slide10(presentation, ctx) {
  const slide = presentation.slides.add();
  heading(slide, ctx, "FUTURE SCOPE", "The roadmap expands automation, intelligence, accessibility, and scale", "Future enhancements turn PersistIQ into an institution-wide retention operating system.");
  const lanes = [
    ["Automation", "Trigger counselor appointments and triage support levels"],
    ["Advanced AI", "LSTM/time-series models and NLP on teacher notes"],
    ["Reporting", "Predictive cohort dashboards and custom reports"],
    ["Mobile", "React Native apps, push notifications, offline sync"],
    ["Integration", "LMS, SIS, BI tools, and e-sign approvals"],
    ["Security & Scale", "Field encryption, granular RBAC, Docker/Kubernetes"],
  ];
  lanes.forEach((l, i) => card(slide, ctx, 80 + (i % 3) * 365, 275 + Math.floor(i / 3) * 145, 300, 95, l[0], l[1], [C.blue, C.emerald, C.amber, C.cyan, C.rose, C.soft][i]));
  footer(slide, ctx, 10);
  return slide;
}

function slide11(presentation, ctx) {
  const slide = presentation.slides.add();
  bg(slide, ctx);
  marker(slide, ctx, "CONCLUSION");
  ctx.addText(slide, { text: "PersistIQ creates a predictive safety net for student success.", x: 72, y: 115, w: 820, h: 110, fontSize: 42, bold: true, color: C.white, typeface: ctx.fonts.title });
  ctx.addText(slide, { text: "The project combines React dashboards, FastAPI services, Supabase security, Scikit-learn models, XAI-style explanations, and AI Advisor recommendations into one practical retention platform.", x: 75, y: 260, w: 760, h: 84, fontSize: 21, color: C.soft });
  const items = [
    ["Earlier detection", "Risk is flagged before failure becomes permanent."],
    ["Trusted decisions", "Predictions are explained through visible drivers."],
    ["Actionable support", "Educators receive intervention-ready recommendations."],
    ["Secure delivery", "RBAC, JWT validation, and RLS protect student records."],
  ];
  items.forEach((s, i) => card(slide, ctx, 75 + (i % 2) * 450, 420 + Math.floor(i / 2) * 92, 365, 70, s[0], s[1], [C.blue, C.emerald, C.amber, C.rose][i]));
  ctx.addShape(slide, { x: 900, y: 590, w: 330, h: 2, fill: C.line, line: noLine() });
  ctx.addText(slide, { text: "From dropout prediction to retention action", x: 860, y: 610, w: 380, h: 26, fontSize: 18, bold: true, color: C.cyan, align: "right" });
  footer(slide, ctx, 11);
  return slide;
}

export async function buildSlide(presentation, ctx, number) {
  const map = { 1: slide01, 2: slide02, 3: slide03, 4: slide04, 5: slide05, 6: slide06, 7: slide07, 8: slide08, 9: slide09, 10: slide10, 11: slide11 };
  return map[number](presentation, ctx);
}
