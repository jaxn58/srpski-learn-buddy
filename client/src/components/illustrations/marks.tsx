import * as React from "react";
import { cn } from "../../lib/utils";

type MarkProps = { className?: string };

export function FlameMark({ className }: MarkProps) {
  return (
    <svg className={cn("h-8 w-7", className)} viewBox="0 0 40 44" aria-hidden="true">
      <path
        d="M21 3c2 7-4 10-6 15-2 4-1 7 1 9-4-1-6-4-6-8-4 4-6 9-5 14 1 7 7 10 15 10s14-4 15-11c1-7-3-13-8-17 1 4 0 7-2 8 1-7-1-14-4-20z"
        fill="#E8703A"
        stroke="var(--stroke)"
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      <path
        d="M20 24c3 3 4 6 3 9-1 3-3 4-5 4s-4-2-4-4c0-3 3-6 6-9z"
        fill="#F6CF5A"
        stroke="var(--stroke)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function StarMark({ className }: MarkProps) {
  return (
    <svg className={cn("h-7 w-7", className)} viewBox="0 0 32 32" aria-hidden="true">
      <path
        d="M16 3l3.6 8.2 8.9.8-6.7 5.9 2 8.7L16 22.1 8.2 26.6l2-8.7L3.5 12l8.9-.8z"
        fill="var(--gold)"
        stroke="var(--stroke)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BookMark({ className }: MarkProps) {
  return (
    <svg className={cn("h-8 w-9", className)} viewBox="0 0 40 36" aria-hidden="true">
      <path
        d="M4 6c6-2 11-2 16 1 5-3 10-3 16-1v24c-6-2-11-2-16 1-5-3-10-3-16-1z"
        fill="var(--paper)"
        stroke="var(--stroke)"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M20 7v24" stroke="var(--stroke)" strokeWidth="2" />
      <path
        d="M8 13c3-.6 6-.5 9 .6M8 19c3-.6 6-.5 9 .6M23 13.6c3-1.1 6-1.2 9-.6M23 19.6c3-1.1 6-1.2 9-.6"
        stroke="var(--blue)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SpeakerMark({ className }: MarkProps) {
  return (
    <svg className={cn("h-5 w-5", className)} viewBox="0 0 28 28" aria-hidden="true">
      <path d="M4 10h5l7-6v20l-7-6H4z" fill="var(--red)" stroke="var(--stroke)" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M20 9c2 3 2 7 0 10M23 6c3.5 4.5 3.5 11.5 0 16" fill="none" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function TrophyMark({ className }: MarkProps) {
  return (
    <svg className={cn("h-8 w-8", className)} viewBox="0 0 36 36" aria-hidden="true">
      <path d="M10 5h16v8c0 6-3.5 10-8 10s-8-4-8-10z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M10 8H5c0 6 2 9 6 9M26 8h5c0 6-2 9-6 9" fill="none" stroke="var(--stroke)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M18 23v5M12 31h12" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function BulbMark({ className }: MarkProps) {
  return (
    <svg className={cn("h-8 w-8", className)} viewBox="0 0 36 36" aria-hidden="true">
      <path
        d="M18 4c-6 0-10 4.5-10 10 0 4 2 6.5 4.5 8.5V27h11v-4.5C26 20.5 28 18 28 14c0-5.5-4-10-10-10z"
        fill="#F6CF5A"
        stroke="var(--stroke)"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M13 31h10M14.5 27v4M21.5 27v4" stroke="var(--stroke)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function ChatBubbleMark({ className }: MarkProps) {
  return (
    <svg className={cn("h-8 w-8", className)} viewBox="0 0 36 36" aria-hidden="true">
      <path
        d="M5 8c8-3 19-3 26 0 1.5 5 1.5 12 0 17-5 1.5-10 1.5-14 1l-7 5 1.5-6C8 24.5 6 24 5 23.5 3.8 19 3.8 12.5 5 8z"
        fill="var(--red-soft)"
        stroke="var(--stroke)"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M11 15h14M11 19.5h9" stroke="var(--stroke)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function CoffeeScene({ className }: MarkProps) {
  return (
    <svg className={cn("h-[120px] w-[150px]", className)} viewBox="0 0 150 120" aria-hidden="true">
      <ellipse cx="72" cy="104" rx="52" ry="8" fill="#E9DCC8" stroke="var(--stroke)" strokeWidth="2.2" />
      <path
        d="M34 44h70c0 30-8 54-35 54S34 74 34 44z"
        fill="#FFF9F0"
        stroke="var(--stroke)"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path d="M104 52c16-2 22 8 18 18-3 8-12 10-20 8" fill="none" stroke="var(--stroke)" strokeWidth="2.6" strokeLinecap="round" />
      <ellipse cx="69" cy="45" rx="35" ry="7" fill="#8A5A3B" stroke="var(--stroke)" strokeWidth="2.4" />
      <path d="M56 32c-4-6 4-9 0-16M72 32c-4-6 4-9 0-16M88 32c-4-6 4-9 0-16" fill="none" stroke="var(--stroke)" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M118 96c6-10 4-18 12-26" fill="none" stroke="#3E7A55" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M124 82c-6-2-9-6-8-11 6 0 9 4 8 11zM130 74c5-3 7-8 5-12-5 2-7 7-5 12z" fill="#7FB08A" stroke="var(--stroke)" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

export function Squiggle({ className }: MarkProps) {
  return (
    <svg className={cn("mt-1 ml-1 block h-3.5 w-[250px] max-w-full", className)} viewBox="0 0 220 14" preserveAspectRatio="none" aria-hidden="true">
      <path
        d="M3 9c14-7 26 5 40-1s26-6 40 0 26 6 40-1 26-5 40 1 26 4 54-3"
        fill="none"
        stroke="var(--red)"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function HeroShapes({ className }: MarkProps) {
  return (
    <svg className={cn("pointer-events-none absolute inset-0 h-full w-full", className)} viewBox="0 0 1200 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path d="M-40 250C40 150 150 120 250 170s120 150 40 210-250 20-330-130z" fill="var(--gold)" opacity=".95" />
      <path d="M980 -60c90-20 220 10 260 80s-10 170-90 190-190-30-210-110 0-145 40-160z" fill="var(--blue)" />
      <path d="M860 300c30-60 120-80 170-40s30 110-30 130-160-20-140-90z" fill="var(--red)" />
      <path d="M1010 40c40-10 70 20 60 55s-55 40-80 15 0-62 20-70z" fill="var(--gold)" />
      <path d="M120 40c30-20 80-10 85 25s-40 50-70 35-40-45-15-60z" fill="var(--red)" opacity=".9" />
    </svg>
  );
}

const heroBlob =
  "M35 34C76 -2 146 3 177 39c33 38 23 105-17 135-41 31-111 24-140-13C-8 125-3 68 35 34z";

export function HomeHeroShapes() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden dark:opacity-70" aria-hidden="true">
      {/* Desktop offsets match the approved homepage mockup so shapes stay clear of the headline. */}
      <svg className="absolute -top-6 right-[calc(50%+440px)] hidden h-[310px] w-[350px] md:block" viewBox="0 0 200 200">
        <path d={heroBlob} fill="var(--gold)" />
      </svg>
      <svg className="absolute -top-5 left-[calc(50%+440px)] hidden h-[330px] w-[350px] md:block" viewBox="0 0 200 200">
        <path d={heroBlob} fill="var(--blue)" />
      </svg>
      <svg className="absolute bottom-3 left-[calc(50%+450px)] hidden h-[210px] w-[250px] md:block" viewBox="0 0 200 200">
        <path d={heroBlob} fill="var(--red)" />
      </svg>
      <svg className="absolute bottom-16 right-[calc(50%+490px)] hidden h-[112px] w-[112px] md:block" viewBox="0 0 112 112">
        <circle cx="56" cy="56" r="52" fill="var(--red-soft)" stroke="var(--stroke)" strokeWidth="3" />
      </svg>
      <svg className="absolute bottom-[245px] left-[calc(50%+550px)] hidden h-[58px] w-[58px] md:block" viewBox="0 0 64 64">
        <path d="M19 12C41 2 57 13 57 32 57 51 39 58 23 53 4 48 2 23 19 12z" fill="var(--gold-soft)" stroke="var(--stroke)" strokeWidth="3" strokeLinejoin="round" />
      </svg>
      <svg className="absolute -left-[22px] -top-[46px] h-[90px] w-[86px] md:hidden" viewBox="0 0 200 200">
        <path d={heroBlob} fill="var(--gold)" />
      </svg>
      <svg className="absolute -right-6 -top-[52px] h-24 w-24 md:hidden" viewBox="0 0 200 200">
        <path d={heroBlob} fill="var(--blue)" />
      </svg>
      <svg className="absolute -bottom-[42px] -right-[18px] h-[82px] w-[100px] md:hidden" viewBox="0 0 200 200">
        <path d={heroBlob} fill="var(--red)" />
      </svg>
      <svg className="absolute -bottom-[26px] -left-3 h-16 w-16 md:hidden" viewBox="0 0 112 112">
        <circle cx="56" cy="56" r="52" fill="var(--red-soft)" stroke="var(--stroke)" strokeWidth="3" />
      </svg>
    </div>
  );
}

export function CourseBookMark({ className }: MarkProps) {
  return (
    <svg className={cn("h-12 w-12", className)} viewBox="0 0 48 48" aria-hidden="true">
      <path d="M6 10c7-3 13-3 18 1 5-4 11-4 18-1v28c-7-3-13-3-18 1-5-4-11-4-18-1z" fill="#FFF9F0" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M24 11v28" stroke="var(--stroke)" strokeWidth="2.2" />
      <path d="M11 18c3-.6 6-.4 9 .8M11 24c3-.6 6-.4 9 .8M28 18.8c3-1.2 6-1.4 9-.8M28 24.8c3-1.2 6-1.4 9-.8" stroke="var(--stroke)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function KnowledgeBoxMark({ className }: MarkProps) {
  return (
    <svg className={cn("h-12 w-12", className)} viewBox="0 0 48 48" aria-hidden="true">
      <path d="M8 16h32v22c0 2-1 3-3 3H11c-2 0-3-1-3-3z" fill="var(--gold-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M6 10h36v7H6z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M19 24h10" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function CameraMark({ className }: MarkProps) {
  return (
    <svg className={cn("h-12 w-12", className)} viewBox="0 0 48 48" aria-hidden="true">
      <path d="M8 16h8l3-5h10l3 5h8c2 0 3 1 3 3v18c0 2-1 3-3 3H8c-2 0-3-1-3-3V19c0-2 1-3 3-3z" fill="var(--blue-soft)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" />
      <circle cx="24" cy="27" r="7" fill="#FFF9F0" stroke="var(--stroke)" strokeWidth="2.2" />
      <circle cx="35" cy="20" r="1.6" fill="var(--stroke)" />
    </svg>
  );
}

export function LayersMark({ className }: MarkProps) {
  return (
    <svg className={cn("h-12 w-12", className)} viewBox="0 0 48 48" aria-hidden="true">
      <path d="M24 6l18 8-18 8L6 14z" fill="var(--red-soft)" stroke="var(--stroke)" strokeWidth="2.3" strokeLinejoin="round" />
      <path d="M8 22l16 7 16-7" fill="none" stroke="var(--stroke)" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 30l16 7 16-7" fill="none" stroke="var(--stroke)" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BoltMark({ className }: MarkProps) {
  return (
    <svg className={cn("h-12 w-12", className)} viewBox="0 0 48 48" aria-hidden="true">
      <path d="M27 4L10 27h12l-3 17 18-25H25z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.4" strokeLinejoin="round" />
    </svg>
  );
}

export function GradCapMark({ className }: MarkProps) {
  return (
    <svg className={cn("h-12 w-12", className)} viewBox="0 0 48 48" aria-hidden="true">
      <path d="M4 18L24 9l20 9-20 9z" fill="var(--red)" stroke="var(--stroke)" strokeWidth="2.3" strokeLinejoin="round" />
      <path d="M13 23v9c0 4 22 4 22 0v-9" fill="var(--red-soft)" stroke="var(--stroke)" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M42 19v12" stroke="var(--stroke)" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="42" cy="33" r="2.2" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="1.6" />
    </svg>
  );
}

export function AudioMark({ className }: MarkProps) {
  return (
    <svg className={cn("h-12 w-12", className)} viewBox="0 0 48 48" aria-hidden="true">
      <path d="M8 19h7l9-8v26l-9-8H8z" fill="var(--red-soft)" stroke="var(--stroke)" strokeWidth="2.3" strokeLinejoin="round" />
      <path d="M30 18c3 3 3 9 0 12M35 14c6 5 6 15 0 20" fill="none" stroke="var(--stroke)" strokeWidth="2.3" strokeLinecap="round" />
    </svg>
  );
}

export function GiftMark({ className }: MarkProps) {
  return (
    <svg className={cn("h-12 w-12", className)} viewBox="0 0 48 48" aria-hidden="true">
      <path d="M8 20h32v20H8z" fill="var(--red-soft)" stroke="var(--stroke)" strokeWidth="2.3" strokeLinejoin="round" />
      <path d="M6 14h36v7H6z" fill="var(--gold)" stroke="var(--stroke)" strokeWidth="2.3" strokeLinejoin="round" />
      <path d="M24 14v26" stroke="var(--stroke)" strokeWidth="2.2" />
      <path d="M24 14c-6-8-13-2-8 1 3 1.6 6 .4 8-1zM24 14c6-8 13-2 8 1-3 1.6-6 .4-8-1z" fill="var(--gold-soft)" stroke="var(--stroke)" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

export function QuestionMarkArt({ className }: MarkProps) {
  return (
    <svg className={cn("mx-auto mb-2 h-12 w-12", className)} viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="18" fill="var(--red-soft)" stroke="var(--stroke)" strokeWidth="2.4" />
      <path d="M18 19c.4-4 8.5-5 9.2-.4.4 2.6-3.2 3.2-3.4 6" fill="none" stroke="var(--stroke)" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="23.6" cy="32.5" r="1.7" fill="var(--stroke)" />
    </svg>
  );
}

export function LockMark({ className }: MarkProps) {
  return (
    <svg className={cn("h-4 w-4", className)} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" fill="#E9DCC8" stroke="var(--stroke)" strokeWidth="1.8" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="var(--stroke)" strokeWidth="1.8" />
    </svg>
  );
}
