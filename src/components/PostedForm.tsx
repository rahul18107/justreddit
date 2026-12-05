import { markPosted } from "@/app/actions";
import { disclosure } from "@/lib/marketplace";
import { ActionForm } from "./ActionForm";

export function PostedForm({ id, brand }: { id: string; brand: string }) {
  return <ActionForm action={markPosted} submit="Mark as posted" className="mt-6">
    <input type="hidden" name="placement_id" value={id} />
    <label>Live comment permalink<input name="comment_permalink" type="url" required placeholder="https://www.reddit.com/r/…/comments/…/…/…/" maxLength={2048} /></label>
    <label>Full comment, including the required first line<textarea name="comment_text" rows={6} required defaultValue={`${disclosure(brand)}\n\n`} maxLength={10000} /></label>
    <label className="check-label"><input type="checkbox" name="firsthand" required />I have used the product, this is my own honest answer, the first line discloses the partnership, and this comment contains no links.</label>
  </ActionForm>;
}
