import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Privacy — PaidReply",
  description: "What data PaidReply collects and why.",
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy">
      <p>
        PaidReply collects only what we need to run the waitlist and, later, placements and payouts.
      </p>
      <h2 className="pt-4 font-heading text-2xl text-foreground">What we collect</h2>
      <ul className="list-disc space-y-2 pl-5">
        <li>
          <strong className="text-foreground">Brands:</strong> brand or product name, work email, promotion URL, target
          subreddit, budget range
        </li>
        <li>
          <strong className="text-foreground">Creators:</strong> Reddit username, up to three subreddits you post in,
          email, and how many paid placements you have done before
        </li>
        <li>
          <strong className="text-foreground">Technical:</strong> basic device/browser storage for waitlist drafts on
          this device until a shared backend is connected
        </li>
      </ul>
      <h2 className="pt-4 font-heading text-2xl text-foreground">Why we collect it</h2>
      <ul className="list-disc space-y-2 pl-5">
        <li>To contact you about early access and onboarding</li>
        <li>To match brands with creators in the right communities</li>
        <li>To price and fulfill packs and custom work</li>
      </ul>
      <p>
        We do not sell your data. We do not ask for Reddit passwords. When payment processing is added, card details will
        be handled by a payment provider — not stored on PaidReply servers in plain form.
      </p>
      <p>
        Questions: reach out via the contact path listed on the site or the founder profile linked from the homepage.
      </p>
      <h2 className="pt-4 font-heading text-2xl text-foreground">Current storage and deletion</h2>
      <p>
        The current form saves submitted details only in this browser, under paidreply_waitlist.
        It does not send them to a shared waitlist, database, or email service. Clear this site&apos;s browser data
        to delete those entries. The hero email field only carries your email into the full form.
      </p>
    </LegalPage>
  );
}
