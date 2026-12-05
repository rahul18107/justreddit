"use client";

import type { ReactNode } from "react";
import { selectWaitlist, type WaitlistRole } from "@/lib/waitlist";

export function WaitlistLink({ role, className, children }: {
  role?: WaitlistRole;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a href="#waitlist" className={className} onClick={(event) => { event.preventDefault(); selectWaitlist({ role }); }}>
      {children}
    </a>
  );
}
