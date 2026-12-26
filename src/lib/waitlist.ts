export type WaitlistRole = "brand" | "creator";

export type WaitlistSelection = {
  role?: WaitlistRole;
  email?: string;
};

export const WAITLIST_EVENT = "paidreply:waitlist";

export function selectWaitlist(selection: WaitlistSelection) {
  const section = document.getElementById("waitlist");
  if (!section) return false;
  window.dispatchEvent(new CustomEvent(WAITLIST_EVENT, { detail: selection }));
  // Avoid an interruptible animated scroll through several screens of content.
  section.scrollIntoView({ behavior: "instant", block: "start" });
  window.history.replaceState(null, "", "#waitlist");
  return true;
}
