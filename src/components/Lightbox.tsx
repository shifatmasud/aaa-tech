import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Copy, Pause, Play, X } from "@phosphor-icons/react";
import type { Concept } from "../data/concepts";
import { SoloStage } from "../three/host";
import { sceneFor } from "../three/registry";

type Props = {
  card: Concept;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
};

const SPEEDS = [0.5, 1, 2];

export function Lightbox({ card, onClose, onPrev, onNext }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const stage = useRef<SoloStage | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [progress, setProgress] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!stageRef.current) return;
    const instance = new SoloStage(stageRef.current, sceneFor(card.id), 1.2);
    stage.current = instance;
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const time = instance.currentTime;
      setProgress(time % 12);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      instance.dispose();
      stage.current = null;
    };
  }, [card.id]);

  useEffect(() => {
    stage.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    stage.current?.setSpeed(speed);
  }, [speed]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        onPrev();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        onNext();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onPrev, onNext]);

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(card.prompt);
    } catch {
      const area = document.createElement("textarea");
      area.value = card.prompt;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <motion.div
      className="lb-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`${card.title}. ${card.definition}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <motion.div
        className="lb-shell"
        initial={{ opacity: 0, y: 14, scale: 0.995 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.995 }}
        transition={{ type: "spring", stiffness: 320, damping: 30 }}
      >
        <div className="lb-bar">
          <div className="lb-actions">
            <button type="button" className="icon-btn" onClick={onPrev} aria-label="Previous" title="Previous">
              <ArrowLeft size={18} weight="regular" aria-hidden="true" />
            </button>
            <button type="button" className="icon-btn" onClick={onNext} aria-label="Next" title="Next">
              <ArrowRight size={18} weight="regular" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="Close"
              title="Close"
              ref={closeRef}
            >
              <X size={18} weight="regular" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="lb-panel">
          <div className="lb-stage-wrap">
            <div className="lb-stage" ref={stageRef} />
            <div className="lb-hud">
              <button
                type="button"
                className="hud-btn"
                onClick={() => setPaused((value) => !value)}
                aria-label={paused ? "Play" : "Pause"}
                title={paused ? "Play" : "Pause"}
              >
                {paused ? (
                  <Play size={16} weight="regular" aria-hidden="true" />
                ) : (
                  <Pause size={16} weight="regular" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                className="hud-btn hud-speed"
                onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])}
                aria-label={`Playback speed ${speed}x`}
                title="Playback speed"
              >
                {speed}×
              </button>
            </div>
            <input
              className="lb-scrub"
              type="range"
              min={0}
              max={12}
              step={0.01}
              value={progress}
              aria-label="Scrub scene"
              onChange={(event) => {
                const value = Number(event.target.value);
                setProgress(value);
                stage.current?.seek(value);
              }}
            />
          </div>

          <div className="lb-content">
            <h2>{card.title}</h2>
            <p>{card.definition}</p>
            <div className="prompt">
              <p>{card.prompt}</p>
              <button
                type="button"
                className="copy-btn"
                onClick={copyPrompt}
                aria-label={copied ? "Prompt copied" : "Copy prompt"}
                title={copied ? "Copied" : "Copy prompt"}
              >
                {copied ? (
                  <Check size={18} weight="regular" aria-hidden="true" />
                ) : (
                  <Copy size={18} weight="regular" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

