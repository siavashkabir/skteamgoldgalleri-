import type { CSSProperties } from "react";
import type { StorefrontDecoration } from "@/lib/storefront-decorations";

type Placement = { x: number; y: number; size: number; rotate: number };

const layouts: Placement[][] = [
  [{ x: 8, y: 12, size: 96, rotate: -12 }, { x: 75, y: 25, size: 135, rotate: 12 }, { x: 35, y: 70, size: 75, rotate: 8 }],
  [{ x: 6, y: 10, size: 95, rotate: 0 }, { x: 6, y: 42, size: 115, rotate: 18 }, { x: 6, y: 75, size: 85, rotate: -12 }],
  [{ x: 8, y: 15, size: 110, rotate: 15 }, { x: 42, y: 40, size: 65, rotate: -10 }, { x: 80, y: 72, size: 125, rotate: 18 }],
  [{ x: 7, y: 10, size: 90, rotate: -15 }, { x: 80, y: 12, size: 90, rotate: 15 }, { x: 7, y: 75, size: 90, rotate: 15 }, { x: 80, y: 75, size: 90, rotate: -15 }],
  [{ x: 12, y: 23, size: 130, rotate: -8 }, { x: 68, y: 15, size: 85, rotate: 12 }, { x: 53, y: 65, size: 120, rotate: -12 }],
  [{ x: 12, y: 70, size: 95, rotate: -8 }, { x: 42, y: 70, size: 95, rotate: 0 }, { x: 72, y: 70, size: 95, rotate: 8 }],
  [{ x: 74, y: 5, size: 145, rotate: 15 }, { x: 58, y: 24, size: 75, rotate: -8 }, { x: 79, y: 42, size: 65, rotate: 25 }],
  [{ x: 7, y: 70, size: 85, rotate: -15 }, { x: 28, y: 52, size: 100, rotate: -5 }, { x: 52, y: 34, size: 115, rotate: 5 }, { x: 75, y: 16, size: 130, rotate: 15 }],
  [{ x: 6, y: 27, size: 120, rotate: -20 }, { x: 78, y: 27, size: 120, rotate: 20 }, { x: 6, y: 72, size: 75, rotate: 10 }, { x: 82, y: 72, size: 75, rotate: -10 }],
  [{ x: 18, y: 17, size: 125, rotate: -10 }, { x: 67, y: 38, size: 100, rotate: 20 }, { x: 27, y: 68, size: 85, rotate: -20 }],
];

export default function Decoration({
  decoration,
  fixed = false,
}: {
  decoration: StorefrontDecoration | null;
  fixed?: boolean;
}) {
  if (!decoration) return null;
  const placements = layouts[decoration.variant - 1];
  if (!placements) throw new Error("طرح تزیینی فروشگاه معتبر نیست.");
  return (
    <div aria-hidden="true" className={`storefront-decoration ${fixed ? "storefront-decoration-fixed" : ""}`}>
      {placements.map((placement, index) => (
        <svg
          className={`decoration-motion decoration-motion-${decoration.variant} decoration-${decoration.industry}`}
          fill="none"
          key={index}
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.5"
          style={{
            left: `${placement.x}%`,
            top: `${placement.y}%`,
            width: placement.size,
            height: placement.size,
            transform: `rotate(${placement.rotate}deg)`,
            "--decoration-rotation": `${placement.rotate}deg`,
          } as CSSProperties}
          viewBox="0 0 48 48"
        >
          <Motif
            industry={decoration.industry}
            motif={(decoration.variant - 1 + index) % (decoration.industry === "gold" && decoration.variant <= 3 ? 3 : 8)}
          />
        </svg>
      ))}
    </div>
  );
}

