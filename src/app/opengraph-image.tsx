import { ImageResponse } from "next/og";

export const alt = "JustReddit — fund a brief, disclosed Reddit placements from creator accounts";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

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
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 44,
              height: 44,
              border: "1px solid #3f3f3f",
              borderRadius: 10,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 16,
              fontFamily: "sans-serif",
              fontWeight: 700,
            }}
          >
            JR
          </div>
          <span style={{ fontSize: 28, fontFamily: "sans-serif", fontWeight: 600 }}>JustReddit</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 72, lineHeight: 1.05 }}>Reddit that sells.</div>
          <div style={{ fontSize: 48, lineHeight: 1.1, color: "#a3a3a3", fontStyle: "italic" }}>
            Without the risk.
          </div>
          <div style={{ fontSize: 24, color: "#a3a3a3", fontFamily: "sans-serif", maxWidth: 820 }}>
            Fund a brief. Vetted creators answer existing threads from their own accounts. Every placement disclosed.
            $50 for 2 placements.
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
