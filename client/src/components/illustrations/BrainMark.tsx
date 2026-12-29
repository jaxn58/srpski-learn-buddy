import * as React from "react";
import { cn } from "../../lib/utils";

type BrainMarkProps = {
  className?: string;
  title?: string;
};

/** Hand-drawn brain used everywhere the AI Learn Buddy appears. */
export function BrainMark({ className, title }: BrainMarkProps) {
  return (
    <svg
      className={cn("inline-block h-6 w-7 shrink-0", className)}
      viewBox="0 0 64 52"
      role={title ? "img" : "presentation"}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <path
        d="M31 12c-3.2-4.2-10.2-4.4-13.2-.2-4.6-.6-8.4 3.2-7.6 7.6-3.8 2.2-4.2 8-.6 10.6-1.2 4.4 2.2 8.4 6.6 8.2 1.6 3.6 6.8 4.6 9.6 1.8"
        fill="var(--brain)"
        stroke="var(--stroke)"
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d="M33 12c3.2-4.2 10.2-4.4 13.2-.2 4.6-.6 8.4 3.2 7.6 7.6 3.8 2.2 4.2 8 .6 10.6 1.2 4.4-2.2 8.4-6.6 8.2-1.6 3.6-6.8 4.6-9.6 1.8"
        fill="var(--brain)"
        stroke="var(--stroke)"
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path d="M32 11.5c.4 8 .2 18-.2 28.5" fill="none" stroke="var(--stroke)" strokeWidth="2.2" strokeLinecap="round" />
      <path
        d="M18 18c3.2.2 5.2 2.2 5 5.2M14.5 28c3.4-.4 6.2 1.2 6.6 4.2M22 36c2.2-1.6 4.6-1.4 6.2.4"
        fill="none"
        stroke="var(--stroke)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M46 18c-3.2.2-5.2 2.2-5 5.2M49.5 28c-3.4-.4-6.2 1.2-6.6 4.2M42 36c-2.2-1.6-4.6-1.4-6.2.4"
        fill="none"
        stroke="var(--stroke)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
