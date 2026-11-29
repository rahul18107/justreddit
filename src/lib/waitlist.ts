export type WaitlistRole = "brand" | "creator";

export type WaitlistSelection = {
  role?: WaitlistRole;
  email?: string;
};

export const WAITLIST_EVENT = "justreddit:waitlist";

export function selectWaitlist(selection: WaitlistSelection) {
  window.dispatchEvent(new CustomEvent(WAITLIST_EVENT, { detail: selection }));
}
