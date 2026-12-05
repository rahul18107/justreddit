"use client";

import { useState } from "react";
import { submitOrder } from "@/app/actions";
import { ActionForm } from "./ActionForm";
import { money } from "@/lib/marketplace";

export function OrderForm({ packs, staffed }: { packs: { size: number; name: string; priceCents: number; available: boolean }[]; staffed: string[] }) {
  const [choose, setChoose] = useState(false);
  const [options, setOptions] = useState(staffed);
  const [custom, setCustom] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  function addSubreddit() {
    const sub = custom.trim().replace(/^r\//i, "").toLowerCase();
    if (/^[a-z0-9_]{2,21}$/.test(sub)) {
      setOptions(current => [...new Set([...current, sub])]); setSelected(current => [...new Set([...current, sub])]); setCustom("");
    }
  }
  return <ActionForm action={submitOrder} submit="Send brief — nothing charged" className="market-card">
    <label>Website URL<input type="url" name="website" placeholder="https://yourproduct.com" required maxLength={2048} autoComplete="url" /></label>
    <label>What you sell<input name="what_you_sell" placeholder="One line about your product" required maxLength={240} /></label>
    <label>Who buys it<input name="who_buys_it" placeholder="Who has the problem you solve?" required maxLength={240} /></label>
    <fieldset><legend>Subreddits</legend><label className="check-label"><input type="radio" name="subreddit_mode" value="pick" defaultChecked onChange={() => setChoose(false)} />You pick for me</label><label className="check-label"><input type="radio" name="subreddit_mode" value="choose" onChange={() => setChoose(true)} />I have some in mind</label>
      {choose && <div className="mt-4 space-y-3"><label>Choose communities (multiple allowed)<select name="subreddits" multiple value={selected} onChange={event => setSelected(Array.from(event.target.selectedOptions, option => option.value))} aria-describedby="subreddit-help">{options.map(sub => <option key={sub} value={sub}>r/{sub}</option>)}</select></label><p id="subreddit-help" className="text-xs text-muted">Use Ctrl / Cmd to select several. These are preferences; we confirm creator availability before payment.</p><div className="flex gap-2"><input aria-label="Add a subreddit preference" value={custom} onChange={event => setCustom(event.target.value)} placeholder="r/yourcommunity" maxLength={24} /><button type="button" className="small-button shrink-0" onClick={addSubreddit}>Add</button></div></div>}
    </fieldset>
    <fieldset><legend>Pack size</legend><div className="grid gap-3 sm:grid-cols-2">{packs.map(pack => <label className="pack-option" key={pack.size}><input type="radio" name="pack_size" value={pack.size} defaultChecked={pack.size === 1} disabled={!pack.available} required /><span>{pack.name}<strong>{money(pack.priceCents)}</strong><small>{pack.size} placement{pack.size > 1 ? "s" : ""}{!pack.available ? " · Currently unavailable" : ""}</small></span></label>)}</div></fieldset>
    <label>Email<input type="email" name="email" required maxLength={254} placeholder="you@company.com" autoComplete="email" /><small>Use this email for secure access to your order dashboard.</small></label>
  </ActionForm>;
}
