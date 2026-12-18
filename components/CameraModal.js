"use client";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";

export default function CameraModal({ onCapture, onClose }) {
  const video = useRef(null);
  const stream = useRef(null);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        stream.current = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
        });
        video.current.srcObject = stream.current;
      } catch {
        setError("Camera access was blocked. Allow camera permission in your browser, or upload a photo instead.");
      }
    })();
    return () => stream.current?.getTracks().forEach((t) => t.stop());
  }, []);

  const snap = () => {
    const v = video.current;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d").drawImage(v, 0, 0);
    onCapture(c.toDataURL("image/jpeg", 0.9));
  };

  return (
    <motion.div className="modal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="cam" initial={{ scale: 0.92, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95 }}>
        {error ? <p className="cam-error">{error}</p> : <video ref={video} autoPlay playsInline muted />}
        <div className="cam-actions">
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          {!error && <button className="btn" onClick={snap}>Take photo</button>}
        </div>
      </motion.div>
    </motion.div>
  );
}
