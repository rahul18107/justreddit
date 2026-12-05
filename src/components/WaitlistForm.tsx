"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { WAITLIST_EVENT, type WaitlistRole, type WaitlistSelection } from "@/lib/waitlist";

export function WaitlistForm() {
  const [role, setRole] = useState<WaitlistRole>("brand");
  const [email, setEmail] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const receiveSelection = (event: Event) => {
      const selection = (event as CustomEvent<WaitlistSelection>).detail;
      if (!selection || typeof selection !== "object") return;
      if (selection.role === "brand" || selection.role === "creator") setRole(selection.role);
      if (typeof selection.email === "string") setEmail(selection.email);
      setSaved(false);
      setError("");
      requestAnimationFrame(() => {
        formRef.current?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
      });
    };
    window.addEventListener(WAITLIST_EVENT, receiveSelection);
    return () => window.removeEventListener(WAITLIST_EVENT, receiveSelection);
  }, []);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaved(false);
    try {
      // Preserve browser signups saved before the PaidReply rename.
      const stored = JSON.parse(localStorage.getItem("paidreply_waitlist") || localStorage.getItem("justreddit_waitlist") || "[]");
      const previous = Array.isArray(stored) ? stored : [];
      const entry = { email: email.trim(), role, at: new Date().toISOString() };
      localStorage.setItem("paidreply_waitlist", JSON.stringify([...previous, entry]));
      setSaved(true);
    } catch {
      setError("Your browser could not save your details. Please allow browser storage and try again.");
    }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="mt-8 max-w-2xl">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_auto]">
        <label htmlFor="waitlist-email" className="sr-only">Your email</label>
        <input
          id="waitlist-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="Your email"
          value={email}
          onChange={(event) => { setEmail(event.target.value); setSaved(false); setError(""); }}
          className="min-h-12 min-w-0 rounded-lg border border-border-strong bg-background px-4 py-3 text-base text-foreground placeholder:text-muted-dim"
        />
        <label htmlFor="waitlist-role" className="sr-only">Your role</label>
        <select
          id="waitlist-role"
          name="role"
          value={role}
          onChange={(event) => { setRole(event.target.value as WaitlistRole); setSaved(false); setError(""); }}
          className="min-h-12 min-w-0 rounded-lg border border-border-strong bg-background px-4 py-3 text-base text-foreground scheme-dark"
        >
          <option value="brand">I&apos;m a brand</option>
          <option value="creator">I&apos;m a creator</option>
        </select>
        <button type="submit" className="min-h-12 cursor-pointer rounded-lg bg-foreground px-6 py-3 text-sm font-semibold text-background transition hover:bg-white/90">
          Join the waitlist
        </button>
      </div>
      <p className="mt-4 text-xs leading-relaxed text-muted-dim">
        Tell us the subreddit you want in the email and we&apos;ll tell you straight whether we can staff it before you pay a rupee.
      </p>
      {saved && <p className="mt-3 text-sm leading-relaxed text-muted" role="status">Details saved on this device.</p>}
      {error && <p className="mt-3 text-sm leading-relaxed text-muted" role="alert">{error}</p>}
    </form>
  );
}
