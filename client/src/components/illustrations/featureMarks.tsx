import * as React from "react";
import { cn } from "../../lib/utils";

type FeatureMarkProps = {
  className?: string;
  /** Optical scale of the drawing. The CSS box stays the layout size. */
  scale?: number;
  /** Recolor contours with currentColor. Fills stay Nina's colors. */
  tone?: "current";
};

function FeatureMarkSvg({
  className,
  scale = 1,
  tone,
  children,
}: FeatureMarkProps & { children: React.ReactNode }) {
  return (
    <svg
      className={cn("inline-block max-w-full", tone === "current" && "mark-tone-current", className)}
      viewBox="0 0 64 52"
      fill="none"
      role="presentation"
      aria-hidden="true"
      style={scale === 1 ? undefined : { overflow: "visible", minWidth: 0, minHeight: 0 }}
    >
      {scale === 1 ? (
        children
      ) : (
        <g transform={`translate(32 26) scale(${scale}) translate(-32 -26)`}>{children}</g>
      )}
    </svg>
  );
}

/** Stacked lesson cards for the structured course. */
export function CourseMark({ className, scale }: FeatureMarkProps) {
  return (
    <FeatureMarkSvg className={className} scale={scale}>
      <g transform="translate(3 9) rotate(-7 30 30)">
        <rect x="12" y="21" width="36" height="20" rx="4" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
      </g>
      <g transform="translate(1.5 4.5) rotate(-3.5 30 30)">
        <rect x="12" y="21" width="36" height="20" rx="4" fill="var(--gold-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
      </g>
      <g transform="rotate(1 30 26)">
        <rect x="12" y="12" width="36" height="20" rx="4" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M16.5 16.5c6-.8 13-.9 19-.4" fill="none" stroke="var(--gold-soft)" strokeWidth="2" strokeLinecap="round" />
        <path d="M22 29.5V17.5" fill="none" stroke="var(--stroke)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M23 18c2.2-1 4.2-1 6.2 0s3.8 1 5.6.2v6c-1.8.8-3.6.6-5.6-.2s-4-1-6.2 0z" fill="var(--flag-red)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M23 21.2c2.2-1 4.2-1 6.2 0s3.8 1 5.6.2" fill="none" stroke="var(--blue)" strokeWidth="1.6" strokeLinecap="round" />
      </g>
    </FeatureMarkSvg>
  );
}

/** Book with bookmark for the Knowledge Base / My Library. */
export function KnowledgeBaseMark({ className, scale }: FeatureMarkProps) {
  return (
    <FeatureMarkSvg className={className} scale={scale}>
      <g transform="rotate(-6 32 27)">
        <path d="M44 9.5h3.2c1 0 1.8.8 1.8 1.8v29.4c0 1-.8 1.8-1.8 1.8H44z" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M45.8 14v24M47.4 14v24" fill="none" stroke="var(--line)" strokeWidth="1.2" />
        <path d="M17 8.5c0-1.4 1.1-2.5 2.5-2.5H44v36H19.5c-1.4 0-2.5-1.1-2.5-2.5z" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M21.5 6.2v35.6" fill="none" stroke="var(--stroke)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M17.2 12c0-1.6.6-3.4 2.2-4.6v33.2c-1.6-1.2-2.2-3-2.2-4.6z" fill="var(--blue)" opacity="0.18" stroke="none" />
        <path d="M26 11.5c4-.6 8-.7 12-.3" fill="none" stroke="var(--blue-soft)" strokeWidth="2" strokeLinecap="round" />
        <path d="M31.5 6v16.5l4.3-3.4 4.3 3.4V6z" fill="var(--brain)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M33.6 8.5v8" fill="none" stroke="#FBE3E0" strokeWidth="1.6" strokeLinecap="round" />
      </g>
      <path d="M54 6.5c.3 2.2 1.2 3.1 3.4 3.4-2.2.3-3.1 1.2-3.4 3.4-.3-2.2-1.2-3.1-3.4-3.4 2.2-.3 3.1-1.2 3.4-3.4z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    </FeatureMarkSvg>
  );
}

