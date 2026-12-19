import { useId } from "react";

export function Logo({ size = 28 }: { size?: number }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#5fd4ff" />
          <stop offset="0.5" stopColor="#6e9bff" />
          <stop offset="1" stopColor="#a58bff" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="26" height="26" rx="8" fill={`url(#${id})`} fillOpacity="0.14" stroke={`url(#${id})`} strokeWidth="1.6" />
      <path d="M8 19 L14 8 L20 19 M10.5 15 H17.5" stroke={`url(#${id})`} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
