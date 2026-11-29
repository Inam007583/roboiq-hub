'use client'

import { useState } from 'react'

// The programme robots (public/robots/cards/). Each card has its label baked in.
export const PROGRAMMES = [
  { name: 'Jr Engineer', src: '/robots/cards/jr-engineer.png' },
  { name: 'Engineering Level', src: '/robots/cards/engineering.png' },
  { name: 'Coding & Game Design', src: '/robots/cards/coding-game-design.png' },
  { name: 'Holiday Camps', src: '/robots/cards/holiday-camps.png' },
  { name: 'Birthdays / Workshop', src: '/robots/cards/birthdays-workshop.png' },
] as const

export type RobotSpot = 'login' | 'hello' | 'empty' | 'survey' | 'celebrate' | 'rate'

// Which robot appears where — matched to the robot's pose.
const SPOT_ART: Record<RobotSpot, string> = {
  login: '/robots/cards/jr-engineer.png',
  hello: '/robots/cards/birthdays-workshop.png',      // waving
  celebrate: '/robots/cards/jr-engineer.png',         // arms up
  survey: '/robots/cards/coding-game-design.png',     // curious
  rate: '/robots/cards/engineering.png',              // striding
  empty: '/robots/cards/holiday-camps.png',           // floating, looking around
}

// RoboThink's theme is blue, so its welcome robot is the blue one (green stays Creative IQ's).
const ROBOTHINK_ART: Partial<Record<RobotSpot, string>> = {
  hello: '/robots/cards/coding-game-design.png',
}

/**
 * Shows just the robot from a programme card: the top of the image, with the
 * baked-in label cropped away and the coloured shape faded out at the bottom.
 * Decorative — hidden from screen readers.
 */
export default function RobotArt({
  spot,
  brand,
  size = 120,
  float = true,
  className = '',
}: {
  spot: RobotSpot
  brand?: string | null
  size?: number
  float?: boolean
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  const height = Math.round(size * 0.92)

  return (
    <div
      aria-hidden="true"
      className={`robot-hover inline-block shrink-0 ${float ? 'robot-float' : ''} ${className}`}
      style={{ width: size, height }}
    >
      {failed ? (
        <Mascot />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={(brand === 'robothink' && ROBOTHINK_ART[spot]) || SPOT_ART[spot]}
          alt=""
          onError={() => setFailed(true)}
          className="robot-img w-full h-full object-cover object-top"
          style={{
            maskImage: 'linear-gradient(to bottom, #000 62%, transparent 96%)',
            WebkitMaskImage: 'linear-gradient(to bottom, #000 62%, transparent 96%)',
          }}
        />
      )}
    </div>
  )
}

/** All five programme cards, fanned out — each lifts on hover. */
export function ProgrammeStrip({ className = '' }: { className?: string }) {
  return (
    <ul className={`flex justify-center items-end ${className}`} aria-label="Our programmes">
      {PROGRAMMES.map((p, i) => (
        <li
          key={p.name}
          className="programme-card -mx-1.5 first:ml-0 last:mr-0"
          style={{ '--tilt': `${(i - 2) * 5}deg`, '--delay': `${i * 70}ms`, zIndex: i === 2 ? 5 : 5 - Math.abs(i - 2) } as React.CSSProperties}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.src} alt={p.name} className="w-[64px] sm:w-[76px] h-auto drop-shadow-md" />
        </li>
      ))}
    </ul>
  )
}

/** "Explore our programmes" — the five cards, for parent-facing pages. */
export function ProgrammesShowcase({ className = '' }: { className?: string }) {
  return (
    <section aria-labelledby="programmes-title" className={`text-center ${className}`}>
      <p id="programmes-title" className="eyebrow">Explore our programmes</p>
      <ul className="mt-4 flex flex-wrap justify-center gap-3">
        {PROGRAMMES.map((p, i) => (
          <li key={p.name} className="pop-in w-[29%] sm:w-[17.5%]" style={{ '--delay': `${i * 60}ms` } as React.CSSProperties}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={p.src}
              alt={p.name}
              loading="lazy"
              className="w-full h-auto drop-shadow-[0_10px_14px_rgba(15,23,42,0.18)] transition-transform duration-300 ease-[cubic-bezier(0.34,1.4,0.64,1)] hover:-translate-y-1.5 hover:scale-105"
            />
          </li>
        ))}
      </ul>
    </section>
  )
}

// Fallback if an image ever fails to load.
function Mascot() {
  return (
    <svg viewBox="0 0 120 140" className="w-full h-full">
      <line x1="60" y1="20" x2="60" y2="8" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
      <circle cx="60" cy="7" r="5" className="fill-brand" />
      <rect x="22" y="20" width="76" height="56" rx="18" className="fill-brand" />
      <rect x="33" y="30" width="54" height="36" rx="12" fill="#fff" />
      <circle cx="48" cy="46" r="5" fill="#0f172a" />
      <circle cx="72" cy="46" r="5" fill="#0f172a" />
      <path d="M51 55 Q60 62 69 55" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" fill="none" />
      <rect x="32" y="82" width="56" height="44" rx="14" className="fill-brand" />
      <rect x="38" y="125" width="18" height="9" rx="4.5" fill="#334155" />
      <rect x="64" y="125" width="18" height="9" rx="4.5" fill="#334155" />
    </svg>
  )
}
