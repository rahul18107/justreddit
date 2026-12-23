"use client";

import { useEffect, useRef, useState } from "react";
import { selectWaitlist } from "@/lib/waitlist";
import "./VenomLink.css";

export function VenomLink() {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const buttonRef = useRef<HTMLAnchorElement>(null);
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
    let wanted = false;
    let stopTimer: ReturnType<typeof setTimeout> | undefined;
    let engine: { destroy: () => void } | null = null;

    function stop() {
      engine?.destroy();
      engine = null;
      setReady(false);
    }

    async function start() {
      if (cancelled || !wanted || loading || engine || motion.matches || !pointer.matches) return;
      loading = true;
      try {
        const { createVenom } = await import("@/lib/venom-engine");
        if (cancelled || !wanted || motion.matches || !pointer.matches) return;
        const style = window.getComputedStyle(button!);
        engine = createVenom(stage, canvas, button, {
          text: "Get placements",
          fontCss: `${style.fontWeight} {px} ${style.fontFamily}`,
          labelSize: 14,
          sidePadding: 16,
          quality: "balanced",
          physics: { sheen: 0 },
        }, { onFail: stop, onLost: stop });
        setReady(Boolean(engine));
      } catch {
        // Keep the native link when WebGL is unavailable.
        stop();
      } finally {
        loading = false;
      }
    }

    // The effect renders a viewport-wide WebGL canvas. Start it on interaction,
    // rather than compiling shaders and running a render loop on every page load.
    function activate() {
      wanted = true;
      clearTimeout(stopTimer);
      void start();
    }
    function deactivate() {
      wanted = false;
      clearTimeout(stopTimer);
      stopTimer = setTimeout(stop, 600);
    }
    function visibilityChanged() {
      if (document.hidden) {
        wanted = false;
        clearTimeout(stopTimer);
        stop();
      }
    }
    button.addEventListener("pointerenter", activate);
    button.addEventListener("pointerleave", deactivate);
    document.addEventListener("visibilitychange", visibilityChanged);

    function preferencesChanged() {
      if (motion.matches || !pointer.matches) stop();
      else if (button?.matches(":hover")) activate();
    }
    motion.addEventListener("change", preferencesChanged);
    pointer.addEventListener("change", preferencesChanged);

    return () => {
      cancelled = true;
      clearTimeout(stopTimer);
      button.removeEventListener("pointerenter", activate);
      button.removeEventListener("pointerleave", deactivate);
      document.removeEventListener("visibilitychange", visibilityChanged);
      motion.removeEventListener("change", preferencesChanged);
      pointer.removeEventListener("change", preferencesChanged);
      engine?.destroy();
    };
  }, []);

  return (
    <div className="nav-venom" data-ready={ready}>
      <div ref={stageRef} className="nav-venom-stage" aria-hidden="true">
        <canvas ref={canvasRef} aria-hidden="true" />
      </div>
      <a ref={buttonRef} href="#waitlist" className="nav-venom-link" onClick={(event) => { event.preventDefault(); selectWaitlist({}); }}>Get placements</a>
    </div>
  );
}
