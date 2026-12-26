"use client";

import { WaitlistLink } from "./WaitlistLink";
import "./LiquidMorphLink.css";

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

export function LiquidMorphSubmit({ disabled = false, pending = false }: { disabled?: boolean; pending?: boolean }) {
  return (
    <button type="submit" disabled={disabled} className="liquid-morph-button liquid-morph-button--submit">
      <LiquidMorphContent label={pending ? "Joining…" : "Join the waitlist"} />
    </button>
  );
}

function LiquidMorphContent({ label }: { label: string }) {
  return <span className="liquid-morph-label">{label}</span>;
}
