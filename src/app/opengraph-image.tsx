import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const alt = "PaidReply — fund a brief, disclosed Reddit placements from creator accounts";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const logo = await readFile(join(process.cwd(), "public/images/paidreply-logo-original.png"));
const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;
const [bodyFont, displayFont] = await Promise.all([
  readFile(join(process.cwd(), "src/app/fonts/AlbertSans-Social.ttf")),
  readFile(join(process.cwd(), "src/app/fonts/AlumniSans-Social.ttf")),
]);

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#000000",
          color: "#f5f5f5",
          padding: "64px 72px",
          fontFamily: "Albert Sans",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          {/* ImageResponse renders native image elements rather than next/image. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoSrc} width={44} height={44} alt="" style={{ borderRadius: 10 }} />
          <span style={{ fontSize: 28, fontWeight: 400 }}>PaidReply</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontFamily: "Alumni Sans", fontWeight: 700, fontSize: 72, lineHeight: 1.05 }}>Reddit that sells.</div>
          <div style={{ fontFamily: "Alumni Sans", fontWeight: 700, fontSize: 48, lineHeight: 1.1, color: "#a3a3a3" }}>
            Without the risk.
          </div>
          <div style={{ fontSize: 24, color: "#a3a3a3", maxWidth: 820 }}>
            Fund a brief. Vetted creators answer existing threads from their own accounts. Every placement disclosed.
            $50 for 2 placements.
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Albert Sans", data: bodyFont, weight: 400, style: "normal" },
        { name: "Alumni Sans", data: displayFont, weight: 700, style: "normal" },
      ],
    },
  );
}
