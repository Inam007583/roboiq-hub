'use client'

import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { PROGRAMMES, ProgrammeStrip } from '@/app/components/RobotArt'
import { useTilt } from '@/app/components/ui'

export default function LoginPage() {
  return (
    <main className="min-h-screen max-w-6xl w-full mx-auto px-5 sm:px-8 py-10 grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] items-center gap-10 lg:gap-6">
      {/* Left: pitch + sign-in */}
      <section className="pop-in min-w-0">
        <div className="inline-flex items-center gap-4 mb-8 rounded-2xl bg-white px-4 py-2.5 shadow-sm border border-slate-200/70">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/creative-iq-logo.png" alt="Creative IQ" className="h-9 w-auto" />
          <span className="h-7 w-px bg-slate-200" aria-hidden="true" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/robothink-logo.png" alt="RoboThink" className="h-8 w-auto" />
        </div>

        <ProgrammeStrip className="lg:hidden mb-8" />

        <span className="chip bg-white/80 border border-slate-200 text-ink-muted mb-5">
          <span className="relative flex w-2 h-2" aria-hidden="true">
            <span className="absolute inset-0 rounded-full bg-brand animate-ping opacity-60" />
            <span className="relative w-2 h-2 rounded-full bg-brand" />
          </span>
          Robo IQ Hub · Instructor portal
        </span>

        <h1 className="text-[2.6rem] leading-[1.05] sm:text-6xl font-black text-ink">
          Every session,<br />a story <span className="text-gradient">worth sharing.</span>
        </h1>
        <p className="text-lg text-ink-muted mt-5 max-w-md leading-relaxed">
          Write each child&apos;s feedback in minutes. It lands in their parents&apos; inbox, beautifully presented.
        </p>

        <div className="mt-8 max-w-sm">
          <Suspense fallback={null}>
            <LoginForm />
          </Suspense>
        </div>

        <ul className="mt-10 grid grid-cols-3 gap-3 max-w-md">
          {[
            { t: 'Quick feedback', d: 'Per child, per session', icon: <path d="M4 10.5 8 14.5 16 6" /> },
            { t: 'Branded emails', d: 'Sent to both parents', icon: <path d="M3 6.5h14v9H3zM3 7l7 5 7-5" /> },
            { t: 'Surveys & reviews', d: 'Built in', icon: <path d="M10 3l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L2.8 8.3l5-.7z" /> },
          ].map(f => (
            <li key={f.t} className="clay !rounded-2xl p-3">
              <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" className="text-brand-strong mb-1.5">
                <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{f.icon}</g>
              </svg>
              <p className="text-[13px] font-bold leading-tight">{f.t}</p>
              <p className="text-[11px] text-ink-muted leading-tight mt-0.5">{f.d}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Right: 3D robot cluster (desktop) */}
      <RobotCluster />
    </main>
  )
}

function RobotCluster() {
  const tilt = useTilt<HTMLDivElement>(7)
  const [jr, eng, coding, camps, bday] = PROGRAMMES

  return (
    <section aria-label="Our programmes" className="hidden lg:block tilt-scene pop-in" style={{ '--delay': '120ms' } as React.CSSProperties}>
      <div {...tilt} className="tilt-card relative py-6">
        {/* soft glow behind */}
        <div aria-hidden="true" className="absolute inset-6 rounded-[3rem]"
          style={{ background: 'radial-gradient(60% 55% at 50% 45%, color-mix(in srgb, var(--robo-purple) 22%, transparent), transparent 70%), radial-gradient(45% 40% at 30% 70%, color-mix(in srgb, var(--robo-orange) 22%, transparent), transparent 70%)' }} />

        <div className="relative flex justify-center gap-5">
          <div className="flex flex-col gap-5 mt-14"><Card p={eng} delay={300} /><Card p={camps} delay={900} /></div>
          <div className="flex flex-col gap-5"><Card p={jr} delay={0} w={170} /><Card p={coding} delay={600} /></div>
          <div className="flex flex-col gap-5 mt-28"><Card p={bday} delay={1200} /></div>
        </div>

        {/* floating "notification" showing what the app does */}
        <div className="glass relative mx-auto -mt-2 w-fit rounded-2xl px-4 py-3 flex items-center gap-3 shadow-xl" style={{ transform: 'translateZ(40px)' }}>
          <span className="grid place-items-center w-9 h-9 rounded-full bg-brand-strong text-white" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 20 20"><path d="M4 10.5 8 14.5 16 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>
          <div>
            <p className="text-sm font-bold leading-tight">Feedback sent</p>
            <p className="text-xs text-ink-muted">Alfie&apos;s parents got today&apos;s report</p>
          </div>
        </div>
      </div>
    </section>
  )
}

function Card({ p, delay, w = 150 }: { p: (typeof PROGRAMMES)[number]; delay: number; w?: number }) {
  return (
    <div className="robot-float" style={{ animationDelay: `${delay}ms` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={p.src}
        alt={p.name}
        style={{ width: w }}
        className="h-auto drop-shadow-[0_18px_24px_rgba(15,23,42,0.22)] transition-transform duration-300 ease-[cubic-bezier(0.34,1.4,0.64,1)] hover:-translate-y-2 hover:scale-105"
      />
    </div>
  )
}

function LoginForm() {
  const supabase = createClient()
  const searchParams = useSearchParams()
  const [loading, setLoading] = useState(false)
  // Surface any error passed back from the OAuth callback / access gate (?error=...)
  const [error, setError] = useState(searchParams.get('error') || '')

  async function handleGoogleLogin() {
    setLoading(true)
    setError('')

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    })

    // On success the browser redirects to Google, so we only reach here on error.
    if (error) {
      setError(error.message)
      setLoading(false)
    }
  }

  return (
    <>
      {error && (
        <div role="alert" className="p-3 mb-4 bg-red-50 border border-red-200 rounded-2xl text-red-700 text-sm">
          {error}
        </div>
      )}

      <button onClick={handleGoogleLogin} disabled={loading} className="btn btn-dark w-full text-base min-h-[56px]">
        <span className="grid place-items-center w-7 h-7 rounded-full bg-white" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 18 18">
            <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z" />
            <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.34A9 9 0 0 0 9 18z" />
            <path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.94H.96a9 9 0 0 0 0 8.12l3.01-2.34z" />
            <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.94l3.01 2.34C4.68 5.16 6.66 3.58 9 3.58z" />
          </svg>
        </span>
        {loading ? 'Redirecting to Google…' : 'Continue with Google'}
      </button>

      <p className="text-xs text-ink-muted mt-3">
        Use your Google account. No access yet? Ask your admin to add you.
      </p>
    </>
  )
}
