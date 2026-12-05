import { useEffect, useState, type ReactNode } from "react";

/**
 * The caption a screen reader hears, settled: while a slider is being dragged
 * the model's sentence changes every step, and announcing each one would bury
 * the student in speech. It is spoken once the hand stops.
 */
function useSettled(text: string | undefined, ms = 700): string | undefined {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const id = window.setTimeout(() => setSettled(text), ms);
    return () => window.clearTimeout(id);
  }, [text, ms]);
  return settled;
}

/**
 * Shared SVG gradients, filters and markers. Every stage drops `<SvgDefs/>` in
 * once so the instruments share one set of materials.
 */
export function SvgDefs() {
  return (
    <defs>
      <linearGradient id="lab-metal" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#c4d2e0" />
        <stop offset="45%" stopColor="#8fa1b4" />
        <stop offset="100%" stopColor="#5d6c7d" />
      </linearGradient>
      <linearGradient id="lab-brass" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#f4d79a" />
        <stop offset="50%" stopColor="#c79a4d" />
        <stop offset="100%" stopColor="#8a6528" />
      </linearGradient>
      <linearGradient id="lab-wood" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#4a3626" />
        <stop offset="100%" stopColor="#2d2016" />
      </linearGradient>
      <linearGradient id="lab-glass" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#9fd8f2" stopOpacity="0.42" />
        <stop offset="55%" stopColor="#c9ecfb" stopOpacity="0.26" />
        <stop offset="100%" stopColor="#7cc2e4" stopOpacity="0.42" />
      </linearGradient>
      <linearGradient id="lab-dial" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#f7fafd" />
        <stop offset="100%" stopColor="#d6e0ea" />
      </linearGradient>
      <radialGradient id="lab-bulb" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0%" stopColor="#fff3c4" />
        <stop offset="100%" stopColor="#ffb454" stopOpacity="0" />
      </radialGradient>
      <marker
        id="ray-head"
        viewBox="0 0 10 10"
        refX="8"
        refY="5"
        markerWidth="6"
        markerHeight="6"
        orient="auto-start-reverse"
      >
        <path d="M0 0 L10 5 L0 10 z" fill="context-stroke" />
      </marker>
      <marker
        id="ray-head-warm"
        viewBox="0 0 10 10"
        refX="8"
        refY="5"
        markerWidth="6"
        markerHeight="6"
        orient="auto-start-reverse"
      >
        <path d="M0 0 L10 5 L0 10 z" fill="#ffd257" />
      </marker>
      <marker
        id="ray-head-cool"
        viewBox="0 0 10 10"
        refX="8"
        refY="5"
        markerWidth="6"
        markerHeight="6"
        orient="auto-start-reverse"
      >
        <path d="M0 0 L10 5 L0 10 z" fill="#6ee7ff" />
      </marker>
      <marker id="lab-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
        <path d="M0 0 L10 5 L0 10 z" fill="context-stroke" />
      </marker>
      <marker id="lab-arrow-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
        <path d="M0 0 L10 5 L0 10 z" fill="#7dd3fc" />
      </marker>
      {/* Materials for the bench instruments: bench laminate, bezels, copper, ceramic, charged spheres. */}
      <linearGradient id="lab-metal-h" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#dfe8f1" />
        <stop offset="40%" stopColor="#97a8bb" />
        <stop offset="100%" stopColor="#566577" />
      </linearGradient>
      <linearGradient id="lab-bench" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#2f3b4a" />
        <stop offset="100%" stopColor="#151c25" />
      </linearGradient>
      <linearGradient id="lab-sheen" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.07" />
        <stop offset="60%" stopColor="#ffffff" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="lab-bezel" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#e3ebf3" />
        <stop offset="35%" stopColor="#8d9db0" />
        <stop offset="70%" stopColor="#4a5767" />
        <stop offset="100%" stopColor="#aebccb" />
      </linearGradient>
      <linearGradient id="lab-copper" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#ffcf94" />
        <stop offset="45%" stopColor="#d9843a" />
        <stop offset="100%" stopColor="#8a4a1c" />
      </linearGradient>
      <linearGradient id="lab-ceramic" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#f2e3c6" />
        <stop offset="50%" stopColor="#cdb98f" />
        <stop offset="100%" stopColor="#8f7d58" />
      </linearGradient>
      <linearGradient id="lab-cell" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#5b6c80" />
        <stop offset="40%" stopColor="#28323f" />
        <stop offset="100%" stopColor="#10161e" />
      </linearGradient>
      <linearGradient id="lab-ebonite" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#3a4452" />
        <stop offset="100%" stopColor="#12171e" />
      </linearGradient>
      <linearGradient id="lab-north" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#ff9aa8" />
        <stop offset="50%" stopColor="#e5384f" />
        <stop offset="100%" stopColor="#8f1426" />
      </linearGradient>
      <linearGradient id="lab-south" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#9fc9ff" />
        <stop offset="50%" stopColor="#3b82e0" />
        <stop offset="100%" stopColor="#173f85" />
      </linearGradient>
      <radialGradient id="lab-sphere-pos" cx="0.35" cy="0.3" r="0.8">
        <stop offset="0%" stopColor="#ffd0d6" />
        <stop offset="35%" stopColor="#ff5a70" />
        <stop offset="100%" stopColor="#7a1020" />
      </radialGradient>
      <radialGradient id="lab-sphere-neg" cx="0.35" cy="0.3" r="0.8">
        <stop offset="0%" stopColor="#d3e6ff" />
        <stop offset="35%" stopColor="#4f94ee" />
        <stop offset="100%" stopColor="#102f66" />
      </radialGradient>
      <filter id="lab-soft" x="-30%" y="-60%" width="160%" height="220%">
        <feGaussianBlur stdDeviation="5" />
      </filter>
      <filter id="lab-glow" x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="3" result="b" />
        <feMerge>
          <feMergeNode in="b" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  );
}

/** A live reading pinned over the apparatus — always fed by the model. */
export function ViewPill({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit?: string;
}) {
  return (
    <span className="view-pill">
      <b>{label}</b>
      <span className="readout">{value}</span>
      {unit ? <i>{unit}</i> : null}
    </span>
  );
}

export interface ViewportProps {
  children: ReactNode;
  overlay?: ReactNode;
  caption?: string;
  /**
   * The canvas render layer, drawn over the SVG apparatus.
   *
   * The split is deliberate and is what "hybrid" means here: the apparatus —
   * bench, instruments, scales, labels and every control — stays as SVG, so it
   * keeps its accessibility tree and the placement audit can still see it;
   * the physics entities that move every frame are painted on the canvas, so a
   * hundred of them cost a hundred draw calls rather than a hundred layout
   * passes.
   */
  canvas?: ReactNode;
}

/** The lit bench: bezel, backing board and the experiment SVG scaled to fill. */
export function Viewport({
  children,
  overlay,
  caption,
  canvas,
}: ViewportProps) {
  const spoken = useSettled(caption);
  return (
    <div className="viewport">
      <div className="viewport-bezel">
        <div className="viewport-stage stage-bench">
          {children}
          {canvas}
        </div>
        {overlay ? <div className="viewport-overlay">{overlay}</div> : null}
      </div>
      {/* The model's own sentence about the scene: for screen readers, not a
          second copy of what the readouts already show. */}
      {caption ? (
        <p className="viewport-caption sr-only" aria-live="polite">
          {spoken}
        </p>
      ) : null}
    </div>
  );
}
