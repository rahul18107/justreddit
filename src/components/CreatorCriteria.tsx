import Link from "next/link";
import { creatorCriteria } from "@/lib/site-content";

export function CreatorCriteria({ showProfileLink = true, className = "" }: {
  showProfileLink?: boolean;
  className?: string;
}) {
  return (
    <div className={`rounded-xl border border-border bg-surface p-4 text-left ${className}`}>
      <p className="text-sm font-semibold text-foreground">Creator criteria</p>
      <ul className="mt-2 list-inside list-disc space-y-1 text-sm leading-relaxed text-muted">
        {creatorCriteria.map(criterion => <li key={criterion}>{criterion}</li>)}
      </ul>
      {showProfileLink && (
        <Link href="/creators#creator-profile-check" className="mt-3 inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border-strong px-3 py-2 text-sm font-medium text-foreground hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground">
          Check your Reddit profile <span aria-hidden="true">&rarr;</span>
        </Link>
      )}
    </div>
  );
}