export function Motif({ industry, motif }: { industry: StorefrontDecoration["industry"]; motif: number }) {
  if (industry === "general") {
    if (motif === 0) return <><circle cx="24" cy="24" r="16" /><circle cx="24" cy="24" r="8" /><path d="M24 3v5M24 40v5M3 24h5M40 24h5" /></>;
    if (motif === 1) return <><path d="M24 5c1 10 5 14 15 19-10 5-14 9-15 19-1-10-5-14-15-19C19 19 23 15 24 5z" /><circle cx="24" cy="24" r="3" /></>;
    if (motif === 2) return <><path d="M8 36C7 17 20 9 39 8c0 19-8 32-27 31M10 40l23-23M18 31l-2-9M23 26l9-2" /></>;
    if (motif === 3) return <><circle cx="24" cy="24" r="13" /><path d="M24 4v7M24 37v7M4 24h7M37 24h7M10 10l5 5M33 33l5 5M38 10l-5 5M15 33l-5 5" /></>;
    if (motif === 4) return <><path d="M5 24c8-12 30-12 38 0-8 12-30 12-38 0Z" /><circle cx="24" cy="24" r="5" /></>;
    if (motif === 5) return <><path d="M24 5 42 17v14L24 43 6 31V17zM6 17l18 11 18-11M24 28v15" /></>;
    if (motif === 6) return <><path d="M8 34c8-15 24-15 32 0M12 26c6-11 18-11 24 0M17 18c4-7 10-7 14 0" /><circle cx="24" cy="37" r="2" /></>;
    return <><path d="M24 5c4 8 11 10 18 12-3 13-9 21-18 26C15 38 9 30 6 17c7-2 14-4 18-12Z" /><path d="m16 24 5 5 11-11" /></>;
  }
  if (industry === "gold") {
    if (motif === 0) return <><path d="M7 16h34l-17 25zM7 16l7-9h20l7 9M14 7l4 9 6 25 6-25 4-9M18 16h12" /></>;
    if (motif === 1) return <><circle cx="24" cy="28" r="13" /><path d="M16 12h16l-8 10zM16 12l4-6h8l4 6M20 6l4 6 4-6" /></>;
    if (motif === 2) return <><path d="M24 4c2 11 5 15 16 20-11 5-14 9-16 20-2-11-5-15-16-20C19 19 22 15 24 4zM7 5v8M3 9h8M39 34v9M35 38h8" /></>;
    if (motif === 3) return <><circle cx="24" cy="25" r="13" /><circle cx="24" cy="25" r="8" /><path d="m19 11 5-7 5 7" /></>;
    if (motif === 4) return <><path d="M7 13h34v22H7zM7 13l17 15 17-15M7 35l12-12M41 35 29 23" /><circle cx="24" cy="8" r="3" /></>;
    if (motif === 5) return <><path d="M12 12c0 8 5 12 12 12s12-4 12-12M12 12c0-4 3-7 6-7s6 3 6 7c0-4 3-7 6-7s6 3 6 7" /><circle cx="24" cy="32" r="7" /><path d="M24 24v1" /></>;
    if (motif === 6) return <><path d="M7 18 17 7h14l10 11-17 23zM7 18h34M17 7l7 34L31 7" /></>;
    return <><path d="M14 8c-5 3-5 9 0 12 5 3 5 9 0 12s-5 9 0 12M34 8c-5 3-5 9 0 12 5 3 5 9 0 12s-5 9 0 12" /><circle cx="24" cy="24" r="6" /></>;
  }
  if (industry === "medical") {
    if (motif === 0) return <><path d="M3 25h10l4-9 6 18 5-12 3 3h14" /><path d="M8 11h32v27H8z" /></>;
    if (motif === 1) return <><path d="M12 8v8a9 9 0 0 0 18 0V8M9 8h6M27 8h6M21 25v5a9 9 0 0 0 18 0v-3" /><circle cx="39" cy="24" r="3" /></>;
    if (motif === 2) return <><rect x="7" y="7" width="34" height="34" rx="8" /><path d="M20 14h8v6h6v8h-6v6h-8v-6h-6v-8h6z" /></>;
    if (motif === 3) return <><path d="M24 39S6 29 6 18c0-9 12-13 18-4 6-9 18-5 18 4 0 11-18 21-18 21Z" /><path d="M9 24h8l3-6 4 12 4-8 2 2h9" /></>;
    if (motif === 4) return <><rect x="11" y="7" width="26" height="34" rx="4" /><path d="M17 7V4h14v3M24 14v13M18 20h12M16 34h16" /></>;
    if (motif === 5) return <><path d="M12 11c0-7 24-7 24 0s-24 7-24 0ZM12 11v17c0 7 24 7 24 0V11M17 22h14M24 16v12" /></>;
    if (motif === 6) return <><path d="M14 8a9 9 0 0 1 13 13L16 32A9 9 0 0 1 3 19zM9 13l13 13" /><path d="M31 30h12M37 24v12" /></>;
    return <><circle cx="24" cy="24" r="18" /><path d="M24 10v5M24 33v5M10 24h5M33 24h5M16 24h5l2-5 3 10 2-5h4" /></>;
  }
  if (industry === "industrial") {
    if (motif === 0) return <><path d="m20 3 8 0 1 5 4 2 4-3 5 6-3 4 2 4 5 1v7l-5 1-2 4 3 4-5 5-4-3-4 2-1 5h-8l-1-5-4-2-4 3-5-5 3-4-2-4-5-1v-7l5-1 2-4-3-4 5-6 4 3 4-2z" /><circle cx="24" cy="24" r="7" /></>;
    if (motif === 1) return <><path d="M33 8a9 9 0 0 0-9 12L8 36a4 4 0 0 0 6 6l16-16a9 9 0 0 0 12-9l-6 4-5-5z" /><circle cx="11" cy="39" r="1" /></>;
    if (motif === 2) return <><path d="M5 41V21l12 6v-6l12 6V13h8l3 28zM5 41h38M12 33h3M21 33h3M31 33h3M31 13V6h6v7" /></>;
    if (motif === 3) return <><path d="M7 40 22 6h4l15 34M13 29h22M17 20h14M21 11h6M5 40h38" /></>;
    if (motif === 4) return <><path d="M8 11h32v26H8zM13 16h22v16H13zM18 21h12v6H18zM4 17h4M4 24h4M4 31h4M40 17h4M40 24h4M40 31h4" /></>;
    if (motif === 5) return <><path d="M7 35h34M10 35V19l14-9 14 9v16M17 35V25h14v10M24 10V5M20 5h8" /></>;
    if (motif === 6) return <><circle cx="16" cy="16" r="8" /><circle cx="32" cy="32" r="8" /><path d="M16 4v4M16 24v4M4 16h4M24 16h4M32 20v4M32 40v4M20 32h4M40 32h4" /></>;
    return <><path d="m7 39 12-12M29 17 41 5M10 5l8 3-4 4 22 22-4 4-22-22-4 4-1-8z" /><circle cx="38" cy="38" r="4" /></>;
  }
  if (industry === "automotive") {
    if (motif === 0) return <><path d="M12 8h24v13l-4 7H16l-4-7zM14 13h20M14 18h20M19 28l2 12h6l2-12" /><circle cx="24" cy="22" r="3" /></>;
    if (motif === 1) return <><circle cx="24" cy="24" r="18" /><circle cx="24" cy="24" r="7" /><path d="M24 6v11M24 31v11M6 24h11M31 24h11" /></>;
    if (motif === 2) return <><path d="M12 8v13h24V8M17 8v8M24 8v8M31 8v8M24 21v19M18 40h12" /><circle cx="24" cy="6" r="2" /></>;
    if (motif === 3) return <><path d="m6 29 4-11 5-6h18l5 6 4 11v8h-5v-4H11v4H6zM11 23h26M16 12l-3 11M32 12l3 11" /><circle cx="14" cy="29" r="2" /><circle cx="34" cy="29" r="2" /></>;
    if (motif === 4) return <><circle cx="24" cy="24" r="18" /><circle cx="24" cy="24" r="4" /><path d="M6 22h14M28 22h14M24 28v14M12 12l9 9M36 12l-9 9" /></>;
    if (motif === 5) return <><path d="M10 12h28v26H10zM15 12V8h18v4M18 22h12M24 16v12M14 38v4M34 38v4" /></>;
    if (motif === 6) return <><path d="M8 10h32v28H8zM13 16h22v12H13zM16 33h4M28 33h4M18 16l2-6M30 16l-2-6" /></>;
    return <><path d="M8 34 21 21M15 8l5 5-4 4-5-5c-2 5 1 10 6 10l15 15a4 4 0 0 0 6-6L23 16c0-5-4-9-8-8z" /><circle cx="35" cy="35" r="1" /></>;
  }
  if (motif === 0) return <><path d="M4 39 24 8l20 31zM24 8v31M15 39l9-15 9 15M4 39h40" /><path d="M8 12h7M11 8v8" /></>;
  if (motif === 1) return <><path d="M3 39 17 17l7 10 5-7 16 19zM12 25l5 4 4-3M28 22l4 4 4-1" /><circle cx="35" cy="10" r="4" /></>;
  if (motif === 2) return <><circle cx="24" cy="24" r="19" /><path d="m30 17-4 9-9 5 4-9zM24 5v4M24 39v4M5 24h4M39 24h4" /><circle cx="24" cy="24" r="2" /></>;
  if (motif === 3) return <><path d="M24 5v23a8 8 0 1 1-8-8M24 5l8 6M16 20l-4 5" /><circle cx="24" cy="4" r="2" /></>;
  if (motif === 4) return <><path d="M5 31h38l-5 8H12zM24 5v26M24 7 10 25h14M27 10l12 15H27" /><path d="M5 43c4-3 8-3 12 0 4-3 8-3 12 0 4-3 8-3 12 0" /></>;
  if (motif === 5) return <><path d="M24 43S10 28 10 19a14 14 0 1 1 28 0c0 9-14 24-14 24Z" /><circle cx="24" cy="19" r="5" /></>;
  if (motif === 6) return <><path d="M7 38V19L24 7l17 12v19H7ZM18 38V26h12v12M13 21h4M31 21h4" /></>;
  return <><path d="M4 25h40M10 25l5-12h18l5 12M14 25l4 10h12l4-10M24 8v5M18 8h12" /><path d="M8 40c5-3 10-3 16 0 6-3 11-3 16 0" /></>;
}
