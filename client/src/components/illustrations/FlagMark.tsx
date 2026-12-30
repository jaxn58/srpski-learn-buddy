import * as React from "react";
import { useId } from "react";
import { cn } from "../../lib/utils";

type FlagMarkProps = {
  className?: string;
  title?: string;
};

/** Hand-drawn Serbian flag mark used in nav, mobile menu, and homepage header.
 *  Drawing matches client/src/components/illustrations/flag-mark.svg and /favicon.svg. */
export function FlagMark({ className, title = "Flag of Serbia" }: FlagMarkProps) {
  const uid = useId().replace(/:/g, "");
  const clipId = `flag-clip-${uid}`;
  const roughId = `flag-rough-${uid}`;

  return (
    <svg
      className={cn("lw-logo-mark h-10 w-10 shrink-0", className)}
      viewBox="0 0 48 48"
      role="img"
      aria-label={title}
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M11 3.5C20 2.8 29 3.1 37.2 3.6c4.2.3 6.8 3 7.1 7.2.5 9.1.3 18.6-.1 26.7-.3 4.3-3 6.8-7.2 7.1-8.6.6-17.4.5-25.8-.1-4.3-.3-6.7-2.9-7-7.2-.6-8.5-.5-18.2 0-26.8.3-4.1 2.7-6.5 7-7z" />
        </clipPath>
        <filter id={roughId} x="-8%" y="-8%" width="116%" height="116%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
      <g clipPath={`url(#${clipId})`} filter={`url(#${roughId})`}>
        <rect x="0" y="0" width="48" height="16" fill="var(--flag-red)" />
        <rect x="0" y="16" width="48" height="16" fill="var(--flag-blue)" />
        <rect x="0" y="32" width="48" height="16" fill="var(--flag-white)" />
        <g
          fill="var(--flag-gold)"
          stroke="var(--flag-white)"
          strokeWidth="0.4"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          <path d="M22.5 21.5C18 18 13 15.4 8 16.8c1.1 2.8 2.8 4.1 4.4 4.6-2.1.3-3.3.5-4.1 1.5 2 2 4.2 2.6 5.7 2.7-1.6.8-2.6 1.5-2.8 2.5 2.6 1.7 5.6 1.6 8 1.1l2.3 2z" />
          <path d="M25.5 21.5c4.5-3.5 9.5-6.1 14.5-4.7-1.1 2.8-2.8 4.1-4.4 4.6 2.1.3 3.3.5 4.1 1.5-2 2-4.2 2.6-5.7 2.7 1.6.8 2.6 1.5 2.8 2.5-2.6 1.7-5.6 1.6-8 1.1l-2.3 2z" />
          <path d="M21 32l-2.1 7.3 3.1-1.2 2 2.5 2.1-2.5 3 1.2L27 32z" />
          <path d="M20.5 24c-.4-4.1-.8-5.5-2.4-7.5-1.8-2.2-.6-5.1 1.6-5.1 1.4 0 2.2 1 2.6 2.2l1.7 3.6 1.7-3.6c.4-1.2 1.3-2.2 2.7-2.2 2.2 0 3.3 2.9 1.5 5.1-1.6 2-2 3.4-2.4 7.5.9 6.5-.6 10-3.5 10s-4.4-3.5-3.5-10z" />
          <path d="M16.9 10.3l-.7-2.8 1.8 1 1.2-2.1 1.1 2 1.6-.9-.4 2.9zM25.5 10.5l-.3-2.9 1.6.9 1.1-2 1.3 2 1.6-1-.5 3z" />
          <path d="M18.2 14.1l-2.6 1 2.7 1.1M29.8 14.1l2.6 1-2.7 1.1" fill="none" />
          <path d="M18.3 22.5h11.4v7.3c0 2.6-2.8 4.4-5.7 6-2.9-1.6-5.7-3.4-5.7-6z" fill="var(--flag-red)" stroke="none" />
          <path d="M24 23.4v11.4M19.2 28h9.6" fill="none" strokeWidth="2.6" stroke="var(--flag-white)" />
          <circle cx="19.5" cy="13.8" r=".45" fill="var(--stroke)" stroke="none" />
          <circle cx="28.5" cy="13.8" r=".45" fill="var(--stroke)" stroke="none" />
        </g>
      </g>
      <path
        d="M11 3.5C20 2.8 29 3.1 37.2 3.6c4.2.3 6.8 3 7.1 7.2.5 9.1.3 18.6-.1 26.7-.3 4.3-3 6.8-7.2 7.1-8.6.6-17.4.5-25.8-.1-4.3-.3-6.7-2.9-7-7.2-.6-8.5-.5-18.2 0-26.8.3-4.1 2.7-6.5 7-7z"
        fill="none"
        stroke="#3B2A22"
        strokeWidth="1"
        strokeOpacity="0.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
