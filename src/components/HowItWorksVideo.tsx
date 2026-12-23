"use client";

import { useEffect, useRef } from "react";

export function HowItWorksVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }).connection;
    const saveBandwidth = connection?.saveData || /^(slow-2g|2g|3g)$/.test(connection?.effectiveType || "");
    let manuallyPaused = false;
    let visible = false;
    let pageReady = false;
    let startTimer: ReturnType<typeof setTimeout> | undefined;

    const syncPlayback = () => {
      if (!pageReady) return;
      if (visible && !document.hidden && !motion.matches && !manuallyPaused && !saveBandwidth) {
        void video.play().catch(() => {
          // Native controls remain available when autoplay is blocked.
        });
      } else {
        video.pause();
      }
    };

    // Let the document, styles and fonts finish before video competes for bandwidth.
    // The poster and native play control are usable immediately on every connection.
    const onPageLoad = () => {
      startTimer = setTimeout(() => {
        pageReady = true;
        syncPlayback();
      }, 250);
    };
    if (document.readyState === "complete") onPageLoad();
    else window.addEventListener("load", onPageLoad, { once: true });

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
    document.addEventListener("visibilitychange", syncPlayback);
    video.addEventListener("pause", onPause);
    video.addEventListener("play", onPlay);

    return () => {
      observer.disconnect();
      clearTimeout(startTimer);
      window.removeEventListener("load", onPageLoad);
      motion.removeEventListener("change", syncPlayback);
      document.removeEventListener("visibilitychange", syncPlayback);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("play", onPlay);
    };
  }, []);

  return (
    <>
      <video
        ref={videoRef}
        className="block aspect-video w-full rounded-xl border border-border bg-[#090909] shadow-[0_24px_90px_-30px_rgba(255,255,255,0.06)] sm:rounded-2xl"
        width={1920}
        height={1080}
        poster="/videos/paidreply-storyboard-poster.jpg"
        preload="none"
        muted
        loop
        playsInline
        controls
        aria-label="PaidReply launch video"
        aria-describedby="how-video-description"
      >
        <source src="/videos/paidreply-storyboard-web.mp4" type="video/mp4" />
        <a href="/videos/paidreply-storyboard-web.mp4">Watch how PaidReply works</a>
      </video>
      <p id="how-video-description" className="sr-only">
        PaidReply launch video. Use the player controls to pause, seek, or enable audio.
      </p>
    </>
  );
}
