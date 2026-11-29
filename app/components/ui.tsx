'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

/** Neutral colour for brand-less pages (sign-in): a robot purple, neither brand's colour. */
export const NEUTRAL_BRAND = '#7c5cff'

/**
 * Applies a brand colour to the whole page (incl. the background glow, which is
 * drawn on <body> and so can't see a --brand set on an inner wrapper).
 */
export function useBrandColor(accent?: string | null) {
  useEffect(() => {
    if (!accent) return
    const root = document.documentElement
    root.style.setProperty('--brand', accent)
    return () => { root.style.removeProperty('--brand') }
  }, [accent])
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/* ---------- Glass top bar ---------- */
export function AppHeader({
  logo,
  brandName,
  orgs = [],
  activeOrgId,
  onSwitchOrg,
  isAdmin,
  current,
  userName,
  onSignOut,
}: {
  logo?: string | null
  brandName?: string | null
  orgs?: { id: string; name: string }[]
  activeOrgId?: string | null
  onSwitchOrg?: (id: string) => void
  isAdmin?: boolean
  current?: 'dashboard' | 'admin' | 'session'
  userName?: string | null
  onSignOut?: () => void
}) {
  const initials = (userName || '?').split(' ').map(p => p[0]).filter(Boolean).slice(0, 2).join('').toUpperCase()
  const navItem = (href: string, label: string, on: boolean) => (
    <Link
      href={href}
      aria-current={on ? 'page' : undefined}
      className={`px-3.5 py-2 rounded-full text-sm font-bold transition-colors ${on ? 'bg-ink text-white' : 'text-ink-muted hover:text-ink hover:bg-white'}`}
    >
      {label}
    </Link>
  )

  return (
    <header className="relative z-30 mx-auto max-w-6xl px-3 sm:px-6 pt-3">
      <div className="glass rounded-full flex items-center gap-2 sm:gap-3 pl-3 sm:pl-5 pr-2 py-2">
        <Link href="/dashboard" className="flex items-center gap-2 shrink-0" aria-label="Robo IQ Hub home">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt={brandName || ''} className="h-8 w-auto" />
          ) : (
            <span className="font-display font-black">Robo IQ Hub</span>
          )}
        </Link>

        <nav className="hidden sm:flex items-center gap-1 ml-2" aria-label="Main">
          {navItem('/dashboard', 'Dashboard', current === 'dashboard' || current === 'session')}
          {isAdmin && navItem('/admin', 'Admin', current === 'admin')}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {orgs.length > 1 && onSwitchOrg && (
            <select
              value={activeOrgId ?? ''}
              onChange={e => onSwitchOrg(e.target.value)}
              aria-label="Switch brand"
              className="min-h-[36px] rounded-full border border-slate-200 bg-white/80 pl-3 pr-8 text-sm font-bold cursor-pointer"
            >
              {orgs.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          )}
          {isAdmin && (
            <Link href={current === 'admin' ? '/dashboard' : '/admin'} className="sm:hidden btn btn-ghost btn-sm">
              {current === 'admin' ? 'Dashboard' : 'Admin'}
            </Link>
          )}
          {onSignOut && (
            <button onClick={onSignOut} className="btn btn-ghost btn-sm !pl-1.5" title="Sign out">
              <span className="grid place-items-center w-7 h-7 rounded-full text-[11px] font-black text-white bg-brand-strong" aria-hidden="true">
                {initials}
              </span>
              <span className="hidden sm:inline">Sign out</span>
              <span className="sm:hidden sr-only">Sign out</span>
            </button>
          )}
        </div>
      </div>
    </header>
  )
}

/* ---------- Cursor-following glow on a tile ---------- */
export function useSpotlight<T extends HTMLElement>() {
  return {
    onPointerMove: (e: React.PointerEvent<T>) => {
      const r = e.currentTarget.getBoundingClientRect()
      e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`)
      e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`)
    },
  }
}

/* ---------- Progress ring ---------- */
export function ProgressRing({
  value,
  size = 120,
  stroke = 12,
  children,
}: {
  value: number // 0..1
  size?: number
  stroke?: number
  children?: React.ReactNode
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, value || 0))
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(15 23 42 / 0.08)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke="var(--brand)" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v)}
          className="ring-anim"
          style={{ '--ring-full': `${c}` } as React.CSSProperties}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  )
}

/* ---------- Number that counts up on first render ---------- */
export function CountUp({ value, duration = 900 }: { value: number; duration?: number }) {
  const [shown, setShown] = useState<number | null>(null)
  const still = prefersReducedMotion() || value === 0
  useEffect(() => {
    if (prefersReducedMotion() || value === 0) return
    let raf = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      setShown(Math.round(value * eased))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])
  return <>{still ? value : (shown ?? 0)}</>
}

/* ---------- 3D tilt that follows the pointer ---------- */
export function useTilt<T extends HTMLElement>(max = 10) {
  return {
    onPointerMove: (e: React.PointerEvent<T>) => {
      if (prefersReducedMotion()) return
      const el = e.currentTarget
      const r = el.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width - 0.5
      const y = (e.clientY - r.top) / r.height - 0.5
      el.style.setProperty('--ry', `${x * max * 2}deg`)
      el.style.setProperty('--rx', `${-y * max * 2}deg`)
    },
    onPointerLeave: (e: React.PointerEvent<T>) => {
      e.currentTarget.style.setProperty('--ry', '0deg')
      e.currentTarget.style.setProperty('--rx', '0deg')
    },
  }
}
