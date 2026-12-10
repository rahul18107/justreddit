"use client";

import { useId } from "react";
import { WaitlistLink } from "./WaitlistLink";
import "./LiquidMorphLink.css";

// Adapted from the user-supplied LiquidMorphButton Framer component:
// https://framer.com/m/LiquidMorphButton-tci3jh.js@n6jgbhJs2qhfmyfvnail
export function LiquidMorphLink({ variant, className = "" }: {
  variant: "nav" | "hero";
  className?: string;
}) {
  return (
    <WaitlistLink
      role={variant === "hero" ? "brand" : undefined}
      className={`liquid-morph-button liquid-morph-button--${variant} ${className}`}
    >
      <LiquidMorphContent label="Get placements" />
    </WaitlistLink>
  );
}

export function LiquidMorphSubmit({ disabled = false }: { disabled?: boolean }) {
  return (
    <button type="submit" disabled={disabled} className="liquid-morph-button liquid-morph-button--submit">
      <LiquidMorphContent label="Join the waitlist" />
    </button>
  );
}

function LiquidMorphContent({ label }: { label: string }) {
  const filterId = `liquid-morph-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <>
      <svg className="liquid-morph-filter" width="0" height="0" aria-hidden="true" focusable="false">
        <defs>
          <filter id={filterId} x="-50%" y="-100%" width="200%" height="300%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation="10" result="blur" />
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -8" result="goo" />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>
      <span className="liquid-morph-fill" aria-hidden="true" style={{ filter: `url(#${filterId})` }}>
        <span className="liquid-morph-blob" />
        <span className="liquid-morph-blob" />
        <span className="liquid-morph-blob" />
      </span>
      <span className="liquid-morph-label">{label}</span>
    </>
  );
}
