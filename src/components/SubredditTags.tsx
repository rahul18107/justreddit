"use client";

export function cleanSubreddits(values: string[]) {
  return [...new Map(values.flatMap(value => value.split(/[,\s]+/)).map(value => value.trim().replace(/^r\//i, "")).filter(Boolean).map(value => [`r/${value.toLowerCase()}`, `r/${value}`])).values()];
}

export function SubredditTags({ values, draft, onChange, onDraft }: {
  values: string[]; draft: string; onChange: (values: string[]) => void; onDraft: (value: string) => void;
}) {
  function commit() {
    const next = cleanSubreddits([...values, draft]);
    if (next.length > 3) return;
    onChange(next); onDraft("");
  }
  return (
    <fieldset className="subreddit-tags">
      <legend>Subreddits you actually post in <span className="mono">{values.length}/3</span></legend>
      <div className="tag-input-shell">
        {values.map(value => <span className="subreddit-tag" key={value}>{value}<button type="button" aria-label={`Remove ${value}`} onClick={() => onChange(values.filter(v => v !== value))}>×</button></span>)}
        <label htmlFor="creator-subreddits" className="sr-only">Add a subreddit</label>
        <input id="creator-subreddits" value={draft} required={values.length === 0} disabled={values.length >= 3} placeholder={values.length >= 3 ? "3 communities added" : "r/community"} onChange={e => onDraft(e.target.value)} onBlur={commit} onKeyDown={e => {
          if (e.key === "Enter" || e.key === ",") { e.preventDefault(); commit(); }
          if (e.key === "Backspace" && !draft) onChange(values.slice(0, -1));
        }} aria-describedby="subreddit-tags-help" />
      </div>
      <p id="subreddit-tags-help">Enter or comma to add. Up to 3 communities.</p>
    </fieldset>
  );
}
