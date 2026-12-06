import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Refunds — PaidReply",
  description: "Full refund if a placement is removed inside 48 hours.",
};

export default function RefundsPage() {
  return (
    <LegalPage title="Refunds">
      <p>This is the exact refund rule for PaidReply placements.</p>
      <h2 className="pt-4 font-heading text-2xl text-foreground">When you are charged</h2>
      <p>
        Your card is charged when the placement goes live. Nothing is charged upfront. Monthly billing is only for
        custom packs.
      </p>
      <h2 className="pt-4 font-heading text-2xl text-foreground">48-hour rule</h2>
      <ul className="list-disc space-y-2 pl-5">
        <li>
          If the comment is removed inside 48 hours, the brand receives a <strong className="text-foreground">full refund</strong>,
          automatically.
        </li>
        <li>
          In that case there is <strong className="text-foreground">no creator payout</strong> for that placement.
        </li>
        <li>
          If the comment stays live for 48 hours, the creator is paid 95% of the placement price and
          PaidReply keeps 5%.
        </li>
      </ul>
      <h2 className="pt-4 font-heading text-2xl text-foreground">Creator responsibility</h2>
      <p>
        Creators are responsible for their own taxes and for following subreddit rules and Reddit&apos;s policies,
        including disclosure of paid partnerships. PaidReply does not guarantee that a placement will remain live,
        receive votes, or drive sales.
      </p>
    </LegalPage>
  );
}
