"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import "./SiteFooter.css";

const links = [
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/refunds", label: "Refunds" },
];

export function SiteFooter() {
  const wordmarkRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wordmark = wordmarkRef.current;
    if (!wordmark) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;

    wordmark.dataset.reveal = "waiting";
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      wordmark.dataset.reveal = "visible";
      observer.disconnect();
    }, { threshold: 0.1 });
    observer.observe(wordmark);

    function preferencesChanged() {
      if (!motion.matches) return;
      wordmark!.dataset.reveal = "visible";
      observer.disconnect();
    }
    motion.addEventListener("change", preferencesChanged);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", preferencesChanged);
    };
  }, []);

  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-meta">
          <p className="site-footer-credit">
            Made by <a href="https://x.com/not_rahul_" target="_blank" rel="noopener noreferrer">Rahul</a>
            <span aria-hidden="true">·</span>
            <span>© 2026 PaidReply</span>
          </p>
          <nav aria-label="Legal" className="site-footer-links">
            {links.map((link) => <a key={link.href} href={link.href}>{link.label}</a>)}
          </nav>
        </div>
        <div ref={wordmarkRef} className="site-footer-wordmark" role="img" aria-label="PaidReply">
          {Array.from("PaidReply").map((letter, index) => (
            <span key={index} aria-hidden="true" className="site-footer-letter" style={{ "--letter-index": index } as CSSProperties}>{letter}</span>
          ))}
        </div>
      </div>
    </footer>
  );
}
