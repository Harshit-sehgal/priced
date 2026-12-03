import { ImageResponse } from "next/og";
import { OG, OG_SIZE, OgFrame, OgLabel } from "@/lib/og-card";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "BidMore: how much is the internet worth?";

// Static card for the homepage and any page without its own image.
export default function OgImage() {
  return new ImageResponse(
    (
      <OgFrame action="First claim $5">
        <OgLabel>THE INTERNET, RANKED</OgLabel>
        <div style={{ display: "flex", fontSize: 84, fontWeight: 800, letterSpacing: -3, lineHeight: 1.05 }}>
          How much is the internet worth?
        </div>
        <div style={{ display: "flex", fontSize: 32, color: OG.soft }}>
          Pay the price on a domain&apos;s tag and your name goes on it.
        </div>
      </OgFrame>
    ),
    size,
  );
}
