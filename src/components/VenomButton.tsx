"use client";

import { useEffect, useRef, useState } from "react";

export function VenomButton() {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const button = buttonRef.current;
    if (!stage || !canvas || !button) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    let cancelled = false;
    let loading = false;
    let engine: { destroy: () => void } | null = null;

    function stop() {
      engine?.destroy();
      engine = null;
      setReady(false);
    }

    async function start() {
      if (cancelled || loading || engine || motion.matches || !pointer.matches) return;
      loading = true;
      try {
        const { createVenom } = await import("@/lib/venom-engine");
        if (cancelled || motion.matches || !pointer.matches) return;
        const style = window.getComputedStyle(button!);
        engine = createVenom(stage, canvas, button, {
          text: "Join the waitlist",
          fontCss: `${style.fontWeight} {px} ${style.fontFamily}`,
          labelSize: 14,
          sidePadding: 24,
          quality: "balanced",
          physics: { sheen: 0 },
        }, { onFail: stop, onLost: stop });
        setReady(Boolean(engine));
      } catch {
        // Keep the native submit button when WebGL is unavailable.
        stop();
      } finally {
        loading = false;
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void start();
    });
    observer.observe(stage);

    function preferencesChanged() {
      if (motion.matches || !pointer.matches) stop();
      else void start();
    }
    motion.addEventListener("change", preferencesChanged);
    pointer.addEventListener("change", preferencesChanged);

    return () => {
      cancelled = true;
      observer.disconnect();
      motion.removeEventListener("change", preferencesChanged);
      pointer.removeEventListener("change", preferencesChanged);
      engine?.destroy();
    };
  }, []);

  return (
    <div className="waitlist-venom" data-ready={ready}>
      <div ref={stageRef} className="waitlist-venom-stage">
        <canvas ref={canvasRef} aria-hidden="true" />
      </div>
      <button ref={buttonRef} type="submit">Join the waitlist</button>
    </div>
  );
}
