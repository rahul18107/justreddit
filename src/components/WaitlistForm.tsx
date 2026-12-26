"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { WAITLIST_EVENT, type WaitlistRole, type WaitlistSelection } from "@/lib/waitlist";
import "./WaitlistLayout.css";
import { LiquidMorphSubmit } from "./LiquidMorphLink";
import { CreatorCriteria } from "./CreatorCriteria";

export function WaitlistForm({ googleEnabled = false }: { googleEnabled?: boolean }) {
  const [role, setRole] = useState<WaitlistRole>("brand");
  const [email, setEmail] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<"email" | "google" | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const url = new URL(window.location.href);
      const requestedRole = url.searchParams.get("role");
      if (requestedRole === "brand" || requestedRole === "creator") setRole(requestedRole);
      const result = url.searchParams.get("waitlist");
      if (result === "joined") setSaved(true);
      if (result === "google-error") setError("Google sign-in wasn't completed. Please try again or join with your email.");
      if (result === "joined" || result === "google-error") {
        url.searchParams.delete("waitlist");
        window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      }
    });
    const receiveSelection = (event: Event) => {
      const selection = (event as CustomEvent<WaitlistSelection>).detail;
      if (!selection || typeof selection !== "object") return;
      if (selection.role === "brand" || selection.role === "creator") setRole(selection.role);
      if (typeof selection.email === "string") setEmail(selection.email);
      setSaved(false);
      setError("");
      requestAnimationFrame(() => {
        // Touch keyboards can cover the form and move the viewport mid-jump.
        if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
          formRef.current?.querySelector<HTMLInputElement>('input[type="email"]')?.focus({ preventScroll: true });
        }
      });
    };
    window.addEventListener(WAITLIST_EVENT, receiveSelection);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener(WAITLIST_EVENT, receiveSelection);
    };
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError("");
    setSaved(false);
    setPending("email");
    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role, website: new FormData(event.currentTarget).get("website") }),
        signal: AbortSignal.timeout(15000),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "We couldn't save your signup. Please try again.");
      setSaved(true);
    } catch (cause) {
      setError(cause instanceof Error && cause.name === "Error" ? cause.message : "Couldn't connect. Please try joining again.");
    } finally {
      setPending(null);
    }
  }

  async function continueWithGoogle() {
    if (pending) return;
    setError("");
    setSaved(false);
    setPending("google");
    try {
      const response = await fetch("/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
        signal: AbortSignal.timeout(15000),
      });
      const result = await response.json();
      if (!response.ok || !result.url) throw new Error(result.error || "Google sign-in isn't available. Please join with your email.");
      window.location.assign(result.url);
    } catch (cause) {
      setError(cause instanceof Error && cause.name === "Error" ? cause.message : "Couldn't connect to Google. Please try again.");
      setPending(null);
    }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="waitlist-signup" aria-busy={pending !== null}>
      <div className="waitlist-honeypot" aria-hidden="true">
        <label htmlFor="waitlist-website">Website</label>
        <input id="waitlist-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <fieldset className="waitlist-role-selection" disabled={pending !== null}>
        <legend>Choose your role</legend>
        <div className="waitlist-role-toggle">
          {(["brand", "creator"] as const).map((option) => (
            <label key={option}>
              <input
                type="radio"
                name="role"
                value={option}
                checked={role === option}
                onChange={() => { setRole(option); setSaved(false); setError(""); }}
              />
              <span>{option === "brand" ? "I'm a brand" : "I'm a creator"}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {role === "creator" && <CreatorCriteria className="mb-6" />}
      <div className="waitlist-signup-fields">
        <label htmlFor="waitlist-email" className="sr-only">Your email</label>
        <input
          id="waitlist-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          disabled={pending !== null}
          placeholder="Your email"
          value={email}
          onChange={(event) => { setEmail(event.target.value); setSaved(false); setError(""); }}
          className="min-h-12 min-w-0 rounded-lg border border-border-strong bg-background px-4 py-3 text-base text-foreground placeholder:text-muted-dim"
        />
        <LiquidMorphSubmit disabled={pending !== null} pending={pending === "email"} />
      </div>
      <div className="waitlist-google-option">
        <span className="waitlist-google-divider">or</span>
        <button type="button" className="waitlist-google-button" disabled={pending !== null || !googleEnabled} aria-describedby="waitlist-google-note" onClick={continueWithGoogle}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.51h3.24c1.9-1.75 2.98-4.33 2.98-7.36Z" />
            <path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.41l-3.24-2.51c-.9.6-2.05.96-3.38.96-2.6 0-4.8-1.76-5.59-4.12H3.07v2.59A10 10 0 0 0 12 22Z" />
            <path fill="#FBBC05" d="M6.41 13.92a6 6 0 0 1 0-3.84V7.49H3.07a10 10 0 0 0 0 9.02l3.34-2.59Z" />
            <path fill="#EA4335" d="M12 5.96c1.47 0 2.79.5 3.83 1.5l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.93 5.49l3.34 2.59C7.2 7.72 9.4 5.96 12 5.96Z" />
          </svg>
          Continue with Google
        </button>
        <p id="waitlist-google-note" className="text-xs leading-relaxed text-muted-dim">
          {googleEnabled ? <>We&apos;ll use your Google email to join as a {role}.</> : "Google sign-in is coming soon."}
        </p>
      </div>
      <p className="mt-4 text-xs leading-relaxed text-muted-dim">
        Join as a brand or creator and we&apos;ll email you about early access.
      </p>
      {pending && <p className="mt-3 text-sm leading-relaxed text-muted" role="status">{pending === "google" ? "Connecting to Google…" : "Joining the waitlist…"}</p>}
      {saved && <p className="mt-3 text-sm leading-relaxed text-muted" role="status">You&apos;re on the waitlist.</p>}
      {error && <p className="mt-3 text-sm leading-relaxed text-muted" role="alert">{error}</p>}
    </form>
  );
}