/** Paperclip holding a photo for chat attachments. */
export function AttachmentsMark({ className, scale }: FeatureMarkProps) {
  return (
    <FeatureMarkSvg className={className} scale={scale}>
      <g transform="rotate(9 46 24)">
        <rect x="34" y="9" width="26" height="23" rx="3" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M36.6 28.5l6.2-7.2 4.3 4.6 3.2-3.4 7.1 6.2c-.3 1.2-1.2 1.8-2.6 1.8H39.2c-1.4 0-2.4-.7-2.6-2z" fill="#B9DCC2" stroke="none" />
        <path d="M36.6 28.5l6.2-7.2 4.3 4.6 3.2-3.4 7.1 6.2" fill="none" stroke="var(--stroke)" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx="53.5" cy="15" r="2.6" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
      </g>
      <g transform="translate(-6 4) rotate(-10 30 28) scale(0.84) translate(5 5)">
        <path d="M40 17.5 L25.5 32 a4.4 4.4 0 0 0 6.2 6.2 L46 24 a8.2 8.2 0 0 0 -11.6 -11.6 L18.6 28.2 a11.8 11.8 0 0 0 16.7 16.7 L48.5 31.7" fill="none" stroke="var(--stroke)" strokeWidth="8.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M40 17.5 L25.5 32 a4.4 4.4 0 0 0 6.2 6.2 L46 24 a8.2 8.2 0 0 0 -11.6 -11.6 L18.6 28.2 a11.8 11.8 0 0 0 16.7 16.7 L48.5 31.7" fill="none" stroke="var(--brain)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </FeatureMarkSvg>
  );
}

/** Four plan tiles for pricing and subscriptions. */
export function PlansMark({ className, scale }: FeatureMarkProps) {
  return (
    <FeatureMarkSvg className={className} scale={scale}>
      <g transform="rotate(-6 20.0 14.5)">
        <rect x="10.5" y="5" width="19" height="19" rx="4.5" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M20.0 12.3c-1.6-1.3-3.6-1.6-5.6-1.2v6.6c2-.4 4-.1 5.6 1.2 1.6-1.3 3.6-1.6 5.6-1.2v-6.6c-2-.4-4-.1-5.6 1.2z" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M20.0 12.3v6.6" fill="none" stroke="var(--stroke)" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" />
      </g>
      <g transform="rotate(5 44.0 15.0)">
        <rect x="34.5" y="5.5" width="19" height="19" rx="4.5" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M38.5 10.5h11c.8 0 1.5.7 1.5 1.5v4.5c0 .8-.7 1.5-1.5 1.5h-4l-2.8 2.3.4-2.3h-4.6c-.8 0-1.5-.7-1.5-1.5V12.0c0-.8.7-1.5 1.5-1.5z" fill="var(--brain)" stroke="var(--stroke)" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx="41.4" cy="14.2" r="0.8" fill="var(--stroke)" />
        <circle cx="44.0" cy="14.2" r="0.8" fill="var(--stroke)" />
        <circle cx="46.6" cy="14.2" r="0.8" fill="var(--stroke)" />
      </g>
      <g transform="rotate(4 19.5 37.5)">
        <rect x="10" y="28" width="19" height="19" rx="4.5" fill="var(--brain)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M21.0 31.5l-5 6.8h3.4l-1 5.2 5.2-7h-3.4z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
      </g>
      <g transform="rotate(-5 43.5 37.0)">
        <rect x="34" y="27.5" width="19" height="19" rx="4.5" fill="var(--green-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M43.5 31.2l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
      </g>
    </FeatureMarkSvg>
  );
}

