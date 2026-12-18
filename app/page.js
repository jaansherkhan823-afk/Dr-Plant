"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import CameraModal from "@/components/CameraModal";
import Result from "@/components/Result";

function compress(dataUrl, max = 896, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * s);
      c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => reject(new Error("bad image"));
    img.src = dataUrl;
  });
}
const readFile = (f) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(r.result);
  r.onerror = rej;
  r.readAsDataURL(f);
});

const STEPS = ["Reading your photo", "Identifying the plant", "Scanning for disease", "Preparing treatment advice"];
const HOW = [
  ["Add a photo", "Upload a picture or take one with your camera. One leaf in good light works best."],
  ["AI analyses it", "A vision model identifies the plant and examines it for signs of disease or damage."],
  ["Receive your plan", "See the diagnosis, symptoms, treatment steps and how to prevent it from returning."],
];
const MARQUEE = ["Plant identification", "Disease detection", "Severity assessment", "Treatment plan", "Prevention advice", "Camera or upload"];

const Icon = ({ d, ...p }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}><path d={d} /></svg>
);
const I = {
  leaf: "M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10zM2 21c0-3 1.9-5.5 5-7",
  up: "M12 16V4m0 0L7 9m5-5 5 5M4 20h16",
  cam: "M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  check: "M5 13l4 4L19 7",
};

const LeafArt = () => (
  <svg viewBox="0 0 200 260" aria-hidden="true">
    <defs>
      <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#47b57d" /><stop offset=".6" stopColor="#14583a" /><stop offset="1" stopColor="#082a1c" /></linearGradient>
      <linearGradient id="gv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f6e3b0" /><stop offset="1" stopColor="#c99d4b" /></linearGradient>
    </defs>
    <path d="M100 8C172 60 192 152 100 252 8 152 28 60 100 8Z" fill="url(#lg)" />
    <g stroke="url(#gv)" strokeWidth="2" strokeLinecap="round" fill="none" opacity=".85">
      <path d="M100 24V250" />
      {[70, 110, 150, 190].map((y) => (<g key={y}><path d={`M100 ${y + 20}C80 ${y + 8} 62 ${y - 8} 48 ${y - 26}`} /><path d={`M100 ${y + 20}C120 ${y + 8} 138 ${y - 8} 152 ${y - 26}`} /></g>))}
    </g>
  </svg>
);

function TiltCard({ children }) {
  const mx = useMotionValue(0), my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-1, 1], [14, -14]), { stiffness: 120, damping: 14 });
  const ry = useSpring(useTransform(mx, [-1, 1], [-18, 18]), { stiffness: 120, damping: 14 });
  const move = (e) => {
    const b = e.currentTarget.getBoundingClientRect();
    mx.set(((e.clientX - b.left) / b.width) * 2 - 1);
    my.set(((e.clientY - b.top) / b.height) * 2 - 1);
  };
  return (
    <div className="visual" onMouseMove={move} onMouseLeave={() => { mx.set(0); my.set(0); }}>
      <i className="orbit o1" /><i className="orbit o2" />
      <motion.div className="tilt" style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}>{children}</motion.div>
      <span className="chip c1"><i />Identify plant</span>
      <span className="chip c2"><i />Detect disease</span>
      <span className="chip c3"><i />Get treatment</span>
    </div>
  );
}

