import type { SVGProps } from "react";

/**
 * The HelloQuez mark: a raised hand whose finger web reads as an H,
 * with a Q-shaped lens in the palm. Monochrome so it works on any surface.
 */
export function BrandMark({ size = 32, ...props }: SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <defs>
        <mask id="hq-hand-cut">
          <rect width="64" height="64" fill="#fff" />
          <circle cx="37" cy="40.5" r="6.2" fill="#000" />
          <circle cx="37" cy="40.5" r="3.1" fill="#fff" />
          <path
            d="M41 44.6 43.2 47.8"
            fill="none"
            stroke="#000"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </mask>
      </defs>
      <g mask="url(#hq-hand-cut)">
        <rect x="14" y="31" width="36" height="21" rx="6" />
        <rect x="15.5" y="13" width="7" height="27" rx="3.5" />
        <rect x="24.5" y="6" width="7" height="34" rx="3.5" />
        <rect x="33.5" y="9" width="7" height="31" rx="3.5" />
        <rect x="42.5" y="16" width="7" height="24" rx="3.5" />
        <rect x="18.5" y="23" width="10" height="4.2" rx="1" />
        <rect
          x="11.5"
          y="30.5"
          width="7.4"
          height="17"
          rx="3.7"
          transform="rotate(-35 15.2 39)"
        />
      </g>
    </svg>
  );
}
