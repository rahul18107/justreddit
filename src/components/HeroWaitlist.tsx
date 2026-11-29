"use client";

import { useState, type FormEvent } from "react";
import { selectWaitlist } from "@/lib/waitlist";
import { WaitlistLink } from "@/components/WaitlistLink";

export function HeroWaitlist() {
  const [email, setEmail] = useState("");

  function continueToForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    selectWaitlist({ email: email.trim() });
    document.getElementById("waitlist")?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
    window.history.replaceState(null, "", "#waitlist");
  }

  return (
    <div className="fade-up fade-up-delay-3">
      <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <WaitlistLink role="creator" className="inline-flex h-12 w-full items-center justify-center rounded-full bg-foreground px-7 text-sm font-semibold text-background transition hover:bg-white/90 sm:w-auto">
          Join the waitlist as a creator
        </WaitlistLink>
        <WaitlistLink role="brand" className="inline-flex h-12 w-full items-center justify-center rounded-full border border-border-strong px-7 text-sm font-semibold text-foreground transition hover:border-foreground/50 hover:bg-white/5 sm:w-auto">
          Join the waitlist as a brand
        </WaitlistLink>
      </div>
      <form onSubmit={continueToForm} className="hero-email-capture mx-auto mt-5 max-w-md">
        <label htmlFor="hero-email" className="sr-only">Your email</label>
        <input id="hero-email" type="email" name="email" autoComplete="email" required placeholder="Your email" value={email} onChange={(event) => setEmail(event.target.value)} />
        <button type="submit">Join the waitlist <span aria-hidden="true">↗</span></button>
      </form>
    </div>
  );
}
