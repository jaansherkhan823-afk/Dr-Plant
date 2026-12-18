"use client";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";

const container = { show: { transition: { staggerChildren: 0.1 } } };
const rise = { hidden: { opacity: 0, y: 28 }, show: { opacity: 1, y: 0, transition: { type: "spring", damping: 20 } } };
const li = { hidden: { opacity: 0, x: -10 }, show: { opacity: 1, x: 0 } };

const P = {
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  flask: "M9 3h6M10 3v6L4 19a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-6-10V3",
  heart: "M12 21s-8-5.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.5-8 11-8 11z",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  again: "M3 12a9 9 0 1 0 3-6.7M3 4v5h5",
  down: "M12 4v12m0 0l-5-5m5 5l5-5M4 20h16",
};
const Icon = ({ d }) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>);

function CountUp({ to }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf, start;
    const tick = (t) => {
      start ??= t;
      const p = Math.min(1, (t - start) / 1200);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{n}<small>%</small></>;
}

function Card({ title, icon, items, text, wide, t }) {
  if (!items?.length && !text) return null;
  return (
    <motion.section variants={rise} className={`card ${wide ? "wide" : ""} ${t ? "t" : ""}`}>
      <h3><Icon d={icon} />{title}</h3>
      {text && <p>{text}</p>}
      {items?.length ? (
        <motion.ul variants={{ show: { transition: { staggerChildren: 0.06, delayChildren: 0.2 } } }} initial="hidden" animate="show">
          {items.map((x, i) => <motion.li key={i} variants={li}>{x}</motion.li>)}
        </motion.ul>
      ) : null}
    </motion.section>
  );
}

export default function Result({ r, image, onReset }) {
  const [busy, setBusy] = useState(false);
  const conf = Math.max(0, Math.min(100, Number(r.confidence) || 0));
  const sick = r.is_plant && !r.healthy;
  const C = 2 * Math.PI * 54;
  const sev = r.severity && r.severity !== "none" ? r.severity : null;
  const level = conf >= 80 ? "High confidence" : conf >= 50 ? "Moderate confidence" : "Low confidence";
  const today = new Date().toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  const rows = [
    ["Plant", r.plant],
    ["Species", r.scientific_name],
    ["Status", sick ? "Disease detected" : "Healthy"],
    ["Severity", sev || (sick ? "Not stated" : "None")],
  ].filter(([, v]) => v);

  const download = async () => {
    setBusy(true);
    try {
      const { downloadReport } = await import("@/lib/report");
      downloadReport(r, image);
    } catch (e) {
      console.error("PDF failed:", e);
      alert("Could not create the PDF. Run: npm install jspdf");
    }
    setBusy(false);
  };

  return (
    <motion.div className={`res ${sick ? "sick" : ""}`} variants={container} initial="hidden" animate="show">
      <motion.aside variants={rise} className="side">
        <div className="shot">
          <img src={image} alt="Your leaf" />
          {r.is_plant && <span className={`tag ${sick ? "warn" : ""}`}><i />{sick ? "Disease detected" : "Healthy"}</span>}
          <span className="date">{today}</span>
        </div>

        {r.is_plant && (
          <div className="rep">
            <p className="rep-title">Scan report</p>
            <div className="ring">
              <svg width="140" height="140" viewBox="0 0 130 130">
                <defs>
                  <linearGradient id="rg" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor={sick ? "#ff9d82" : "#f6e3b0"} />
                    <stop offset="1" stopColor={sick ? "#e0674a" : "#c99d4b"} />
                  </linearGradient>
                </defs>
                <circle cx="65" cy="65" r="54" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="8" />
                <motion.circle cx="65" cy="65" r="54" fill="none" stroke="url(#rg)" strokeWidth="8" strokeLinecap="round"
                  strokeDasharray={C} initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - conf / 100) }} transition={{ duration: 1.4, ease: "easeOut", delay: 0.4 }} />
              </svg>
              <div className="num-big"><CountUp to={conf} /></div>
            </div>
            <p className="level">{level}</p>

            <dl className="dl">
              {rows.map(([k, v], i) => (
                <motion.div key={k} className="dl-row" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 + i * 0.1 }}>
                  <dt>{k}</dt><dd>{v}</dd>
                </motion.div>
              ))}
            </dl>
          </div>
        )}
      </motion.aside>

      <div className="main-col">
        <motion.div variants={rise} className="head">
          {r.is_plant ? (
            <>
              <div className="pills">
                <motion.span className={`pill ${sick ? "warn" : ""}`} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", delay: 0.4 }}>{sick ? "Disease detected" : "Healthy"}</motion.span>
                {sev && <motion.span className={`pill ${sev === "mild" ? "mild" : "warn"}`} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", delay: 0.5 }}>{sev} severity</motion.span>}
              </div>
              <h2>{sick ? r.disease : "No disease detected"}</h2>
              <p className="sci"><strong style={{ fontStyle: "normal" }}>{r.plant}</strong>{r.scientific_name ? ` · ${r.scientific_name}` : ""}</p>
              <p>{r.summary}</p>
            </>
          ) : (
            <>
              <h2>No plant found</h2>
              <p>{r.summary || "The photo doesn't seem to show a plant. Try a close-up of a single leaf."}</p>
            </>
          )}
        </motion.div>

        {r.is_plant && (
          <div className="grid2">
            {sick && <Card t title="Symptoms seen" icon={P.eye} items={r.symptoms} />}
            {sick && <Card t title="Likely cause" icon={P.flask} text={r.causes} />}
            {sick && <Card t wide title="Treatment" icon={P.heart} items={r.treatment} />}
            <Card wide title={sick ? "Prevention" : "Care tips"} icon={P.shield} items={r.prevention} />
          </div>
        )}

        <motion.div variants={rise} className="actions">
          <button className="btn" onClick={onReset}><Icon d={P.again} />Scan another leaf</button>
          {r.is_plant && <button className="btn ghost" onClick={download} disabled={busy}><Icon d={P.down} />{busy ? "Preparing…" : "Download PDF report"}</button>}
          <span className="disc">AI estimate from one photo. For valuable crops, confirm with a local agricultural expert.</span>
        </motion.div>
      </div>
    </motion.div>
  );
}