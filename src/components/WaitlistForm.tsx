"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { WAITLIST_EVENT, type WaitlistRole, type WaitlistSelection } from "@/lib/waitlist";

const roles: WaitlistRole[] = ["brand", "creator"];

export function WaitlistForm() {
  const [role, setRole] = useState<WaitlistRole>("creator");
  const [email, setEmail] = useState("");
  const [brand, setBrand] = useState({ productName: "", productUrl: "", subreddits: "", monthlyBudget: "" });
  const [creator, setCreator] = useState({ username: "", subreddits: ["", "", ""] });
  const [savedRole, setSavedRole] = useState<WaitlistRole | null>(null);
  const [error, setError] = useState("");
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const receiveSelection = (event: Event) => {
      const selection = (event as CustomEvent<WaitlistSelection>).detail;
      if (!selection || typeof selection !== "object") return;
      if (selection.role === "brand" || selection.role === "creator") setRole(selection.role);
      if (typeof selection.email === "string") setEmail(selection.email);
      setSavedRole(null);
      requestAnimationFrame(() => {
        formRef.current?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
      });
    };
    window.addEventListener(WAITLIST_EVENT, receiveSelection);
    return () => window.removeEventListener(WAITLIST_EVENT, receiveSelection);
  }, []);

  function navigateTabs(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? 1 : 1 - index;
    setRole(roles[next]);
    tabs.current[next]?.focus();
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const entry = role === "brand"
      ? { role, email: email.trim(), productName: brand.productName.trim(), productUrl: brand.productUrl.trim(), targetSubreddits: brand.subreddits.split(",").map(s => s.trim()).filter(Boolean), monthlyBudget: brand.monthlyBudget }
      : { role, email: email.trim(), redditUsername: creator.username.trim(), subreddits: creator.subreddits.map(s => s.trim()).filter(Boolean) };
    try {
      const stored = JSON.parse(localStorage.getItem("justreddit_waitlist") || "[]");
      const previous = Array.isArray(stored) ? stored : [];
      localStorage.setItem("justreddit_waitlist", JSON.stringify([...previous, { ...entry, at: new Date().toISOString() }]));
      setSavedRole(role);
    } catch {
      setError("Your browser could not save your details. Please allow browser storage and try again.");
    }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="waitlist-form">
      <div role="tablist" aria-label="Choose your waitlist" className="waitlist-tabs">
        {roles.map((option, index) => (
          <button
            key={option}
            ref={(element) => { tabs.current[index] = element; }}
            id={`waitlist-${option}-tab`}
            type="button"
            role="tab"
            aria-selected={role === option}
            aria-controls="waitlist-fields"
            tabIndex={role === option ? 0 : -1}
            onClick={() => { setRole(option); setError(""); }}
            onKeyDown={(event) => navigateTabs(event, index)}
          >
            {option === "brand" ? "Brand" : "Creator"}
          </button>
        ))}
      </div>

      <div id="waitlist-fields" role="tabpanel" aria-labelledby={`waitlist-${role}-tab`}>
        {savedRole === role ? (
          <div className="py-6" role="status">
            <p className="font-serif text-2xl">Details saved on this device.</p>
            <p className="mt-3 text-sm leading-relaxed text-muted">This form isn&apos;t connected to a shared waitlist yet. Your details have only been saved in this browser.</p>
            <button type="button" className="mt-5 text-sm underline underline-offset-4" onClick={() => setSavedRole(null)}>Edit details</button>
          </div>
        ) : (
          <>
            <div className="waitlist-fields">
              {role === "brand" ? (
                <>
                  <label htmlFor="brand-name">Brand or product name
                    <input id="brand-name" name="productName" autoComplete="organization" required maxLength={160} placeholder="Your product" value={brand.productName} onChange={e => setBrand({ ...brand, productName: e.target.value })} />
                  </label>
                  <label htmlFor="brand-email">Work email
                    <input id="brand-email" name="email" type="email" autoComplete="email" required placeholder="you@company.com" value={email} onChange={e => setEmail(e.target.value)} />
                  </label>
                  <label htmlFor="brand-url">What are you promoting? (URL)
                    <input id="brand-url" name="productUrl" type="url" autoComplete="url" required placeholder="https://yourproduct.com" value={brand.productUrl} onChange={e => setBrand({ ...brand, productUrl: e.target.value })} />
                  </label>
                  <label htmlFor="brand-subreddits">Target subreddits
                    <input id="brand-subreddits" name="targetSubreddits" required maxLength={300} placeholder="r/SaaS, r/startups" value={brand.subreddits} onChange={e => setBrand({ ...brand, subreddits: e.target.value })} />
                  </label>
                  <label htmlFor="brand-budget">Rough budget per month
                    <select id="brand-budget" name="monthlyBudget" required value={brand.monthlyBudget} onChange={e => setBrand({ ...brand, monthlyBudget: e.target.value })}>
                      <option value="" disabled>Select a range</option>
                      <option value="under-100">Under $100</option>
                      <option value="100-500">$100–$500</option>
                      <option value="500-1000">$500–$1,000</option>
                      <option value="1000-plus">$1,000+</option>
                    </select>
                  </label>
                </>
              ) : (
                <>
                  <label htmlFor="creator-username">Reddit username
                    <input id="creator-username" name="redditUsername" autoComplete="username" required maxLength={60} placeholder="u/yourname" value={creator.username} onChange={e => setCreator({ ...creator, username: e.target.value })} />
                  </label>
                  <fieldset className="waitlist-subreddits">
                    <legend>Subreddits you actually post in (up to 3)</legend>
                    {creator.subreddits.map((subreddit, index) => (
                      <div key={index}>
                        <label htmlFor={`creator-subreddit-${index}`} className="sr-only">Subreddit {index + 1}{index > 0 ? " (optional)" : ""}</label>
                        <input id={`creator-subreddit-${index}`} name={`subreddit${index + 1}`} required={index === 0} maxLength={100} placeholder={index === 0 ? "r/community" : "r/community (optional)"} value={subreddit} onChange={e => setCreator({ ...creator, subreddits: creator.subreddits.map((value, i) => i === index ? e.target.value : value) })} />
                      </div>
                    ))}
                  </fieldset>
                  <label htmlFor="creator-email">Email
                    <input id="creator-email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} />
                  </label>
                </>
              )}
            </div>
            {error && <p className="mt-4 text-sm text-red-300" role="alert">{error}</p>}
            <button type="submit" className="waitlist-submit">Join the waitlist as a {role}</button>
            <p className="mt-3 text-center text-xs leading-relaxed text-muted-dim">Currently saved on this device only.</p>
          </>
        )}
      </div>
    </form>
  );
}
