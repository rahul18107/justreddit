"use client";

import { useEffect, useRef } from "react";

export function HowItWorksVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let manuallyPaused = false;
    let visible = false;

    const syncPlayback = () => {
      if (visible && !motion.matches && !manuallyPaused) {
        void video.play().catch(() => {
          // Native controls remain available when autoplay is blocked.
        });
      } else {
        video.pause();
      }
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.intersectionRatio >= 0.35;
        syncPlayback();
      },
      { threshold: 0.35 },
    );

    // Remember an intentional pause while the video is in view.
    const onPause = () => {
      if (visible && !motion.matches && !document.hidden) manuallyPaused = true;
    };
    const onPlay = () => {
      manuallyPaused = false;
    };
    observer.observe(video);
    motion.addEventListener("change", syncPlayback);
    video.addEventListener("pause", onPause);
    video.addEventListener("play", onPlay);

    return () => {
      observer.disconnect();
      motion.removeEventListener("change", syncPlayback);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("play", onPlay);
    };
  }, []);

  return (
    <>
      <video
        ref={videoRef}
        className="block aspect-video w-full rounded-xl border border-border bg-[#090909] shadow-[0_24px_90px_-30px_rgba(255,255,255,0.06)] sm:rounded-2xl"
        width={1280}
        height={720}
        poster="/videos/how-it-works-poster.jpg"
        preload="metadata"
        muted
        loop
        playsInline
        controls
        aria-label="How JustReddit works — 20-second motion graphic"
        aria-describedby="how-video-description"
      >
        <source src="/videos/how-it-works.mp4" type="video/mp4" />
        <a href="/videos/how-it-works.mp4">Watch how JustReddit works</a>
      </video>
      <p id="how-video-description" className="sr-only">
        Sample walkthrough: a brand chooses two placements for $50.
        Each placement is one creator comment in an existing thread, with a paid partnership disclosure.
        The brand card is charged when the placement goes live — nothing upfront — and refunded if removed inside 48 hours.
        Creators keep 95 percent of each placement and are paid only after 48 hours live.
        The brand account never posts. This video has no audio.
      </p>
    </>
  );
}
