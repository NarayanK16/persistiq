import { bg, footer, label, miniMetric, chip, C } from "./common.mjs";
export async function slide01(presentation, ctx) {
  const slide = presentation.slides.add(); bg(slide, ctx);
  label(slide, ctx, "INTERNSHIP PRESENTATION", 58, 38, 360, 26, { size: 14, color: C.blue, bold: true });
  label(slide, ctx, "AI-Powered Career Intelligence Platform", 58, 126, 780, 118, { size: 50, color: C.ink, bold: true, typeface: "Aptos Display" });
  label(slide, ctx, "Based on internship work at KronoTech Labs, Belagavi", 62, 262, 560, 30, { size: 20, color: C.muted });
  label(slide, ctx, "The internship transformed classroom data-science concepts into six practical modules: prediction, segmentation, ranking, career guidance, explainability, and adaptive coaching.", 62, 320, 720, 74, { size: 21, color: C.ink });
  miniMetric(slide, ctx, "6", "major AI modules", "from dropout risk to career coach", 846, 118, 260, C.blue);
  miniMetric(slide, ctx, "8", "week implementation cycle", "planning, API, testing, dashboard review", 846, 236, 260, C.sky);
  miniMetric(slide, ctx, "5000", "synthetic candidates", "used for segmentation and ranking", 846, 354, 260, C.teal);
  chip(slide, ctx, "Python", 62, 476, 88, C.blue); chip(slide, ctx, "Scikit-learn", 166, 476, 120, C.sky); chip(slide, ctx, "FastAPI", 302, 476, 96, C.teal); chip(slide, ctx, "React dashboards", 414, 476, 150, C.blue);
  footer(slide, ctx, 1); return slide;
}
