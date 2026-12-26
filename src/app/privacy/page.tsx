import { pageMetadata } from "@/lib/seo";
import { LegalPage } from "@/components/LegalPage";

export const metadata = pageMetadata("/privacy");

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy">
      <p>
        PaidReply collects information to run the waitlist, understand website usage and, later, manage placements and payouts.
      </p>
      <h2 className="pt-4 font-heading text-2xl text-foreground">What we collect</h2>
      <ul className="list-disc space-y-2 pl-5">
        <li>
          <strong className="text-foreground">Waitlist:</strong> your email address, whether you are joining as a brand
          or creator, how you signed up, and the time you joined
        </li>
        <li>
          <strong className="text-foreground">Google sign-in, when enabled:</strong> Google shares your basic account
          profile and email with Supabase Auth. We use the verified email and your selected type to save your waitlist entry.
          We do not request access to Gmail or Google Drive.
        </li>
        <li>
          <strong className="text-foreground">Technical:</strong> temporary authentication cookies used to complete
          Google sign-in. The sign-in session is cleared after the waitlist signup.
        </li>
        <li>
          <strong className="text-foreground">Website measurement:</strong> we use Google Tag Manager to load
          configured measurement tags. Depending on the tags enabled, these may collect page views and
          browser or device information and may use cookies.
        </li>
      </ul>
      <h2 className="pt-4 font-heading text-2xl text-foreground">Why we collect it</h2>
      <ul className="list-disc space-y-2 pl-5">
        <li>To contact you about early access and onboarding</li>
        <li>To understand how visitors use the website and improve it</li>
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
        Waitlist entries are stored in Supabase so we can contact you about early access. To request deletion,
        contact the founder through the profile linked on the homepage and include the email you used to sign up.
        If you use Google sign-in, deletion can also include the associated Supabase Auth account.
        Earlier versions of the form saved entries only in this browser under paidreply_waitlist or justreddit_waitlist.
        Those older entries are not automatically uploaded; clear this site&apos;s browser data to remove them locally.
      </p>
    </LegalPage>
  );
}
