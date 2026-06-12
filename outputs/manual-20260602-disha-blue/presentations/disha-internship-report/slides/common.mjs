export const C = {
  bg: "#FFFFFF",
  band: "#EFF6FF",
  paper: "#F8FAFC",
  white: "#FFFFFF",
  ink: "#0F172A",
  muted: "#475569",
  line: "#CBD5E1",
  faint: "#E2E8F0",
  blue: "#1D4ED8",
  blue2: "#2563EB",
  sky: "#0EA5E9",
  teal: "#14B8A6",
  amber: "#F59E0B",
  green: "#22C55E",
  red: "#EF4444",
  violet: "#7C3AED",
};

export const AS = "F:/persistiq_v2/outputs/manual-20260602-disha-blue/presentations/disha-internship-report/assets/pdf-images";

export function bg(slide, ctx) {
  ctx.addShape(slide, { left: 0, top: 0, width: 1280, height: 720, fill: C.bg, line: ctx.line() });
  ctx.addShape(slide, { left: 0, top: 0, width: 1280, height: 76, fill: C.band, line: ctx.line() });
  ctx.addShape(slide, { left: 0, top: 76, width: 1280, height: 2, fill: "#BFDBFE", line: ctx.line() });
}

export function footer(slide, ctx, n) {
  ctx.addShape(slide, { left: 0, top: 660, width: 1280, height: 1, fill: "#DBEAFE", line: ctx.line() });
  ctx.addText(slide, {
    left: 54, top: 676, width: 760, height: 20,
    text: "Source: DishaInternshipReport.pdf | KronoTech Labs internship report",
    fontSize: 10, color: "#64748B",
  });
  ctx.addText(slide, {
    left: 1160, top: 674, width: 66, height: 22,
    text: String(n).padStart(2, "0"),
    fontSize: 12, color: C.blue, align: "right", bold: true,
  });
}

export function title(slide, ctx, kicker, claim, n) {
  ctx.addShape(slide, { left: 54, top: 34, width: 7, height: 24, fill: C.blue, line: ctx.line(), name: `kicker-${n}-marker` });
  ctx.addText(slide, {
    left: 72, top: 30, width: 310, height: 32,
    text: kicker.toUpperCase(), fontSize: 13, color: C.blue, bold: true, name: `kicker-${n}-label`,
    valign: "middle",
  });
  ctx.addText(slide, {
    left: 54, top: 96, width: 960, height: 86,
    text: claim, fontSize: 34, color: C.ink, bold: true, typeface: "Aptos Display",
  });
}

export function panel(slide, ctx, x, y, w, h, fill = C.white) {
  return ctx.addShape(slide, { left: x, top: y, width: w, height: h, fill, line: { style: "solid", fill: "#D7E3F4", width: 1 } });
}

export function label(slide, ctx, text, x, y, w, h, opts = {}) {
  return ctx.addText(slide, {
    left: x, top: y, width: w, height: h,
    text, fontSize: opts.size ?? 18, color: opts.color ?? C.ink, bold: opts.bold ?? false,
    typeface: opts.typeface, align: opts.align ?? "left", valign: opts.valign ?? "top",
    fill: opts.fill ?? "#00000000", line: opts.line ?? ctx.line(),
    insets: opts.insets ?? { left: 0, right: 0, top: 0, bottom: 0 },
  });
}

export function chip(slide, ctx, text, x, y, w, color = C.blue) {
  ctx.addShape(slide, { left: x, top: y, width: w, height: 28, fill: color, line: ctx.line() });
  label(slide, ctx, text, x + 8, y + 5, w - 16, 18, { size: 11, color: C.white, bold: true, align: "center" });
}

export function miniMetric(slide, ctx, value, labelText, note, x, y, w, accent = C.blue) {
  ctx.addShape(slide, { left: x, top: y, width: w, height: 92, fill: C.white, line: { style: "solid", fill: "#D7E3F4", width: 1 } });
  ctx.addShape(slide, { left: x, top: y, width: 7, height: 92, fill: accent, line: ctx.line() });
  label(slide, ctx, value, x + 20, y + 12, w - 30, 30, { size: 26, color: C.blue, bold: true, typeface: "Aptos Display" });
  label(slide, ctx, labelText, x + 20, y + 44, w - 30, 20, { size: 13, color: C.ink, bold: true });
  label(slide, ctx, note, x + 20, y + 65, w - 30, 18, { size: 10.5, color: C.muted });
}

export function line(slide, ctx, x1, y1, x2, y2, color = C.line, width = 2) {
  if (Math.abs(y2 - y1) < 1) ctx.addShape(slide, { left: Math.min(x1, x2), top: y1, width: Math.abs(x2 - x1), height: width, fill: color, line: ctx.line() });
  else if (Math.abs(x2 - x1) < 1) ctx.addShape(slide, { left: x1, top: Math.min(y1, y2), width, height: Math.abs(y2 - y1), fill: color, line: ctx.line() });
}

export function arrow(slide, ctx, x1, y, x2, color = "#94A3B8") {
  line(slide, ctx, x1, y, x2, y, color, 2);
  ctx.addShape(slide, { left: x2 - 8, top: y - 5, width: 10, height: 10, geometry: "triangle", fill: color, line: ctx.line() });
}

export function node(slide, ctx, text, x, y, w, h, accent = C.blue, note = "") {
  ctx.addShape(slide, { left: x, top: y, width: w, height: h, fill: C.white, line: { style: "solid", fill: "#D7E3F4", width: 1 } });
  ctx.addShape(slide, { left: x, top: y, width: w, height: 6, fill: accent, line: ctx.line() });
  label(slide, ctx, text, x + 14, y + 16, w - 28, 28, { size: 15, color: C.ink, bold: true, align: "center" });
  if (note) label(slide, ctx, note, x + 14, y + 44, w - 28, h - 58, { size: 10, color: C.muted, align: "center" });
}
