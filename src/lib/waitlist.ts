export type WaitlistRole = "brand" | "creator";

export type WaitlistSelection = {
  role?: WaitlistRole;
  email?: string;
};

export const WAITLIST_EVENT = "justreddit:waitlist";

export function selectWaitlist(selection: WaitlistSelection) {
  window.dispatchEvent(new CustomEvent(WAITLIST_EVENT, { detail: selection }));
  document.getElementById("waitlist")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
  window.history.replaceState(null, "", "#waitlist");
}
