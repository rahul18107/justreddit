"use client";

import { useActionState } from "react";
import type { ActionState } from "@/app/actions";

export function ActionForm({ action, children, submit, className = "", disabled = false }: { action: (state: ActionState, data: FormData) => Promise<ActionState>; children?: React.ReactNode; submit: string; className?: string; disabled?: boolean }) {
  const [state, formAction, pending] = useActionState(action, { message: "" });
  return <form action={formAction} className={`market-form ${className}`}>
    {children}
    <p aria-live="polite" role={state.message && !state.ok ? "alert" : undefined} className={`form-feedback ${state.ok ? "text-emerald-300" : "text-amber-200"}`}>{state.message}</p>
    <button type="submit" className="pricing-cta w-full" disabled={pending || disabled}>{pending ? "Saving…" : submit}</button>
  </form>;
}
