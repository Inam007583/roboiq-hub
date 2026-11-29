'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { SURVEY_TITLE, SURVEY_INTRO, SURVEY_QUESTIONS } from '@/lib/survey'
import RobotArt, { ProgrammesShowcase } from '@/app/components/RobotArt'
import { useBrandColor } from '@/app/components/ui'

interface Feedback {
  level: string | null
  date: string | null
  day: string | null
  lesson_focus: string | null
  understanding: number | null
  troubleshooting: number | string | null
  design: number | string | null
  time_intro: string | null
  time_build: string | null
  time_play: string | null
  what_learned: string | null
  remarks: string | null
  learn_more: string | null
  safeguarding: string | null
  drive_link: string | null
}

interface Report {
  child_name: string | null
  session_title: string | null
  survey_required: boolean
  survey_done: boolean
  brand: string | null
  accent: string | null
  logo: string | null
  contact_email: string | null
  feedback: Feedback | null
}

// Sample report for /report?s=demo — lets the flow be previewed without a real
// pupil. Nothing is read from or written to the database, and no email is sent.
const DEMO_REPORT: Report = {
  child_name: 'Alfie Beckles',
  session_title: 'Intermediate Coding',
  survey_required: true,
  survey_done: false,
  brand: 'Creative IQ',
  accent: '#4d8f0f',
  logo: '/creative-iq-logo.png',
  contact_email: 'info@creative-iq.co.uk',
  feedback: {
    level: 'Beginner',
    date: '2026-12-10',
    day: '10',
    lesson_focus: 'Sphero robot maze challenge',
    understanding: 5,
    troubleshooting: 4,
    design: 5,
    time_intro: 'Recap of the term and the final maze layout',
    time_build: '45 mins',
    time_play: 'Robot races around the maze',
    what_learned: 'This term Alfie learned to program precise turns, use loops to repeat a path, and debug when the robot overshot a corner.',
    remarks: 'Alfie has grown hugely in confidence this term and regularly helped classmates who were stuck. A brilliant term!',
    learn_more: 'Conditional logic so the robot can make its own decisions.',
    safeguarding: 'No concerns.',
    drive_link: null,
  },
}

export default function ReportPage() {
  return (
    <main className="min-h-screen px-4 py-8">
      <Suspense fallback={<p className="text-center text-ink-muted font-display text-lg">Loading…</p>}>
        <ReportView />
      </Suspense>
    </main>
  )
}