/** Lightning bolt for AI Energy display and top-ups. */
export function EnergyMark({ className, scale, contour = false }: FeatureMarkProps & { contour?: boolean }) {
  return (
    <FeatureMarkSvg className={className} scale={scale}>
      <path
        d="M40 0.5 L8.5 30.5 h15 L21 51.5 L55.5 20 H40 Z"
        fill="#FDF3D6"
        stroke={contour ? "var(--stroke)" : "none"}
        strokeWidth={contour ? 1.6 : undefined}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path d="M39 2.5 L11.5 30 h13.5 L23 50 L52.5 21 H38.5 Z" fill="var(--gold-soft)" stroke="none" />
      <path d="M37.5 5.5 L16.5 29 h11.3 L26 46.5 L47.5 22.5 H36.2 Z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M34.8 10.5 L23.5 24.5" fill="none" stroke="var(--gold-soft)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M52.5 6.5c.25 1.9 1 2.65 2.9 2.9-1.9.25-2.65 1-2.9 2.9-.25-1.9-1-2.65-2.9-2.9 1.9-.25 2.65-1 2.9-2.9z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M10.5 36.5c.22 1.6.85 2.25 2.45 2.45-1.6.22-2.25.85-2.45 2.45-.22-1.6-.85-2.25-2.45-2.45 1.6-.22 2.25-.85 2.45-2.45z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" />
    </FeatureMarkSvg>
  );
}

/** Open book with a flashcard for the vocabulary trainer. */
export function VocabularyMark({ className, scale }: FeatureMarkProps) {
  return (
    <FeatureMarkSvg className={className} scale={scale}>
      <g transform="rotate(7 45 12)">
        <rect x="36" y="3.5" width="18" height="13" rx="2.5" fill="var(--brain)" stroke="var(--stroke)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M40 9.5h9" fill="none" stroke="var(--stroke)" strokeWidth="1.6" strokeLinecap="round" />
      </g>
      <path d="M32 16c-4.5-3.8-11.5-5-20.5-4v28.5c9-1 16 .2 20.5 4 4.5-3.8 11.5-5 20.5-4V12c-9-1-16 .2-20.5 4z" fill="var(--gold-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M11.5 43.2c9-1 16 .2 20.5 4 4.5-3.8 11.5-5 20.5-4v2.2c-9-1-16 .2-20.5 4-4.5-3.8-11.5-5-20.5-4z" fill="var(--line)" stroke="var(--stroke)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M32 16v28.5" fill="none" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M17 20.5c4.2-.3 7.8.4 10.5 2M17 27c4.2-.3 7.8.4 10.5 2M17 33.5c4.2-.3 7.8.4 10.5 2" fill="none" stroke="var(--stroke)" strokeWidth="2" strokeLinecap="round" />
      <path d="M47 20.5c-4.2-.3-7.8.4-10.5 2M47 27c-4.2-.3-7.8.4-10.5 2M47 33.5c-4.2-.3-7.8.4-10.5 2" fill="none" stroke="var(--stroke)" strokeWidth="2" strokeLinecap="round" />
    </FeatureMarkSvg>
  );
}

/** Open vocabulary book with a small gold star for the vocabulary quiz. */
export function VocabularyQuizMark({ className, scale }: FeatureMarkProps) {
  return (
    <FeatureMarkSvg className={className} scale={scale}>
      <g transform="rotate(7 45 12)"><rect x="36" y="3.5" width="18" height="13" rx="2.5" fill="#F4C7C2" stroke="#3B2A22" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /><path d="M40 9.5h9" fill="none" stroke="#3B2A22" strokeWidth="1.6" strokeLinecap="round" /></g><path d="M32 16c-4.5-3.8-11.5-5-20.5-4v28.5c9-1 16 .2 20.5 4 4.5-3.8 11.5-5 20.5-4V12c-9-1-16 .2-20.5 4z" fill="#FBEBC0" stroke="#3B2A22" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" /><path d="M11.5 43.2c9-1 16 .2 20.5 4 4.5-3.8 11.5-5 20.5-4v2.2c-9-1-16 .2-20.5 4-4.5-3.8-11.5-5-20.5-4z" fill="#E6D7C3" stroke="#3B2A22" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /><path d="M32 16v28.5" fill="none" stroke="#3B2A22" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" /><path d="M17 20.5c4.2-.3 7.8.4 10.5 2M17 27c4.2-.3 7.8.4 10.5 2M17 33.5c4.2-.3 7.8.4 10.5 2" fill="none" stroke="#3B2A22" strokeWidth="2" strokeLinecap="round" /><path d="M47 20.5c-4.2-.3-7.8.4-10.5 2M47 27c-4.2-.3-7.8.4-10.5 2M47 33.5c-4.2-.3-7.8.4-10.5 2" fill="none" stroke="#3B2A22" strokeWidth="2" strokeLinecap="round" /><path d="M46.20 25.00 L49.00 31.74 L56.28 32.32 L50.74 37.07 L52.43 44.18 L46.20 40.37 L39.97 44.18 L41.66 37.07 L36.12 32.32 L43.40 31.74 Z" fill="#FFFCF6" stroke="#FFFCF6" strokeWidth="4.6" strokeLinejoin="round" strokeLinecap="round" /><path d="M46.20 25.00 L49.00 31.74 L56.28 32.32 L50.74 37.07 L52.43 44.18 L46.20 40.37 L39.97 44.18 L41.66 37.07 L36.12 32.32 L43.40 31.74 Z" fill="#F3C64F" stroke="#3B2A22" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
    </FeatureMarkSvg>
  );
}

