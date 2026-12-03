import { ImageResponse } from "next/og";
import { OG } from "@/lib/og-card";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// Same mark as the header: an indigo P on the soft grey surface.
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: OG.surf,
          color: OG.accent,
          fontSize: 112,
          fontWeight: 800,
        }}
      >
        P
      </div>
    ),
    size,
  );
}