function ReportView() {
  const supabase = createClient()
  const studentId = useSearchParams().get('s') || ''
  const isDemo = studentId === 'demo'

  const [report, setReport] = useState<Report | null>(null)
  const [loading, setLoading] = useState(true)
  const [answers, setAnswers] = useState<string[]>(SURVEY_QUESTIONS.map(() => ''))
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  useBrandColor(report?.accent)

  useEffect(() => {
    async function load() {
      if (!studentId) { setLoading(false); return }
      if (isDemo) { setReport(DEMO_REPORT); setLoading(false); return }
      const { data } = await supabase.rpc('get_report', { p_student: studentId })
      setReport((data as Report) || null)
      setLoading(false)
    }
    load()
  }, [studentId, isDemo, supabase])

  async function submit() {
    if (answers.some(a => !a)) { setError('Please answer every question.'); return }
    if (isDemo) {
      setReport({ ...DEMO_REPORT, survey_done: true })
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    setSubmitting(true)
    setError('')
    const res = await fetch('/api/submit-survey', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId, answers }),
    })
    const result = await res.json().catch(() => ({}))
    setSubmitting(false)
    if (!res.ok) { setError(result.error || 'Something went wrong. Please try again.'); return }
    setReport(result.report)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (loading) return <p className="text-center text-ink-muted font-display text-lg">Loading…</p>
  if (!report) {
    return (
      <Card accent="#7c5cff">
        <div className="text-center">
          <RobotArt spot="empty" size={90} className="mb-3" />
          <p className="text-ink-muted">We couldn&apos;t find this report. Please use the link from your email.</p>
        </div>
      </Card>
    )
  }

  const accent = report.accent || '#4d8f0f'
  const showSurvey = report.survey_required && !report.survey_done

  return (
    <Card accent={accent} logo={report.logo} brand={report.brand}
      label={showSurvey ? 'QUICK SURVEY' : 'END-OF-TERM REPORT'}>
      {showSurvey ? (
        <>
          <div className="flex items-center gap-4 mb-4">
            <RobotArt spot="survey" size={78} />
            <h1 className="text-2xl font-black leading-tight">{SURVEY_TITLE}</h1>
          </div>
          {SURVEY_INTRO.map(p => <p key={p} className="text-sm text-ink-muted mb-2 leading-relaxed">{p}</p>)}
          <p className="text-sm mb-6 leading-relaxed rounded-2xl px-4 py-3 bg-brand-soft text-brand-strong font-semibold">
            Answer 3 quick questions and {report.child_name}&apos;s report appears straight away.
          </p>

          {/* progress */}
          <div className="flex items-center gap-2 mb-6" aria-hidden="true">
            {SURVEY_QUESTIONS.map((_, i) => (
              <span key={i} className="h-2 flex-1 rounded-full transition-colors"
                style={{ background: answers[i] ? 'var(--brand)' : '#e2e8f0' }} />
            ))}
          </div>

          <div className="space-y-8">
            {SURVEY_QUESTIONS.map((q, i) => (
              <fieldset key={i}>
                <legend className="font-display text-base font-black text-ink mb-3">
                  <span className="inline-grid place-items-center w-7 h-7 mr-2 rounded-full bg-brand-strong text-white text-sm align-middle">{i + 1}</span>
                  {q.question}
                </legend>
                <div className="space-y-2">
                  {q.options.map(opt => {
                    const on = answers[i] === opt
                    return (
                      <label key={opt}
                        className={`flex items-center gap-3 p-3.5 rounded-2xl cursor-pointer text-sm border-2 transition active:scale-[0.99] ${on ? 'border-brand bg-brand-soft font-semibold' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
                        <input type="radio" name={`q${i}`} checked={on}
                          onChange={() => { setAnswers(prev => prev.map((a, j) => (j === i ? opt : a))); setError('') }}
                          className="w-5 h-5 shrink-0" />
                        <span>{opt}</span>
                      </label>
                    )
                  })}
                </div>
                {q.note && <p className="text-xs text-ink-muted mt-2">{q.note}</p>}
              </fieldset>
            ))}
          </div>

          {error && <p role="alert" className="text-sm text-red-700 mt-4">{error}</p>}
          <button onClick={submit} disabled={submitting} className="btn btn-brand w-full mt-8 text-base min-h-[52px]">
            {submitting ? 'Submitting…' : 'Submit & view report'}
          </button>
        </>
      ) : report.feedback ? (
        <>
          <FeedbackView report={report} feedback={report.feedback} />
          <ProgrammesShowcase className="mt-10 pt-8 border-t border-slate-100" />
        </>
      ) : (
        <p className="text-ink-muted text-center">This report isn&apos;t available yet.</p>
      )}

      {report.contact_email && (
        <p className="text-center text-xs text-ink-muted mt-8">For any queries, email {report.contact_email}</p>
      )}
    </Card>
  )
}

function Card({ accent, logo, brand, label, children }: {
  accent: string; logo?: string | null; brand?: string | null; label?: string; children: React.ReactNode
}) {
  return (
    <div className="clay pop-in w-full max-w-xl mx-auto overflow-hidden"
      style={{ '--brand': accent } as React.CSSProperties}>
      <div className="px-6 pt-6 pb-5 text-center border-b-2 border-slate-100"
        style={{ background: 'linear-gradient(180deg, #fff, var(--brand-soft))' }}>
        {logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt={brand || ''} className="mx-auto h-14 w-auto" />
        )}
        {label && <p className="text-ink-muted text-xs font-bold tracking-widest mt-3">{label}</p>}
      </div>
      <div className="p-6 sm:p-8">{children}</div>
    </div>
  )
}

function FeedbackView({ report, feedback: f }: { report: Report; feedback: Feedback }) {
  return (
    <div className="pop-in">
      {report.survey_required ? (
        <div className="flex items-center gap-4 mb-5 rounded-2xl p-4 bg-brand-soft">
          <RobotArt spot="celebrate" size={70} />
          <div>
            <p className="font-display text-lg font-black text-brand-strong">Thank you!</p>
            <p className="text-sm">Here is <strong>{report.child_name}</strong>&apos;s report from <strong>{report.session_title}</strong>.</p>
          </div>
        </div>
      ) : (
        <p className="text-base">
          Here is <strong>{report.child_name}</strong>&apos;s report from <strong>{report.session_title}</strong>.
        </p>
      )}

      <Heading>Lesson</Heading>
      <Row label="Level" value={f.level} />
      <Row label="Date" value={f.date ? new Date(f.date + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : null} />
      <Row label="Day" value={f.day} />
      <Row label="Lesson Focus" value={f.lesson_focus} />

      <Heading>Scores</Heading>
      <Row label="Understanding of Instructions" value={f.understanding != null ? `${f.understanding} / 5` : null} />
      <Row label="Troubleshooting & Debugging" value={f.troubleshooting} />
      <Row label="Design & Creativity" value={f.design} />

      <Heading>Time management</Heading>
      <Row label="Intro & Pre-built" value={f.time_intro} />
      <Row label="Build Time" value={f.time_build} />
      <Row label="Playtime & Activity" value={f.time_play} />

      <Heading>Notes</Heading>
      <Note label="What Did We Learn Today?" value={f.what_learned} />
      <Note label="Instructor Remarks" value={f.remarks} />
      <Note label="Let's Learn More About" value={f.learn_more} />
      <Note label="Safeguarding" value={f.safeguarding} />

      {f.drive_link && (
        <a href={f.drive_link} target="_blank" rel="noopener noreferrer"
          className="btn btn-brand mt-7">
          View session photos
        </a>
      )}
    </div>
  )
}

// Report layout pieces (module scope so React doesn't recreate them each render)
const Row = ({ label, value }: { label: string; value: unknown }) =>
  value == null || value === '' ? null : (
    <div className="flex gap-3 py-2 text-sm border-b border-slate-100 last:border-0">
      <span className="w-2/5 text-ink-muted">{label}</span>
      <span className="flex-1 font-semibold break-words">{String(value)}</span>
    </div>
  )
const Note = ({ label, value }: { label: string; value: unknown }) =>
  value == null || value === '' ? null : (
    <div className="clay-inset p-4 mt-3">
      <p className="text-xs font-bold text-ink-muted">{label}</p>
      <p className="text-sm leading-relaxed break-words mt-1">{String(value)}</p>
    </div>
  )
const Heading = ({ children }: { children: React.ReactNode }) => (
  <p className="mt-7 mb-1 text-xs font-black tracking-wider uppercase text-brand-strong">{children}</p>
)
