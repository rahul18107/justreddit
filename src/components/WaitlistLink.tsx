"use client";

import type { ReactNode } from "react";
import { selectWaitlist, type WaitlistRole } from "@/lib/waitlist";

export function WaitlistLink({ role, className, children }: {
  role?: WaitlistRole;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a href="#waitlist" className={className} onClick={(event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (selectWaitlist({ role })) event.preventDefault();
    }}>
      {children}
    </a>
  );
}