export default function Home() {
  const input = useRef(null);
  const [image, setImage] = useState(null);
  const [phase, setPhase] = useState("idle");
  const [step, setStep] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [cam, setCam] = useState(false);
  const [drag, setDrag] = useState(false);

  useEffect(() => {
    const m = (e) => {
      document.documentElement.style.setProperty("--mx", e.clientX + "px");
      document.documentElement.style.setProperty("--my", e.clientY + "px");
    };
    window.addEventListener("mousemove", m);
    return () => window.removeEventListener("mousemove", m);
  }, []);

  const reset = () => { setImage(null); setResult(null); setError(""); setPhase("idle"); };

  async function analyze(raw) {
    setError(""); setCam(false);
    try {
      const small = await compress(raw);
      setImage(small); setPhase("loading"); setStep(0);
      const timers = [3000, 8000, 16000].map((t, i) => setTimeout(() => setStep(i + 1), t));
      const res = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ image: small }) });
      timers.forEach(clearTimeout);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      setResult(data.result); setPhase("done");
    } catch (e) {
      setError(e.message || "Something went wrong."); setPhase("idle");
    }
  }
  const onFile = async (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Choose an image file (JPG, PNG or WebP).");
    analyze(await readFile(file));
  };

  const words = [["Is", 0], ["your", 0], ["plant", 0], ["sick?", 1], ["Ask", 0], ["the", 0], ["leaf.", 1]];

  return (
    <>
      <div className="bg"><i className="blob b1" /><i className="blob b2" /><i className="blob b3" /><div className="grain" /></div>
      <main>
        <motion.nav className="nav" initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", damping: 18 }}>
          <div className="logo"><Icon d={I.leaf} />Plant Doctor</div>
          <div className="nav-r"><a href="#how">How it works</a><button className="btn" onClick={() => { reset(); window.scrollTo({ top: 0, behavior: "smooth" }); }}>New scan</button></div>
        </motion.nav>

        <AnimatePresence mode="wait">
          {phase === "idle" && (
            <motion.div key="idle" exit={{ opacity: 0, y: -20 }}>
              <section className="hero">
                <div>
                  <motion.span className="badge" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}><i />AI plant diagnosis</motion.span>
                  <h1>
                    {words.map(([w, g], i) => (
                      <span className="w" key={i}>
                        <motion.b initial={{ y: "115%", rotate: 4 }} animate={{ y: 0, rotate: 0 }} transition={{ delay: 0.15 + i * 0.08, type: "spring", damping: 16 }}>
                          {g ? <em>{w}</em> : w}&nbsp;
                        </motion.b>
                      </span>
                    ))}
                  </h1>
                  <motion.p className="sub" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }}>
                    Photograph or upload a single leaf. In moments you receive the plant’s name, whether it is diseased, and precisely what to do next.
                  </motion.p>
                  <motion.div
                    className={`drop ${drag ? "over" : ""}`}
                    initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.05, type: "spring", damping: 20 }}
                    onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                    onDragLeave={() => setDrag(false)}
                    onDrop={(e) => { e.preventDefault(); setDrag(false); onFile(e.dataTransfer.files[0]); }}
                  >
                    <div className="drop-ic"><Icon d={I.up} /></div>
                    <div>
                      <h3>Drop a leaf photo here</h3>
                      <p>JPG, PNG or WebP</p>
                      <div className="row">
                        <button className="btn" onClick={() => input.current.click()}><Icon d={I.up} />Upload photo</button>
                        <button className="btn ghost" onClick={() => setCam(true)}><Icon d={I.cam} />Use camera</button>
                      </div>
                    </div>
                    <input ref={input} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files[0])} />
                  </motion.div>
                  {error && <motion.p className="error" role="alert" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}>{error}</motion.p>}
                  <p className="tip">For best results: one leaf, natural light, sharp focus, filling the frame.</p>
                </div>
                <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3, type: "spring", damping: 15 }}>
                  <TiltCard><LeafArt /><div className="leaf-scan" /></TiltCard>
                </motion.div>
              </section>

              <div className="marq"><div className="track">{[...MARQUEE, ...MARQUEE, ...MARQUEE, ...MARQUEE].map((t, i) => <span key={i}>{t}</span>)}</div></div>

              <section id="how">
                <p className="eyebrow">The process</p>
                <h2 className="section-title">Three steps to a diagnosis</h2>
                <div className="steps">
                  {HOW.map(([t, d], i) => (
                    <motion.div key={t} className="step-card" initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ delay: i * 0.14, type: "spring", damping: 20 }}>
                      <div className="num">0{i + 1}</div><h3>{t}</h3><p>{d}</p>
                    </motion.div>
                  ))}
                </div>
              </section>
            </motion.div>
          )}

          {phase === "loading" && (
            <motion.section key="loading" className="analyzing" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
              <div className="scan">
                <img src={image} alt="Your leaf" /><div className="beam" />
                <i className="corner tl" /><i className="corner tr" /><i className="corner bl" /><i className="corner br" />
              </div>
              <div>
                <h2>Examining your leaf…</h2>
                <ul className="checks">
                  {STEPS.map((s, i) => (
                    <motion.li key={s} className={i < step ? "done on" : i === step ? "on" : ""} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.12 }}>
                      <span className="dot">{i < step ? <Icon d={I.check} strokeWidth="3" /> : i === step ? <span className="spin" /> : null}</span>{s}
                    </motion.li>
                  ))}
                </ul>
                <p className="hint">Larger AI models can take up to a minute. Please keep this tab open.</p>
              </div>
            </motion.section>
          )}

          {phase === "done" && result && (
            <motion.div key="done" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Result r={result} image={image} onReset={reset} />
            </motion.div>
          )}
        </AnimatePresence>

        <p className="foot">Plant Doctor provides AI estimates, not professional diagnoses.</p>
      </main>
      <AnimatePresence>{cam && <CameraModal onCapture={analyze} onClose={() => setCam(false)} />}</AnimatePresence>
    </>
  );
}