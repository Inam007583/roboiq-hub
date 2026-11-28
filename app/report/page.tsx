'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { SURVEY_TITLE, SURVEY_INTRO, SURVEY_QUESTIONS } from '@/lib/survey'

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
    <main className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 px-4 py-8">
      <Suspense fallback={<p className="text-center text-gray-500">Loading…</p>}>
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

  if (loading) return <p className="text-center text-gray-500">Loading…</p>
  if (!report) {
    return (
      <Card accent="#4d8f0f">
        <p className="text-gray-700 text-center">We couldn&apos;t find this report. Please use the link from your email.</p>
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
          <h1 className="text-xl font-bold text-gray-900 mb-3">{SURVEY_TITLE}</h1>
          {SURVEY_INTRO.map(p => <p key={p} className="text-sm text-gray-600 mb-2 leading-relaxed">{p}</p>)}
          <p className="text-sm text-gray-600 mb-5 leading-relaxed">
            Once you submit, <strong>{report.child_name}</strong>&apos;s report will appear straight away.
          </p>

          <div className="space-y-6">
            {SURVEY_QUESTIONS.map((q, i) => (
              <fieldset key={i}>
                <legend className="text-sm font-semibold text-gray-900 mb-2">{i + 1}. {q.question}</legend>
                <div className="space-y-2">
                  {q.options.map(opt => (
                    <label key={opt}
                      className="flex items-start gap-3 p-3 border rounded-lg cursor-pointer text-sm text-gray-800 transition"
                      style={answers[i] === opt ? { borderColor: accent, background: `${accent}10` } : { borderColor: '#e5e7eb' }}>
                      <input type="radio" name={`q${i}`} checked={answers[i] === opt}
                        onChange={() => setAnswers(prev => prev.map((a, j) => (j === i ? opt : a)))}
                        className="mt-0.5" style={{ accentColor: accent }} />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
                {q.note && <p className="text-xs text-gray-500 mt-2">{q.note}</p>}
              </fieldset>
            ))}
          </div>

          {error && <p className="text-sm text-red-600 mt-4">{error}</p>}
          <button onClick={submit} disabled={submitting}
            className="w-full mt-6 text-white py-3 rounded-xl font-semibold disabled:opacity-50"
            style={{ background: accent }}>
            {submitting ? 'Submitting…' : 'Submit & view report'}
          </button>
        </>
      ) : report.feedback ? (
        <FeedbackView report={report} feedback={report.feedback} accent={accent} />
      ) : (
        <p className="text-gray-700 text-center">This report isn&apos;t available yet.</p>
      )}

      {report.contact_email && (
        <p className="text-center text-xs text-gray-400 mt-8">For any queries, email {report.contact_email}</p>
      )}
    </Card>
  )
}

function Card({ accent, logo, brand, label, children }: {
  accent: string; logo?: string | null; brand?: string | null; label?: string; children: React.ReactNode
}) {
  return (
    <div className="bg-white rounded-2xl shadow-lg w-full max-w-xl mx-auto overflow-hidden">
      <div className="px-6 py-6 text-center" style={{ borderBottom: `3px solid ${accent}` }}>
        {logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt={brand || ''} className="mx-auto h-14 w-auto" />
        )}
        {label && <p className="text-gray-500 text-xs font-bold tracking-widest mt-2">{label}</p>}
      </div>
      <div className="p-6">{children}</div>
    </div>
  )
}

function FeedbackView({ report, feedback: f, accent }: { report: Report; feedback: Feedback; accent: string }) {
  const Row = ({ label, value }: { label: string; value: unknown }) =>
    value == null || value === '' ? null : (
      <div className="flex gap-3 py-1.5 text-sm">
        <span className="w-2/5 text-gray-500">{label}</span>
        <span className="flex-1 text-gray-900 break-words">{String(value)}</span>
      </div>
    )
  const Note = ({ label, value }: { label: string; value: unknown }) =>
    value == null || value === '' ? null : (
      <div className="mt-3">
        <p className="text-sm text-gray-500">{label}</p>
        <p className="text-sm text-gray-900 leading-relaxed break-words">{String(value)}</p>
      </div>
    )
  const Heading = ({ children }: { children: React.ReactNode }) => (
    <p className="mt-6 mb-1 text-xs font-bold tracking-wider uppercase" style={{ color: accent }}>{children}</p>
  )

  return (
    <>
      {report.survey_required && (
        <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2 mb-4">
          Thank you for completing the survey!
        </p>
      )}
      <p className="text-base text-gray-900">
        Here is <strong>{report.child_name}</strong>&apos;s report from <strong>{report.session_title}</strong>.
      </p>

      <Heading>Lesson</Heading>
      <Row label="Level" value={f.level} />
      <Row label="Date" value={f.date} />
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
          className="inline-block mt-6 text-white text-sm font-semibold px-5 py-3 rounded-xl bg-indigo-600">
          View session photos
        </a>
      )}
    </>
  )
}
