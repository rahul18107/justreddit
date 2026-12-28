import { packs } from "@/lib/launch";

// Public product facts shared by the visible FAQ and machine-readable summaries.
export const productSummary = "PaidReply connects brands with Reddit creators for disclosed paid placements in relevant conversations.";

export const creatorCriteria = [
  "Reddit account at least 2 years old",
  "At least 1,000 total karma",
] as const;

export const productFaqs = [
  { q: "What does PaidReply do?", a: productSummary },
  {
    q: "How can a brand find relevant Reddit conversations?",
    a: "Enter your website URL or domain on the brand page. PaidReply reads public website content, lets you review the product profile, and then searches Reddit for direct and indirectly related audience discussions.",
  },
  {
    q: "How much do placements cost?",
    a: `The Starter pack is $${packs.starter.price} for ${packs.starter.placements} placements. The Pack of ${packs.five.placements} is $${packs.five.price}. Brands and creators can join the waitlist for early access.`,
  },
  {
    q: "What are the creator criteria?",
    a: "Creators should have a Reddit account at least 2 years old and at least 1,000 total karma. The creator page lets you check your public profile. These criteria are informational and are not automatically checked during signup or sign-in.",
  },
] as const;