/** Speaker with sound waves for audio and pronunciation. */
export function AudioMark({ className, scale, tone, playing = false }: FeatureMarkProps & { playing?: boolean }) {
  const speakerFill = playing ? "var(--primary)" : "var(--flag-blue)";
  const speakerStroke = playing ? "var(--primary)" : "var(--stroke)";
  return (
    <FeatureMarkSvg className={className} scale={scale} tone={playing ? undefined : tone}>
      <path d="M42 4.5h15c1.7 0 3 1.3 3 3v6c0 1.7-1.3 3-3 3h-7.5l-4 3.3.6-3.3H42c-1.7 0-3-1.3-3-3v-6c0-1.7 1.3-3 3-3z" fill="var(--brain)" stroke="var(--stroke)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="45.5" cy="10.5" r="1.2" fill="var(--stroke)" />
      <circle cx="49.5" cy="10.5" r="1.2" fill="var(--stroke)" />
      <circle cx="53.5" cy="10.5" r="1.2" fill="var(--stroke)" />
      <path d="M6.5 24c0-1.1.9-2 2-2h6L25.5 13.6c1.2-1 3-.1 3 1.4v25c0 1.5-1.8 2.4-3 1.4L14.5 33h-6c-1.1 0-2-.9-2-2z" fill={speakerFill} stroke={speakerStroke} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M9 24.5h4.5" fill="none" stroke="var(--blue-soft)" strokeWidth="2" strokeLinecap="round" />
      <path d="M34.5 22.5a8 8 0 0 1 0 12" fill="none" stroke={speakerStroke} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M40 18a14.5 14.5 0 0 1 0 21" fill="none" stroke={speakerStroke} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
    </FeatureMarkSvg>
  );
}

/** Trophy for progress, XP, and badges. */
export function ProgressMark({ className, scale }: FeatureMarkProps) {
  return (
    <FeatureMarkSvg className={className} scale={scale}>
      <path d="M19.5 11H11v4.2c0 4.8 3.5 8.2 8.8 8.8" fill="none" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M44.5 11H53v4.2c0 4.8-3.5 8.2-8.8 8.8" fill="none" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M19 6h26v13c0 7.4-5.4 13-13 13S19 26.4 19 19z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M40.5 6.2H45v12.8c0 6.6-4.4 11.8-11 12.8 4.2-2.4 6.5-6.6 6.5-12z" fill="#E4B23A" stroke="none" />
      <path d="M40.5 6.2H45v12.8c0 6.6-4.4 11.8-11 12.8" fill="none" stroke="none" />
      <path d="M23.5 10.5v7" fill="none" stroke="var(--gold-soft)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M32 11.2l2.1 4.3 4.7.7-3.4 3.3.8 4.7-4.2-2.2-4.2 2.2.8-4.7-3.4-3.3 4.7-.7z" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M32 32v6.5" fill="none" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M23.5 45.5c0-3.8 3.4-6.8 8.5-6.8s8.5 3 8.5 6.8z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M20.5 46.5h23" fill="none" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
    </FeatureMarkSvg>
  );
}
