# PaidReply cloud social image

The social image is the user-supplied **PaidReply in the Clouds.png**, resized
directly to 1200 ? 630 pixels and losslessly encoded as an optimized static PNG.
The original artwork, typography and composition are retained.

Production file: public/paidreply-reddit-marketing-clouds-og.png.

Public URL:
https://www.paidreply.app/paidreply-reddit-marketing-clouds-og.png.

All six public pages use this one image for Open Graph and Twitter cards via
src/lib/seo.ts. The image has descriptive cloud-specific alt text, PNG type
and exact dimensions. Search titles, descriptions, canonicals and website UI
remain unchanged.

The previous artwork, aliases, vector master, previews, generation script and
package command have been removed. There is no runtime artwork generator or
file-based metadata image to override the configured cloud image. The new URL
distinguishes it from previously cached social artwork.

## Verification

Run npm.cmd run build and npm.cmd run lint. Start the production server on
port 3100 and run npm.cmd run check:seo. The check validates every public page's
image URL and alt text, fetches the PNG, checks its dimensions/type/size and
confirms retired image endpoints return 404.

After deployment, open the public image URL without signing in. Run the SEO
check with SITE_CHECK_URL=https://www.paidreply.app to verify deployed metadata.
Social platforms may retain cached cards for previously shared pages; refresh
their preview cache where supported. Local changes do not publish themselves
to Vercel or remove images cached by external services.
