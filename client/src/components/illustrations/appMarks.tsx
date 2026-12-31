import * as React from "react";
import { cn } from "../../lib/utils";

type AppMarkProps = {
  className?: string;
  /** Use the simplified drawing for sizes of about 16px and below. */
  small?: boolean;
  /** Recolor the drawing with currentColor. Default keeps Nina's fixed colors. */
  tone?: "current";
};

function isSmallClass(className?: string): boolean {
  if (!className) return false;
  return /(?:^|[\s:])(?:h|w|size)-(?:2(?:\.5)?|3(?:\.5)?|4)(?:\s|$)/.test(className)
    || /(?:^|[\s:])(?:h|w)-\[(?:1[0-6])px\]/.test(className);
}

function AppMarkSvg({
  className,
  tone,
  children,
}: {
  className?: string;
  tone?: "current";
  children: React.ReactNode;
}) {
  return (
    <svg
      className={cn("inline-block max-w-full shrink-0", tone === "current" && "mark-tone-current", className)}
      viewBox="0 0 64 52"
      fill="none"
      role="presentation"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

/** home */
export function HomeMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M14 23v22a2 2 0 0 0 2 2h32a2 2 0 0 0 2-2V23" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M8 25L32 6l24 19z" fill="#D45C4E" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="26" y="30" width="12" height="17" rx="2" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <path d="M15 24v21a2 2 0 0 0 2 2h30a2 2 0 0 0 2-2V24" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M10 26L32 7l22 19h-6L32 13 16 26z" fill="#D45C4E" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M11 25L32 7l21 18" fill="none" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="26" y="31" width="12" height="16" rx="2" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="35" cy="39.5" r="1.2" fill="var(--stroke)"/>
      <rect x="18" y="29" width="5.5" height="6" rx="1.2" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="40.5" y="29" width="5.5" height="6" rx="1.2" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** trend-up */
export function TrendUpMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <rect x="10" y="31" width="10" height="15" rx="2" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="26" y="22" width="10" height="24" rx="2" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="42" y="13" width="10" height="33" rx="2" fill="#B9DCC2" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M10 22L28 11l8 5L52 6" fill="none" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M43 6h9v9" fill="none" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <rect x="11" y="31" width="9" height="14" rx="2.5" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="25" y="23" width="9" height="22" rx="2.5" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="39" y="14" width="9" height="31" rx="2.5" fill="#B9DCC2" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M8 45h48" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M11 24l14-10 9 5 17-12" fill="none" stroke="var(--green)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M11 24l14-10 9 5 17-12" fill="none" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M43 7h8v8" fill="none" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** dark-mode */
export function DarkModeMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M38 7a19 19 0 1 0 15 28A15 15 0 0 1 38 7z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="48" cy="14" r="3" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <path d="M38 10a17.5 17.5 0 1 0 14 25.5A14 14 0 0 1 38 10z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M26 16a13 13 0 0 0-3 18" fill="none" stroke="var(--gold-soft)" strokeWidth="2.2" strokeLinecap="round"/>
      <path d="M48 11c.3 2 1 2.8 3 3-2 .3-2.7 1-3 3-.3-2-1-2.7-3-3 2-.2 2.7-1 3-3z" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="43" cy="22" r="2.2" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** dictionary */
export function DictionaryMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <rect x="14" y="6" width="36" height="40" rx="4" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M14 15h36V10a4 4 0 0 0-4-4H18a4 4 0 0 0-4 4z" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M22 24h20M22 34h14" stroke="var(--stroke)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <rect x="15" y="6" width="34" height="40" rx="4" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M15 14h34V10a4 4 0 0 0-4-4H19a4 4 0 0 0-4 4z" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M22 22h20M22 29h20M22 36h13" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="42" cy="36" r="2.5" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** wishlist */
export function WishlistMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <rect x="14" y="9" width="36" height="38" rx="4" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="24" y="5" width="16" height="8" rx="3" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M22 22h20M22 32h20M22 40h12" stroke="var(--stroke)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <rect x="15" y="9" width="34" height="38" rx="4.5" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="24" y="5" width="16" height="8" rx="3" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="22.5" cy="21" r="2.5" fill="#B9DCC2" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M29 21h13" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="22.5" cy="30" r="2.5" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M29 30h13" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="22.5" cy="39" r="2.5" fill="var(--brain)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M29 39h9" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** feedback */
export function FeedbackMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M10 14a6 6 0 0 1 6-6h32a6 6 0 0 1 6 6v18a6 6 0 0 1-6 6H26l-10 8 2-8h-2a6 6 0 0 1-6-6z" fill="#FBE3E0" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="23" cy="23" r="2.4" fill="var(--stroke)"/>
      <circle cx="32" cy="23" r="2.4" fill="var(--stroke)"/>
      <circle cx="41" cy="23" r="2.4" fill="var(--stroke)"/>
        </>
      ) : (
        <>
      <path d="M12 14a6 6 0 0 1 6-6h28a6 6 0 0 1 6 6v18a6 6 0 0 1-6 6H27l-10 7 2-7h-1a6 6 0 0 1-6-6z" fill="#FBE3E0" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M16 12h20" fill="none" stroke="var(--paper)" strokeWidth="2.2" strokeLinecap="round"/>
      <circle cx="24" cy="23" r="2.5" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="32" cy="23" r="2.5" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="40" cy="23" r="2.5" fill="var(--brain)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** lightbulb */
export function LightbulbMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M32 5a15 15 0 0 0-9 27c1.5 1.2 2.5 3 2.5 5h13c0-2 1-3.8 2.5-5A15 15 0 0 0 32 5z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="25" y="37" width="14" height="7" rx="2" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <path d="M32 6a14 14 0 0 0-8 25.5c1.5 1.2 2.5 3 2.5 5h11c0-2 1-3.8 2.5-5A14 14 0 0 0 32 6z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M25 14a8 8 0 0 1 7-4" fill="none" stroke="var(--gold-soft)" strokeWidth="2.4" strokeLinecap="round"/>
      <rect x="25.5" y="36.5" width="13" height="5" rx="2" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M27.5 44.5h9" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M12 20h4M48 20h4M16 10l3 2.5M48 10l-3 2.5" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** grammar */
export function GrammarMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <rect x="9" y="8" width="46" height="36" rx="5" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="15" y="14" width="14" height="10" rx="2" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="35" y="14" width="14" height="10" rx="2" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="15" y="29" width="34" height="9" rx="2" fill="#B9DCC2" stroke="var(--stroke)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <rect x="11" y="8" width="42" height="36" rx="5" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="16" y="14" width="13" height="10" rx="2.5" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="35" y="14" width="13" height="10" rx="2.5" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M29 19h6" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="16" y="29" width="32" height="9" rx="2.5" fill="var(--green-soft)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M21 33.5h14M40 33.5h3" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** dialogues */
export function DialoguesMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <rect x="23" y="6" width="18" height="24" rx="9" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M17 24a15 15 0 0 0 30 0" fill="none" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M32 39v7M22 46h20" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <rect x="24" y="7" width="16" height="23" rx="8" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M28 14h8M28 19h8" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M18 24a14 14 0 0 0 28 0" fill="none" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M32 38v8M23 46h18" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** exercises */
export function ExercisesMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M12 44l4-14L41 5l10 10-25 25z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M36 10l10 10" stroke="var(--stroke)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <path d="M14 42l4-13L41 6l9 9-23 23z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M36 11l9 9" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M14 42l9-3-6-6z" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M40 43c4-2 8-2 12 0" fill="none" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** filter */
export function FilterMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M9 10h46L37 28v14l-10 5V28z" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M9 10h46" stroke="var(--gold)" strokeWidth="5" strokeLinecap="round"/>
      <path d="M9 10h46" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <path d="M10 10h44L37 28v13l-10 5V28z" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="9" y="8" width="46" height="6" rx="3" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** streak */
export function StreakMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M32 5c6 8 16 14 16 26a16 16 0 0 1-32 0c0-6 3-11 6.5-14.5.8 3.5 2.5 5 4.5 5.5-1-6 2-11.5 5-17z" fill="#D45C4E" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M32 23c3.5 4 7.5 7 7.5 12a7.5 7.5 0 0 1-15 0c0-4 3.5-8 7.5-12z" fill="var(--gold)"/>
        </>
      ) : (
        <>
      <path d="M32 5c5 8 15 13 15 24.5a15 15 0 0 1-30 0c0-5.5 2.8-10.5 6.2-13.8.5 3.6 2.5 5.3 4.8 5.8C26.5 14.5 29.5 9.5 32 5z" fill="#D45C4E" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M32 20c3.5 4.5 8 7.5 8 13.5a8 8 0 0 1-16 0c0-3.2 1.8-6.2 4-8 .4 2 1.6 3 3 3.2-.5-3.2.2-6.2 1-8.7z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <ellipse cx="32" cy="36" rx="3.2" ry="4" fill="var(--paper)"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** lock */
export function UnitLockMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M21 22v-6a11 11 0 0 1 22 0v6" fill="none" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="14" y="22" width="36" height="24" rx="5" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="32" cy="34" r="3.2" fill="var(--stroke)"/>
        </>
      ) : (
        <>
      <path d="M22 22v-6a10 10 0 0 1 20 0v6" fill="none" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="15" y="22" width="34" height="24" rx="5" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M20 26h14" fill="none" stroke="var(--gold-soft)" strokeWidth="2.2" strokeLinecap="round"/>
      <circle cx="32" cy="33" r="3" fill="var(--stroke)"/>
      <path d="M32 36v4" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** new-chat */
export function NewChatMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M9 15a5 5 0 0 1 5-5h29a5 5 0 0 1 5 5v18a5 5 0 0 1-5 5H24l-9 7 2-7h-3a5 5 0 0 1-5-5z" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="47" cy="14" r="10" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M47 9.5v9M42.5 14h9" stroke="var(--stroke)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <path d="M10 15a5 5 0 0 1 5-5h28a5 5 0 0 1 5 5v17a5 5 0 0 1-5 5H24l-9 7 2-7h-2a5 5 0 0 1-5-5z" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="46" cy="14" r="9.5" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M46 10v8M42 14h8" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** send */
export function SendMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M8 24L54 8 39 45l-9-13z" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M54 8L30 32l9 13z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <path d="M10 24L53 9 39 44l-9-13z" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M53 9L30 31v10l6-6" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M53 9L30 31" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** export-pdf */
export function ExportPdfMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M14 6h23l12 12v28a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M31 21v17M23 32l8 8 8-8" fill="none" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <path d="M15 7h22l11 11v27a2 2 0 0 1-2 2H15a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M37 7v11h11" fill="#FBE3E0" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M31 22v16M24 32l7 7 7-7" fill="none" stroke="var(--red-deep)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M31 22v16M24 32l7 7 7-7" fill="none" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** mode-detailed */
export function ModeDetailedMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <rect x="8" y="7" width="48" height="38" rx="5" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M16 16h32M16 26h32M16 36h26" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <rect x="10" y="8" width="44" height="36" rx="5" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M17 16h30M17 23h30M17 30h30M17 37h22" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** mode-compact */
export function ModeCompactMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <rect x="8" y="9" width="48" height="34" rx="5" fill="var(--green-soft)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M16 21h28M16 32h18" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <rect x="10" y="10" width="44" height="32" rx="5" fill="var(--green-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M17 20h26M17 30h16" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** sidebar-panel */
export function SidebarPanelMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <rect x="8" y="8" width="48" height="36" rx="5" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M8 13a5 5 0 0 1 5-5h13v36H13a5 5 0 0 1-5-5z" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <rect x="9" y="9" width="46" height="34" rx="5" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M9 14a5 5 0 0 1 5-5h11v34H14a5 5 0 0 1-5-5z" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M14 18h6M14 25h6M14 32h4" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M31 20h17M31 28h12" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** archive */
export function ArchiveMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <rect x="12" y="18" width="40" height="27" rx="3" fill="var(--gold-soft)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="8" y="8" width="48" height="11" rx="3" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M25 29h14" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <rect x="13" y="18" width="38" height="27" rx="3.5" fill="var(--gold-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="9" y="9" width="46" height="10" rx="3" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="25" y="26" width="14" height="5" rx="2.5" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** inbox */
export function InboxMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M14 9h36l6 19v15a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3V28z" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M8 28h14l4 6h12l4-6h14v15a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3z" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <path d="M14 10h36l5 18v15a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3V28z" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M18 16h28v10H18z" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M9 28h14l4 6h10l4-6h14v15a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3z" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** storage */
export function StorageMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <rect x="10" y="9" width="44" height="15" rx="4" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="10" y="28" width="44" height="15" rx="4" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="45" cy="16.5" r="2.5" fill="var(--stroke)"/>
      <circle cx="45" cy="35.5" r="2.5" fill="var(--stroke)"/>
        </>
      ) : (
        <>
      <rect x="11" y="10" width="42" height="14" rx="4" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="45" cy="17" r="2.5" fill="#B9DCC2" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M18 17h14" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="11" y="28" width="42" height="14" rx="4" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="45" cy="35" r="2.5" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M18 35h14" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** search */
export function SearchMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M38 33l14 13" stroke="var(--stroke)" strokeWidth="7.5" strokeLinecap="round"/>
      <circle cx="27" cy="23" r="15" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <path d="M39 33l12 12" stroke="var(--stroke)" strokeWidth="6.5" strokeLinecap="round"/>
      <path d="M39 33l12 12" stroke="var(--gold)" strokeWidth="2.6" strokeLinecap="round"/>
      <circle cx="28" cy="23" r="15" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M21 17a9 9 0 0 1 8-3" fill="none" stroke="var(--paper)" strokeWidth="2.4" strokeLinecap="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** upload */
export function UploadMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M10 31v11a4 4 0 0 0 4 4h36a4 4 0 0 0 4-4V31" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M32 6l12 13h-7v16H27V19h-7z" fill="#B9DCC2" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <path d="M12 31v10a4 4 0 0 0 4 4h32a4 4 0 0 0 4-4V31" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M32 8l11 12h-6.5v15h-9V20H21z" fill="#B9DCC2" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** thumbs-up */
export function ThumbsUpMark({ className, small, tone }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className} tone={tone}>
      {useSmall ? (
        <>
      <rect x="9" y="23" width="12" height="22" rx="3" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M21 25l7-16c1.5-2.5 5-2 5.5 1l1 7h14a4 4 0 0 1 4 4.8l-3 15A4.5 4.5 0 0 1 45 45H21z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <rect x="11" y="23" width="11" height="21" rx="3" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M22 25l6.5-14c1.2-2.6 4.8-2.6 5.5.2l1.2 6.8h12.3a4 4 0 0 1 3.9 4.8l-2.6 14a4.5 4.5 0 0 1-4.4 3.7H22z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M28 24h14" fill="none" stroke="var(--gold-soft)" strokeWidth="2" strokeLinecap="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** thumbs-down */
export function ThumbsDownMark({ className, small, tone }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className} tone={tone}>
      {useSmall ? (
        <>
      <rect x="9" y="7" width="12" height="22" rx="3" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M21 27l7 16c1.5 2.5 5 2 5.5-1l1-7h14a4 4 0 0 0 4-4.8l-3-15A4.5 4.5 0 0 0 45 7H21z" fill="var(--brain)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <rect x="11" y="8" width="11" height="21" rx="3" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M22 27l6.5 14c1.2 2.6 4.8 2.6 5.5-.2l1.2-6.8h12.3a4 4 0 0 0 3.9-4.8l-2.6-14A4.5 4.5 0 0 0 44.4 11.5H22z" fill="var(--brain)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M28 28h14" fill="none" stroke="#FBE3E0" strokeWidth="2" strokeLinecap="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** info */
export function InfoMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <circle cx="32" cy="26" r="20" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="32" cy="17" r="3" fill="var(--stroke)"/>
      <path d="M32 24v13" stroke="var(--stroke)" strokeWidth="4.4" strokeLinecap="round"/>
        </>
      ) : (
        <>
      <circle cx="32" cy="26" r="19" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="32" cy="17.5" r="2.6" fill="var(--stroke)"/>
      <path d="M32 24v12" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** shield */
export function ShieldMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M32 5l19 6v14c0 11-8 19-19 22-11-3-19-11-19-22V11z" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M24 25l6 6 11-11" fill="none" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <path d="M32 6l18 6v13c0 11-7.5 18.5-18 22-10.5-3.5-18-11-18-22V12z" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M32 10v32c8-3 13.5-9 13.5-17V14.5z" fill="var(--blue-soft)" stroke="none"/>
      <path d="M24 25.5l5.5 5.5 11-11" fill="none" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** sparkles */
export function SparklesMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M29 6c1.2 10 4.5 13.3 14.5 14.5-10 1.2-13.3 4.5-14.5 14.5-1.2-10-4.5-13.3-14.5-14.5 10-1.2 13.3-4.5 14.5-14.5z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="48" cy="36" r="5" fill="var(--brain)" stroke="var(--stroke)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <path d="M28 7c1 9 4 12 13 13-9 1-12 4-13 13-1-9-4-12-13-13 9-1 12-4 13-13z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M47 25c.6 5 2 6.4 7 7-5 .6-6.4 2-7 7-.6-5-2-6.4-7-7 5-.6 6.4-2 7-7z" fill="var(--brain)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M16 34c.4 3.5 1.4 4.5 5 5-3.6.5-4.6 1.5-5 5-.4-3.5-1.4-4.5-5-5 3.6-.5 4.6-1.5 5-5z" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** target */
export function TargetMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <circle cx="30" cy="27" r="19" fill="#D45C4E" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="30" cy="27" r="11" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="30" cy="27" r="4.5" fill="var(--gold)"/>
      <path d="M32 25L53 6" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <circle cx="30" cy="28" r="19" fill="#D45C4E" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="30" cy="28" r="12.5" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="30" cy="28" r="6" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M30 28L51 8" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M46 7h6v6l-4 3-2-5-4-1z" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** calendar */
export function CalendarMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <rect x="11" y="11" width="42" height="35" rx="5" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M11 21h42v-5a5 5 0 0 0-5-5H16a5 5 0 0 0-5 5z" fill="#D45C4E" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M22 6v9M42 6v9" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="26" y="28" width="12" height="10" rx="2" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <rect x="12" y="11" width="40" height="35" rx="5" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M12 20h40v-4a5 5 0 0 0-5-5H17a5 5 0 0 0-5 5z" fill="#D45C4E" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M22 6v9M42 6v9" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="19" y="26" width="7" height="6" rx="1.5" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="29" y="26" width="7" height="6" rx="1.5" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="39" y="26" width="7" height="6" rx="1.5" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="19" y="35" width="7" height="6" rx="1.5" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="29" y="35" width="7" height="6" rx="1.5" fill="#B9DCC2" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** award */
export function AwardMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M22 30l-5 17 15-5 15 5-5-17" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="32" cy="20" r="14" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="32" cy="20" r="5" fill="var(--paper)"/>
        </>
      ) : (
        <>
      <path d="M23 30l-5 17 9-4 5 5 5-5 9 4-5-17" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="32" cy="20" r="14" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="32" cy="20" r="9.5" fill="var(--gold-soft)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M32 14l1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6z" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** flag */
export function AchievementFlagMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M16 7v39" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M17 9c8-3 15 3 23 0l10-1v22l-10 1c-8 3-15-3-23 0z" fill="#D45C4E" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M17 19c8-3 15 3 23 0l10-1" fill="none" stroke="var(--paper)" strokeWidth="4"/>
        </>
      ) : (
        <>
      <path d="M17 8v38" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M14 46h8" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M18 10c7-3 13 3 21 0s11-2 11-2v20s-5 3-11 2-14-3-21 0z" fill="#D45C4E" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M18 17c7-3 13 3 21 0s11-2 11-2v7s-5 3-11 2-14-3-21 0z" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M18 24c7-3 13 3 21 0s11-2 11-2v6s-5 3-11 2-14-3-21 0z" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** footprints */
export function FootprintsMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <ellipse cx="22" cy="21" rx="7" ry="10" transform="rotate(-8 22 21)" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <ellipse cx="24" cy="38" rx="5" ry="5.5" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <ellipse cx="42" cy="17" rx="7" ry="10" transform="rotate(8 42 17)" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <ellipse cx="40" cy="34" rx="5" ry="5.5" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <ellipse cx="22" cy="20" rx="6.5" ry="9" transform="rotate(-10 22 20)" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <ellipse cx="24" cy="35" rx="4.8" ry="5.5" transform="rotate(-6 24 35)" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <ellipse cx="42" cy="17" rx="6.5" ry="9" transform="rotate(10 42 17)" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <ellipse cx="40" cy="32" rx="4.8" ry="5.5" transform="rotate(6 40 32)" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** activity */
export function ActivityMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <rect x="7" y="9" width="50" height="34" rx="7" fill="var(--green-soft)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M12 27h8l6-12 7 21 5-12 4 3h10" fill="none" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <rect x="8" y="10" width="48" height="32" rx="7" fill="var(--green-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M13 27h8l5-11 7 20 5-12 4 3h9" fill="none" stroke="var(--green)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M13 27h8l5-11 7 20 5-12 4 3h9" fill="none" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** chart-bars */
export function ChartBarsMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <rect x="10" y="28" width="11" height="17" rx="2" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="26.5" y="18" width="11" height="27" rx="2" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="43" y="8" width="11" height="37" rx="2" fill="#B9DCC2" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M7 45h50" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <rect x="12" y="28" width="10" height="16" rx="2.5" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="27" y="18" width="10" height="26" rx="2.5" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="42" y="9" width="10" height="35" rx="2.5" fill="#B9DCC2" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M8 44h48" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** check-circle */
export function CheckCircleMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <circle cx="32" cy="26" r="20" fill="#B9DCC2" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M21 26.5l7.5 7.5 15-15" fill="none" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <circle cx="32" cy="26" r="19" fill="#B9DCC2" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M21 15a14 14 0 0 1 11-4" fill="none" stroke="var(--green-soft)" strokeWidth="2.4" strokeLinecap="round"/>
      <path d="M22 26.5l7 7 14-14" fill="none" stroke="var(--paper)" strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M22 26.5l7 7 14-14" fill="none" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** lock-open */
export function LockOpenMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M21 22v-6a11 11 0 0 1 21-4" fill="none" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="14" y="22" width="36" height="24" rx="5" fill="#B9DCC2" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="32" cy="34" r="3.2" fill="var(--stroke)"/>
        </>
      ) : (
        <>
      <path d="M22 22v-6a10 10 0 0 1 19-4" fill="none" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="15" y="22" width="34" height="24" rx="5" fill="#B9DCC2" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M20 26h14" fill="none" stroke="var(--green-soft)" strokeWidth="2.2" strokeLinecap="round"/>
      <circle cx="32" cy="33" r="3" fill="var(--stroke)"/>
      <path d="M32 36v4" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** repeat */
export function RepeatMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <circle cx="32" cy="26" r="18" fill="var(--gold-soft)" stroke="none"/>
      <path d="M46 20a16 16 0 1 0 1 13" fill="none" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M48 9v13H35z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <circle cx="32" cy="26" r="18" fill="var(--gold-soft)" stroke="none"/>
      <path d="M46 21a15 15 0 1 0 1 11" fill="none" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M47 11v11H36z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** star */
export function MasteryStarMark({ className, small, tone }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className} tone={tone}>
      {useSmall ? (
        <>
      <path d="M32 4l7.2 14.5 16 2.3-11.6 11.3 2.8 16L32 40.5 17.6 48.1l2.8-16L8.8 20.8l16-2.3z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <path d="M32 5l6.8 13.8 15.2 2.2-11 10.7 2.6 15.2L32 39.7 18.4 46.9 21 31.7 10 21l15.2-2.2z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M32 11l3.5 7.5" fill="none" stroke="var(--gold-soft)" strokeWidth="2.2" strokeLinecap="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** celebrate */
export function CelebrateMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M10 45l11-30 19 19z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="43" cy="11" r="4" fill="#D45C4E" stroke="var(--stroke)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="53" cy="22" r="3.5" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <path d="M12 44l10-28 18 18z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M18 28l11 11" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M22 16l18 18" fill="none" stroke="var(--brain)" strokeWidth="3" strokeLinecap="round"/>
      <circle cx="42" cy="11" r="3" fill="#D45C4E" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="52" cy="20" r="2.8" fill="var(--flag-blue)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="34" cy="8" r="2.3" fill="#B9DCC2" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M46 28l6-2" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** check-included */
export function CheckIncludedMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <rect x="12" y="7" width="40" height="38" rx="10" fill="var(--green-soft)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M21 26.5l7.5 7.5 15-15" fill="none" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <rect x="13" y="8" width="38" height="36" rx="10" fill="var(--green-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M21 26.5l7.5 7.5 14.5-15" fill="none" stroke="var(--green)" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M21 26.5l7.5 7.5 14.5-15" fill="none" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** minus-excluded */
export function MinusExcludedMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <rect x="12" y="20" width="40" height="12" rx="6" fill="var(--line)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <rect x="14" y="21" width="36" height="10" rx="5" fill="var(--line)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** clock */
export function ClockMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <circle cx="32" cy="26" r="20" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="32" cy="26" r="14" fill="var(--paper)"/>
      <path d="M32 16v10l7 4" fill="none" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <circle cx="32" cy="26" r="19" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="32" cy="26" r="14.5" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M32 16v10l7 4" fill="none" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="32" cy="26" r="2" fill="var(--stroke)"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** payment */
export function PaymentMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <circle cx="32" cy="26" r="20" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M32 13v26M38 19c0-2.5-2.5-3.5-6-3.5s-6 1.3-6 3.5 2.5 3.2 6 4 6 1.8 6 4-2.5 3.8-6 3.8-6-1.5-6-3.8" fill="none" stroke="var(--stroke)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <circle cx="32" cy="26" r="19" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="32" cy="26" r="14" fill="var(--gold-soft)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M32 14v24M37 19c0-2.5-2.2-3.5-5-3.5s-5 1.3-5 3.5 2 3.2 5 4 5 1.8 5 4-2.2 3.8-5 3.8-5-1.5-5-3.8" fill="none" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** discount */
export function DiscountMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <rect x="10" y="8" width="44" height="36" rx="7" fill="#D45C4E" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="23" cy="19" r="4" fill="var(--gold)"/>
      <circle cx="41" cy="33" r="4" fill="var(--gold)"/>
      <path d="M41 16L23 36" stroke="var(--paper)" strokeWidth="4.2" strokeLinecap="round"/>
        </>
      ) : (
        <>
      <rect x="11" y="9" width="42" height="34" rx="7" transform="rotate(-4 32 26)" fill="#D45C4E" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="24" cy="20" r="4" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="40" cy="32" r="4" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M40 16L24 36" stroke="var(--paper)" strokeWidth="3.6" strokeLinecap="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** in-development */
export function InDevelopmentMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <rect x="8" y="13" width="48" height="22" rx="4" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M21 13l-7 22M38 13l-7 22" stroke="var(--stroke)" strokeWidth="4"/>
      <path d="M16 35v10M48 35v10" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <path d="M18 44v-8M46 44v-8" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="10" y="14" width="44" height="20" rx="4" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M20 14l-6 20M34 14l-6 20M48 14l-6 20" stroke="var(--stroke)" strokeWidth="3.2"/>
      <path d="M13 44h10M41 44h10" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** user */
export function UserMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <circle cx="32" cy="26" r="20" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="32" cy="19" r="7.5" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M18 41c2.5-6.5 8-9.5 14-9.5s11.5 3 14 9.5" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <circle cx="32" cy="26" r="20" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="32" cy="20" r="7" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M18 40c2.5-6.5 8-9.5 14-9.5s11.5 3 14 9.5" fill="var(--paper)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** warning */
export function WarningMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M32 6L54 44a2 2 0 0 1-1.8 3H11.8A2 2 0 0 1 10 44z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M32 19v13" stroke="var(--stroke)" strokeWidth="4" strokeLinecap="round"/>
      <circle cx="32" cy="39" r="2.5" fill="var(--stroke)"/>
        </>
      ) : (
        <>
      <path d="M32 7L53 43a2.5 2.5 0 0 1-2.2 3.8H13.2A2.5 2.5 0 0 1 11 43z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M32 20v12" stroke="var(--red-deep)" strokeWidth="3.6" strokeLinecap="round"/>
      <circle cx="32" cy="38.5" r="2.3" fill="var(--red-deep)"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** not-found */
export function NotFoundMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <circle cx="32" cy="26" r="20" fill="var(--brain)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M32 15v13" stroke="var(--stroke)" strokeWidth="4.4" strokeLinecap="round"/>
      <circle cx="32" cy="36" r="3" fill="var(--stroke)"/>
        </>
      ) : (
        <>
      <circle cx="32" cy="26" r="20" fill="var(--brain)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="32" cy="26" r="15" fill="#FBE3E0" stroke="none"/>
      <path d="M32 15v13" stroke="var(--red-deep)" strokeWidth="4.2" strokeLinecap="round"/>
      <circle cx="32" cy="35.5" r="2.8" fill="var(--red-deep)"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** bug */
export function BugMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <circle cx="32" cy="13" r="6" fill="var(--stroke)"/>
      <ellipse cx="32" cy="30" rx="14" ry="15" fill="#D45C4E" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M32 15v30M18 28h-7M46 28h7" stroke="var(--stroke)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <circle cx="32" cy="14" r="6" fill="var(--stroke)"/>
      <ellipse cx="32" cy="29" rx="13" ry="15" fill="#D45C4E" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M32 15v29" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="26" cy="24" r="2.2" fill="var(--stroke)"/>
      <circle cx="38" cy="24" r="2.2" fill="var(--stroke)"/>
      <circle cx="26" cy="34" r="2.2" fill="var(--stroke)"/>
      <circle cx="38" cy="34" r="2.2" fill="var(--stroke)"/>
      <path d="M19 22l-7-3M18 30h-7M20 38l-7 3M45 22l7-3M46 30h7M44 38l7 3" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** note */
export function NoteMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M13 7h38v27l-11 11H13z" fill="var(--gold-soft)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M40 34h11L40 45z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M21 18h20M21 27h14" stroke="var(--stroke)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <path d="M14 8h36v26l-10 10H14z" fill="var(--gold-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M40 34h10l-10 10z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M21 17h20M21 24h20M21 31h12" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}

/** pin */
export function PinMark({ className, small }: AppMarkProps) {
  const useSmall = small ?? isSmallClass(className);
  return (
    <AppMarkSvg className={className}>
      {useSmall ? (
        <>
      <path d="M20 8h24l-4 14 7 6H17l7-6z" fill="#D45C4E" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M32 28v18" stroke="var(--stroke)" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
        </>
      ) : (
        <>
      <path d="M22 10h20l-3 12 6 6H19l6-6z" fill="#D45C4E" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M32 28v17" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M26 14h10" fill="none" stroke="#FBE3E0" strokeWidth="2" strokeLinecap="round"/>
        </>
      )}
    </AppMarkSvg>
  );
}
