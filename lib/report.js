import { jsPDF } from "jspdf";

const GOLD = [185, 143, 62];
const INK = [28, 38, 32];
const MUTED = [110, 122, 114];
const DARK = [6, 17, 12];

export function downloadReport(r, image) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 48;
  const CW = W - M * 2;
  const sick = r.is_plant && !r.healthy;
  const date = new Date().toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
  let y = 0;

  const header = () => {
    doc.setFillColor(...DARK);
    doc.rect(0, 0, W, 84, "F");
    doc.setFillColor(...GOLD);
    doc.rect(0, 84, W, 3, "F");
    doc.setTextColor(246, 227, 176);
    doc.setFont("times", "bold");
    doc.setFontSize(24);
    doc.text("Plant Doctor", M, 46);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(200, 210, 202);
    doc.text("PLANT HEALTH REPORT", M, 64);
    doc.text(date, W - M, 46, { align: "right" });
  };
  const footer = () => {
    const n = doc.internal.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i);
      doc.setDrawColor(220, 224, 218);
      doc.line(M, H - 50, W - M, H - 50);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(...MUTED);
      doc.text("AI-generated estimate from a single photo. Not a professional diagnosis. Confirm with a local agricultural expert.", M, H - 34);
      doc.text(`Page ${i} of ${n}`, W - M, H - 34, { align: "right" });
    }
  };
  const ensure = (h) => {
    if (y + h > H - 70) { doc.addPage(); y = 56; }
  };
  const section = (title) => {
    ensure(50);
    doc.setFont("times", "bold");
    doc.setFontSize(15);
    doc.setTextColor(...INK);
    doc.text(title, M, y);
    doc.setDrawColor(...GOLD);
    doc.setLineWidth(1.5);
    doc.line(M, y + 7, M + 34, y + 7);
    y += 26;
  };
  const para = (text) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    doc.setTextColor(...INK);
    const lines = doc.splitTextToSize(String(text), CW);
    lines.forEach((l) => { ensure(16); doc.text(l, M, y); y += 15; });
    y += 10;
  };
  const bullets = (items) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    items.forEach((t) => {
      const lines = doc.splitTextToSize(String(t), CW - 20);
      ensure(lines.length * 15 + 6);
      doc.setFillColor(...GOLD);
      doc.circle(M + 4, y - 3.5, 2.2, "F");
      doc.setTextColor(...INK);
      lines.forEach((l) => { doc.text(l, M + 18, y); y += 15; });
      y += 4;
    });
    y += 8;
  };

  header();
  y = 116;

  // Photo + verdict
  const IMG = 150;
  try { doc.addImage(image, "JPEG", M, y, IMG, IMG); } catch {}
  doc.setDrawColor(225, 228, 222);
  doc.setLineWidth(0.8);
  doc.rect(M, y, IMG, IMG);

  const tx = M + IMG + 24;
  const tw = W - M - tx;
  let ty = y + 4;
  if (r.is_plant) {
    const label = sick ? "DISEASE DETECTED" : "HEALTHY";
    const col = sick ? [191, 74, 43] : [47, 122, 58];
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    const lw = doc.getTextWidth(label) + 20;
    doc.setFillColor(...col);
    doc.roundedRect(tx, ty, lw, 20, 10, 10, "F");
    doc.setTextColor(255, 255, 255);
    doc.text(label, tx + 10, ty + 13.5);
    ty += 40;

    doc.setFont("times", "bold");
    doc.setFontSize(22);
    doc.setTextColor(...INK);
    const head = doc.splitTextToSize(sick ? String(r.disease) : "No disease detected", tw);
    head.slice(0, 3).forEach((l) => { doc.text(l, tx, ty); ty += 26; });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...GOLD);
    doc.text(String(r.plant || ""), tx, ty + 4);
    if (r.scientific_name) {
      doc.setFont("helvetica", "italic");
      doc.setTextColor(...MUTED);
      doc.text(String(r.scientific_name), tx, ty + 20);
    }
  } else {
    doc.setFont("times", "bold");
    doc.setFontSize(22);
    doc.setTextColor(...INK);
    doc.text("No plant found", tx, ty + 24);
  }
  y += IMG + 30;

  // Key facts table
  if (r.is_plant) {
    const sev = r.severity && r.severity !== "none" ? r.severity : sick ? "Not stated" : "None";
    const conf = Math.max(0, Math.min(100, Number(r.confidence) || 0));
    const facts = [["Plant", r.plant], ["Species", r.scientific_name], ["Status", sick ? "Disease detected" : "Healthy"], ["Severity", sev], ["Confidence", `${conf}%`]].filter(([, v]) => v);
    section("Report summary");
    facts.forEach(([k, v], i) => {
      ensure(24);
      if (i % 2 === 0) { doc.setFillColor(245, 247, 242); doc.rect(M, y - 14, CW, 24, "F"); }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(...MUTED);
      doc.text(String(k).toUpperCase(), M + 10, y);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10.5);
      doc.setTextColor(...INK);
      doc.text(String(v).replace(/^./, (c) => c.toUpperCase()), W - M - 10, y, { align: "right" });
      y += 24;
    });
    y += 14;
  }

  if (r.summary) { section(r.is_plant ? "Assessment" : "Details"); para(r.summary); }
  if (r.is_plant && sick) {
    if (r.symptoms?.length) { section("Symptoms observed"); bullets(r.symptoms); }
    if (r.causes) { section("Likely cause"); para(r.causes); }
    if (r.treatment?.length) { section("Recommended treatment"); bullets(r.treatment); }
  }
  if (r.is_plant && r.prevention?.length) { section(sick ? "Prevention" : "Care tips"); bullets(r.prevention); }

  footer();
  const slug = String(r.plant || "leaf").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  doc.save(`plant-report-${slug || "leaf"}.pdf`);
}