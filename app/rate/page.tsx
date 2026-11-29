'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import RobotArt, { ProgrammesShowcase } from '@/app/components/RobotArt'
import { useBrandColor } from '@/app/components/ui'

interface Brand {
  name: string
  logo_path: string
  accent_color: string
  contact_email: string
}

const DEFAULT_BRAND: Brand = {
  name: 'Creative IQ',
  logo_path: '/creative-iq-logo.png',
  accent_color: '#4d8f0f',
  contact_email: 'info@creative-iq.co.uk',
}

const ROBOTHINK_FALLBACK: Brand = {
  name: 'RoboThink',
  logo_path: '/robothink-logo.png',
  accent_color: '#1c9ad6',
  contact_email: 'info@robothink.co.uk',
}

const STAR_WORDS = ['', 'Not great', 'Okay', 'Good', 'Great', 'Amazing!']

export default function RatePage() {
  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-10">
      <Suspense fallback={<p className="text-ink-muted font-display text-lg">Loading…</p>}>
        <RateForm />
      </Suspense>
    </main>
  )
}

function RateForm() {
  const supabase = createClient()
  const searchParams = useSearchParams()
  const childName = searchParams.get('n') || undefined
  const sessionTitle = searchParams.get('se') || undefined
  const brandSlug = searchParams.get('b') || 'creative-iq'

  // Until the brand loads, start from the right family so RoboThink never flashes green
  const [brand, setBrand] = useState<Brand>(brandSlug === 'robothink' ? ROBOTHINK_FALLBACK : DEFAULT_BRAND)
  useBrandColor(brand.accent_color)
  const [rating, setRating] = useState(0)
  const [hover, setHover] = useState(0)
  const [parentName, setParentName] = useState('')
  const [recommend, setRecommend] = useState(true)
  const [comments, setComments] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadBrand() {
      const { data } = await supabase
        .from('organizations')
        .select('name, logo_path, accent_color, contact_email')
        .eq('slug', brandSlug)
        .single()
      if (data) {
        setBrand({
          name: data.name || DEFAULT_BRAND.name,
          logo_path: data.logo_path || DEFAULT_BRAND.logo_path,
          accent_color: data.accent_color || DEFAULT_BRAND.accent_color,
          contact_email: data.contact_email || DEFAULT_BRAND.contact_email,
        })
      }
    }
    loadBrand()
  }, [brandSlug, supabase])

  async function submit() {
    if (!rating) { setError('Please tap a star to rate.'); return }
    setSubmitting(true)
    setError('')
    const res = await fetch('/api/submit-rating', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ brand: brandSlug, childName, sessionTitle, rating, parentName, recommend, comments }),
    })
    const result = await res.json().catch(() => ({}))
    setSubmitting(false)
    if (!res.ok) { setError(result.error || 'Something went wrong. Please try again.'); return }
    setDone(true)
  }

  const shown = hover || rating

  return (
    <div className="clay pop-in w-full max-w-md overflow-hidden"
      style={{ '--brand': brand.accent_color } as React.CSSProperties}>
      <div className="px-6 pt-6 pb-5 text-center border-b-2 border-slate-100"
        style={{ background: 'linear-gradient(180deg, #fff, var(--brand-soft))' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={brand.logo_path} alt={brand.name} className="mx-auto h-12 w-auto" />
        <p className="text-ink-muted text-xs font-bold tracking-widest mt-3">RATE YOUR EXPERIENCE</p>
      </div>

      {done ? (
        <div className="p-8 text-center pop-in">
          <RobotArt spot="celebrate" brand={brandSlug} size={110} className="mb-3" />
          <h2 className="text-2xl font-black">Thank you!</h2>
          <p className="text-ink-muted mt-1">Your feedback has been sent to the {brand.name} team.</p>
          <ProgrammesShowcase className="mt-8 pt-6 border-t border-slate-100" />
        </div>
      ) : (
        <div className="p-6 space-y-6">
          <div className="flex items-center gap-4">
            <RobotArt spot="rate" brand={brandSlug} size={70} />
            <div>
              <h1 className="text-xl font-black leading-tight">
                How was {childName ? `${childName}'s` : "your child's"} session?
              </h1>
              {sessionTitle && <p className="text-sm text-ink-muted">{sessionTitle}</p>}
            </div>
          </div>

          <div>
            <div className="flex justify-between" role="radiogroup" aria-label="Star rating">
              {[1, 2, 3, 4, 5].map(star => (
                <button
                  key={star}
                  type="button"
                  role="radio"
                  aria-checked={rating === star}
                  aria-label={`${star} star${star > 1 ? 's' : ''}`}
                  onMouseEnter={() => setHover(star)}
                  onMouseLeave={() => setHover(0)}
                  onClick={() => { setRating(star); setError('') }}
                  className="w-14 h-14 rounded-2xl grid place-items-center transition hover:scale-110 active:scale-95 cursor-pointer"
                  style={shown >= star ? { background: '#fef3c7' } : { background: '#f1f5f9' }}
                >
                  <svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true">
                    <path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z"
                      fill={shown >= star ? '#f59e0b' : '#cbd5e1'} />
                  </svg>
                </button>
              ))}
            </div>
            <p className="text-center text-sm font-bold text-ink-muted mt-2 h-5" aria-live="polite">
              {STAR_WORDS[shown]}
            </p>
          </div>

          <div>
            <label htmlFor="parentName" className="label">Your name (optional)</label>
            <input id="parentName" value={parentName} onChange={e => setParentName(e.target.value)}
              className="field" placeholder="Parent / guardian name" />
          </div>

          <label className="flex items-center gap-3 cursor-pointer clay-inset p-3">
            <input type="checkbox" checked={recommend} onChange={e => setRecommend(e.target.checked)} className="w-5 h-5" />
            <span className="text-sm">I&apos;d recommend {brand.name} to other parents</span>
          </label>

          <div>
            <label htmlFor="comments" className="label">Comments (optional)</label>
            <textarea id="comments" value={comments} onChange={e => setComments(e.target.value)} rows={4}
              className="field" placeholder="Tell us what you thought…" />
          </div>

          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

          <button onClick={submit} disabled={submitting} className="btn btn-brand w-full text-base min-h-[52px]">
            {submitting ? 'Sending…' : 'Submit rating'}
          </button>

          <p className="text-center text-xs text-ink-muted">For queries, email {brand.contact_email}</p>
        </div>
      )}
    </div>
  )
}
