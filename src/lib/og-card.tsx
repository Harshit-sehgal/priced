import type { ReactNode } from "react";

/**
 * Shared frame for every share card (Open Graph image). It uses the site's
 * neumorphic palette: one soft grey surface, a raised tile, near-black ink and
 * indigo for the action. Satori renders these, so only inline styles and
 * flexbox are available here; the values mirror the tokens in globals.css.
 */
export const OG = {
  surf: "#e4e8ef",
  shade: "#c2c7d0",
  light: "#ffffff",
  ink: "#2e3440",
  soft: "#4c566a",
  accent: "#3d4fd6",
} as const;

export const OG_SIZE = { width: 1200, height: 630 };

/** Host printed on cards. Falls back to the product name when no app URL is configured. */
export function ogHost(): string {
  try {
    return process.env.NEXT_PUBLIC_APP_URL ? new URL(process.env.NEXT_PUBLIC_APP_URL).host : "BidMore";
  } catch {
    return "BidMore";
  }
}

/**
 * Raised look made from border colours: light on the top and left, shade on the
 * bottom and right. Do NOT use boxShadow here. resvg blurs every shadow in
 * software: the blurred neumorphic shadows cost about 680 ms of CPU per card
 * and hard shadows about 230 ms, against about 25 ms for this bevel. The
 * Cloudflare Worker stops a request over its CPU limit with error 1102, so a
 * shadow takes every dynamic share card offline.
 */
export function ogBevel(width: number) {
  return {
    borderTop: `${width}px solid ${OG.light}`,
    borderLeft: `${width}px solid ${OG.light}`,
    borderBottom: `${width}px solid ${OG.shade}`,
    borderRight: `${width}px solid ${OG.shade}`,
  };
}

export function OgFrame({ children, action }: { children: ReactNode; action: string }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: OG.surf,
        color: OG.ink,
        padding: "44px 56px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 30, fontWeight: 700 }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 16,
              ...ogBevel(3),
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: OG.accent,
              fontWeight: 800,
            }}
          >
            B
          </div>
          BidMore
        </div>
        <div style={{ display: "flex", fontSize: 24, color: OG.soft }}>Not the actual domain</div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 10,
          borderRadius: 40,
          ...ogBevel(5),
          padding: "36px 44px",
        }}
      >
        {children}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 26 }}>
        <div
          style={{
            display: "flex",
            borderRadius: 18,
            ...ogBevel(3),
            padding: "14px 26px",
            color: OG.accent,
            fontWeight: 700,
          }}
        >
          {action}
        </div>
        <div style={{ display: "flex", color: OG.soft }}>{ogHost()}</div>
      </div>
    </div>
  );
}

/**
 * Style for a line that holds a domain name. Domains can be 63 characters per
 * label, so long ones get a smaller size and may break anywhere instead of
 * running past the tile edge.
 */
export function ogDomainLine(text: string, base = 32): { fontSize: number; wordBreak: "break-all" } {
  const fontSize = text.length > 56 ? Math.round(base * 0.7) : text.length > 40 ? Math.round(base * 0.85) : base;
  return { fontSize, wordBreak: "break-all" };
}

/** Small uppercase label inside the tile, like "NOW" on the domain page. */
export function OgLabel({ children }: { children: ReactNode }) {
  return <div style={{ display: "flex", fontSize: 22, fontWeight: 700, letterSpacing: 2, color: OG.soft }}>{children}</div>;
}
