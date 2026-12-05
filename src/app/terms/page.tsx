import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Terms — JustReddit",
  description: "What JustReddit is and is not.",
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms">
      <p>
        JustReddit is a marketplace that matches brands with vetted Reddit creators. Brands fund a brief. Creators
        publish placements from their own accounts and disclose the paid partnership.
      </p>
      <h2 className="pt-4 font-serif text-2xl text-foreground">What JustReddit is</h2>
      <ul className="list-disc space-y-2 pl-5">
        <li>A matching and payout layer between brands and Reddit creators</li>
        <li>A way to fund disclosed comments in existing threads</li>
        <li>A starter pack product priced at a fixed rate per placement</li>
      </ul>
      <h2 className="pt-4 font-serif text-2xl text-foreground">What JustReddit is not</h2>
      <ul className="list-disc space-y-2 pl-5">
        <li>Not a Reddit account takeover or login-sharing service</li>
        <li>Not a guarantee that a comment will stay up, rank, or convert</li>
        <li>Not legal advice, tax advice, or a substitute for following subreddit rules</li>
        <li>Not affiliated with Reddit, Inc.</li>
      </ul>
      <p>
        Creators are independent. They choose what to accept, write in their own voice, disclose every partnership, and
        are responsible for following the rules of each subreddit and for their own taxes.
      </p>
      <p>
        Brands never receive creator logins. The brand account never posts through JustReddit. Use of the waitlist and
        any future product is subject to these terms and to our{" "}
        <a href="/privacy" className="text-foreground underline underline-offset-4">
          Privacy
        </a>{" "}
        and{" "}
        <a href="/refunds" className="text-foreground underline underline-offset-4">
          Refunds
        </a>{" "}
        pages.
      </p>
    </LegalPage>
  );
}
