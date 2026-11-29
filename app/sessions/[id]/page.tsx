'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import type { Session, Student, StudentFieldValue } from '@/lib/types'
import { AppHeader, NEUTRAL_BRAND, ProgressRing, useBrandColor } from '@/app/components/ui'

export default function SessionDetail() {
  const params = useParams()
  const router = useRouter()
  const supabase = createClient()

  const [session, setSession] = useState<Session | null>(null)
  const [students, setStudents] = useState<Student[]>([])
  const [driveLink, setDriveLink] = useState('')
  const [loading, setLoading] = useState(true)
  const [sendingId, setSendingId] = useState<string | null>(null)
  const [expandedStudent, setExpandedStudent] = useState<string | null>(null)
  const [me, setMe] = useState<{ role: string | null; full_name: string | null } | null>(null)
  const [org, setOrg] = useState<{ name: string | null; slug: string | null; accent_color: string | null; logo_path: string | null } | null>(null)
  useBrandColor(org?.accent_color)

  const sessionId = params.id as string

  useEffect(() => {
    async function loadData() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }

      // Blocked (removed) accounts can't use the app
      const { data: me } = await supabase.from('profiles').select('active, role, full_name').eq('id', user.id).single()
      setMe(me)
      if (me && me.active === false) {
        await supabase.auth.signOut()
        router.push('/login?error=' + encodeURIComponent('Your access has been removed. Please contact your admin.'))
        return
      }

      const { data: sessionData } = await supabase
        .from('sessions')
        .select(`*, venues ( name, brand, requires_photos )`)
        .eq('id', sessionId)
        .single()

      const { data: studentsData } = await supabase
        .from('students')
        .select('*')
        .eq('session_id', sessionId)
        .order('full_name')

      setSession(sessionData)
      // Brand colour + logo for this session's organisation
      if (sessionData?.org_id) {
        const { data: o } = await supabase.from('organizations')
          .select('name, slug, accent_color, logo_path').eq('id', sessionData.org_id).maybeSingle()
        setOrg(o)
      }
      setStudents(studentsData || [])
      setDriveLink(sessionData?.photo_drive_link || '')
      setLoading(false)
    }
    loadData()
  }, [sessionId])

  function updateStudent(studentId: string, field: string, value: StudentFieldValue) {
    setStudents(students.map(s =>
      s.id === studentId ? { ...s, [field]: value } : s
    ))
  }

  async function handleSubmitStudent(student: Student) {
    if (session?.venues?.requires_photos && !driveLink.trim()) {
      alert('Photo link is required before sending feedback for this venue.')
      return
    }
    if (!(student.parent_email || '').trim() && !(student.parent_email_2 || '').trim()) {
      alert(`No parent email on file for ${student.full_name || 'this student'}. Add one before sending.`)
      return
    }
    if (!student.what_learned_today || !student.what_learned_today.trim()) {
      alert('Please fill in "What did I learn today?" — it is required.')
      return
    }
    if (!student.instructor_remarks || !student.instructor_remarks.trim()) {
      alert('Please fill in "Instructor Remarks" — it is required.')
      return
    }

    setSendingId(student.id)

    // 1. Save this student's feedback
    const { error: saveError } = await supabase
      .from('students')
      .update({
        attended: student.attended,
        lesson_focus: student.lesson_focus,
        level: student.level,
        day_number: student.day_number,
        is_repeat: student.is_repeat,
        understanding_score: student.understanding_score,
        time_intro_score: student.time_intro_score,
        time_build_score: student.time_build_score,
        time_play_score: student.time_play_score,
        troubleshooting_score: student.troubleshooting_score,
        design_score: student.design_score,
        learn_more_about: student.learn_more_about,
        what_learned_today: student.what_learned_today,
        instructor_remarks: student.instructor_remarks,
        safeguarding: student.safeguarding,
        drive_link: student.drive_link,
        attended_on: student.attended_on || null,
        parent_email: (student.parent_email || '').trim() || null,
        parent_email_2: (student.parent_email_2 || '').trim() || null,
      })
      .eq('id', student.id)

    if (saveError) {
      alert(`Could not save feedback: ${saveError.message}`)
      setSendingId(null)
      return
    }

    // Persist the photo link (if any) at the session level
    if (driveLink.trim()) {
      await supabase
        .from('sessions')
        .update({ photo_drive_link: driveLink })
        .eq('id', sessionId)
    }

    // 2. Format + email the parent
    const res = await fetch('/api/send-feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId: student.id }),
    })
    const result = await res.json()

    if (!res.ok) {
      alert(`Feedback saved, but the email failed: ${result.error || res.statusText}`)
      setSendingId(null)
      return
    }

    // 3. Mark this student as sent locally
    const updated = students.map(s =>
      s.id === student.id ? { ...s, feedback_sent_at: result.sentAt } : s
    )
    setStudents(updated)
    setSendingId(null)

    // 4. If every student has now been sent, mark the session completed
    if (updated.every(s => s.feedback_sent_at)) {
      await supabase.from('sessions').update({ status: 'completed' }).eq('id', sessionId)
      setSession(prev => (prev ? { ...prev, status: 'completed' } : prev))
    }

    const recipients: string[] = result.recipients || [student.parent_email].filter(Boolean)
    alert(`Feedback sent to ${recipients.join(' and ')}.`)
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-ink-muted font-display text-lg">Loading…</p>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-ink-muted font-display text-lg">Session not found.</p>
      </div>
    )
  }

  const requiresPhotos = session.venues?.requires_photos
  const isCompleted = session.status === 'completed'
  const isRoboThink = (org?.slug || '') === 'robothink' || session.venues?.brand === 'robothink'
  const brandColor = org?.accent_color || (isRoboThink ? '#1c9ad6' : NEUTRAL_BRAND)
  const sentCount = students.filter(s => s.feedback_sent_at).length
  const prettyDate = session.date
    ? new Date(session.date + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
    : ''

  async function signOut() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <div className="min-h-screen pb-16"
      style={{ '--brand': brandColor } as React.CSSProperties}>
      <AppHeader
        logo={org?.logo_path || (isRoboThink ? '/robothink-logo.png' : '/creative-iq-logo.png')}
        brandName={org?.name || (isRoboThink ? 'RoboThink' : 'Creative IQ')}
        isAdmin={me?.role === 'admin'}
        current="session"
        userName={me?.full_name}
        onSignOut={signOut}
      />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 mt-8">
        {/* Session header */}
        <div className="clay pop-in p-6 sm:p-7 mb-6 flex items-center gap-6"
          style={{ background: 'linear-gradient(135deg, rgb(255 255 255 / 0.95) 45%, var(--brand-soft))' }}>
          <div className="min-w-0 flex-1">
            <p className="eyebrow">{session.venues?.name}</p>
            <h1 className="text-3xl sm:text-4xl font-black mt-1 leading-tight">{session.title}</h1>
            <p className="text-ink-muted mt-2 font-semibold">{prettyDate}{session.time ? ` · ${session.time.slice(0, 5)}` : ''}</p>
            <span className={`chip text-sm mt-3 ${isCompleted ? 'bg-brand-soft text-brand-strong' : 'bg-slate-100 text-ink-muted'}`}>
              {isCompleted ? 'Completed' : 'Upcoming'}
            </span>
          </div>
          {students.length > 0 && (
            <ProgressRing value={sentCount / students.length} size={104} stroke={11}>
              <div>
                <p className="font-display text-2xl font-black leading-none">{sentCount}/{students.length}</p>
                <p className="text-[11px] font-bold text-ink-muted mt-1">sent</p>
              </div>
            </ProgressRing>
          )}
        </div>
        {/* Photo Upload Section — coming soon */}
        <div className="clay p-6 mb-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black">Session Photos</h2>
            <span className="chip bg-slate-100 text-ink-muted">Coming soon</span>
          </div>
          <p className="text-ink-muted text-sm mt-2">
            In-app photo uploads are on the way. For now, share photos using the Drive link below.
          </p>
        </div>

        {/* Drive link for venues that require photos */}
        {requiresPhotos && (
          <div className="clay bg-violet-50 border-violet-200 p-5 mb-6">
            <label className="label !text-violet-900 !text-sm">
              Photo Folder Link (required)
            </label>
            <input
              type="url"
              value={driveLink}
              onChange={(e) => setDriveLink(e.target.value)}
              placeholder="https://drive.google.com/drive/folders/..."
              disabled={isCompleted}
              className="field"
            />
            <p className="text-xs text-violet-900 mt-2">
              Upload photos to a Google Drive folder, set sharing to &ldquo;Anyone with the link&rdquo;, and paste the URL here.
            </p>
          </div>
        )}

        {/* Students list */}
        <h2 className="text-xl font-black mb-4">
          Students ({students.length})
        </h2>

        <div className="space-y-4">
          {students.map((student) => (
            <StudentFeedbackCard
              key={student.id}
              student={student}
              isExpanded={expandedStudent === student.id}
              sending={sendingId === student.id}
              showAttendedDate={session.venues?.brand === 'robothink'}
              sessionDate={session.date}
              onToggle={() => setExpandedStudent(expandedStudent === student.id ? null : student.id)}
              onChange={(field: string, value: StudentFieldValue) => updateStudent(student.id, field, value)}
              onSubmit={() => handleSubmitStudent(student)}
            />
          ))}
        </div>

        {students.length > 0 && students.every(s => s.feedback_sent_at) && (
          <div className="clay bg-brand-soft border-brand-line p-4 text-center mt-6">
            <p className="text-brand-strong font-display font-black">All feedback sent for this session</p>
          </div>
        )}
      </main>
    </div>
  )
}

// ===== STUDENT FEEDBACK CARD =====
function StudentFeedbackCard({
  student,
  isExpanded,
  sending,
  showAttendedDate,
  sessionDate,
  onToggle,
  onChange,
  onSubmit,
}: {
  student: Student
  isExpanded: boolean
  sending: boolean
  showAttendedDate: boolean
  sessionDate: string | null
  onToggle: () => void
  onChange: (field: string, value: StudentFieldValue) => void
  onSubmit: () => void
}) {
  const isSent = !!student.feedback_sent_at
  const sentDate = student.feedback_sent_at
    ? new Date(student.feedback_sent_at).toLocaleDateString()
    : ''

  return (
    <div className="clay overflow-hidden">
      {/* Top row */}
      <div className="p-4 flex items-center justify-between">
        <label className="flex items-center gap-3 cursor-pointer flex-1">
          <input
            type="checkbox"
            checked={student.attended || false}
            onChange={(e) => onChange('attended', e.target.checked)}
            disabled={isSent}
            className="w-5 h-5"
          />
          <span className="grid place-items-center w-10 h-10 rounded-full font-display font-black text-white shrink-0" aria-hidden="true" style={{ background: avatarColor(student.full_name) }}>{(student.full_name || '?').trim().charAt(0).toUpperCase()}</span>
          <span className="font-display font-black text-lg">{student.full_name}</span>
          {isSent && (
            <span className="chip bg-brand-soft text-brand-strong">
              Sent {sentDate}
            </span>
          )}
        </label>
        <button
          onClick={onToggle}
          aria-expanded={isExpanded}
          className={`btn btn-sm shrink-0 ${isExpanded || isSent ? 'btn-ghost' : 'btn-brand'}`}
        >
          {isExpanded ? 'Hide' : isSent ? 'View' : 'Add feedback'}
          <svg width="14" height="14" viewBox="0 0 20 20" aria-hidden="true" className={`transition ${isExpanded ? 'rotate-180' : ''}`}>
            <path d="M5 7.5 10 12.5 15 7.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      {/* Expanded feedback form */}
      {isExpanded && (
        <div className="border-t-2 border-slate-100 p-4 sm:p-5 bg-slate-50/70 space-y-4">

          {/* Parent emails — feedback goes to both. Second is optional. */}
          <div className="clay-inset bg-white p-4">
            <p className="font-display font-black mb-2">Parent email(s)</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="label">Parent 1</label>
                <input
                  type="email"
                  value={student.parent_email || ''}
                  onChange={(e) => onChange('parent_email', e.target.value)}
                  disabled={isSent}
                  placeholder="parent@example.com"
                  className="field"
                />
              </div>
              <div>
                <label className="label">Parent 2 (optional)</label>
                <input
                  type="email"
                  value={student.parent_email_2 || ''}
                  onChange={(e) => onChange('parent_email_2', e.target.value)}
                  disabled={isSent}
                  placeholder="second parent@example.com"
                  className="field"
                />
              </div>
            </div>
            <p className="text-xs text-ink-muted mt-1.5">The feedback email is sent to both addresses.</p>
          </div>

          {/* Date attended — only for flexible-day brands (e.g. RoboThink).
              Blank ⇒ the parent email uses the class/session date. */}
          {showAttendedDate && (
            <div className="rounded-2xl border-2 border-amber-200 bg-amber-50 p-4">
              <label className="label !text-amber-900">
                Date attended (if different from the class day)
              </label>
              <input
                type="date"
                value={student.attended_on || ''}
                onChange={(e) => onChange('attended_on', e.target.value)}
                disabled={isSent}
                className="field !w-auto"
              />
              <p className="text-xs text-amber-900 mt-1.5">
                Leave blank to use the class date{sessionDate ? ` (${sessionDate})` : ''}.
              </p>
            </div>
          )}

          {/* Header fields */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Field label="Lesson Focus" value={student.lesson_focus} onChange={(v: string) => onChange('lesson_focus', v)} disabled={isSent} placeholder="e.g. Sphero Robot" />
            <Field label="Level" value={student.level} onChange={(v: string) => onChange('level', v)} disabled={isSent} placeholder="e.g. Beginner" />
            <Field label="Day" value={student.day_number} onChange={(v: string) => onChange('day_number', v)} disabled={isSent} placeholder="e.g. 5" />
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={student.is_repeat || false}
                  onChange={(e) => onChange('is_repeat', e.target.checked)}
                  disabled={isSent}
                  className="w-4 h-4"
                />
                <span className="text-sm font-semibold">Repeat</span>
              </label>
            </div>
          </div>

          {/* 1. Understanding of Instructions */}
          <div className="clay-inset bg-white p-4">
            <p className="font-display font-black mb-2">1. Understanding of Instructions</p>
            <StarRating value={student.understanding_score} onChange={(v: number) => onChange('understanding_score', v)} disabled={isSent} />
            <p className="text-xs text-ink-muted mt-2">1 = Challenging · 3 = Good Work · 5 = Ur a Star!</p>
          </div>

          {/* 2. Time Management */}
          <div className="clay-inset bg-white p-4">
            <p className="font-display font-black mb-3">2. Time Management</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="Intro & Pre-built" value={student.time_intro_score} onChange={(v: string) => onChange('time_intro_score', v)} disabled={isSent} placeholder="What they did" />
              <Field label="Build Time" value={student.time_build_score} onChange={(v: string) => onChange('time_build_score', v)} disabled={isSent} placeholder="e.g. 45 mins" />
              <Field label="Playtime & Activity" value={student.time_play_score} onChange={(v: string) => onChange('time_play_score', v)} disabled={isSent} placeholder="What they did" />
            </div>
          </div>

          {/* 3. Build, Coding & Overall */}
          <div className="clay-inset bg-white p-4">
            <p className="font-display font-black mb-3">3. Build, Coding & Overall Score</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <SubScore label="Troubleshooting & Debugging" value={student.troubleshooting_score} onChange={(v: number | null) => onChange('troubleshooting_score', v)} disabled={isSent} />
              <SubScore label="Design & Creativity" value={student.design_score} onChange={(v: number | null) => onChange('design_score', v)} disabled={isSent} />
            </div>
          </div>

          {/* Text fields */}
          <div className="clay-inset bg-white p-4 space-y-3">
            <TextField label="What Did We Learn Today? *" value={student.what_learned_today} onChange={(v: string) => onChange('what_learned_today', v)} disabled={isSent} placeholder="Key takeaway from the session..." />
            <TextField label="Instructor Remarks *" value={student.instructor_remarks} onChange={(v: string) => onChange('instructor_remarks', v)} disabled={isSent} placeholder="Personal note for the parent..." />
            <TextField label="Let's Learn More About" value={student.learn_more_about} onChange={(v: string) => onChange('learn_more_about', v)} disabled={isSent} placeholder="What to focus on next time..." />
            <p className="text-xs text-ink-muted">* required before sending</p>
          </div>

          {/* Safeguarding — included in the parent's email */}
          <div className="rounded-2xl border-2 border-amber-200 bg-amber-50 p-4">
            <TextField
              label="Safeguarding (shown to the parent)"
              value={student.safeguarding}
              onChange={(v: string) => onChange('safeguarding', v)}
              disabled={isSent}
              placeholder="Behaviour note for the parent, e.g. please encourage listening during instructions..."
            />
          </div>

          {/* Per-student Drive link (photos) */}
          <div className="clay-inset bg-white p-4">
            <Field
              label="Photos — Drive Link (this student)"
              value={student.drive_link}
              onChange={(v: string) => onChange('drive_link', v)}
              disabled={isSent}
              placeholder="https://drive.google.com/drive/folders/..."
            />
            <p className="text-xs text-ink-muted mt-1.5">
              Set the folder to &ldquo;Anyone with the link&rdquo; — it&apos;s included in the parent&apos;s email.
            </p>
          </div>

          {/* Per-student submit */}
          {isSent ? (
            <div className="rounded-2xl border-2 border-brand-line bg-brand-soft p-3 text-center">
              <p className="text-brand-strong text-sm font-semibold">
                Feedback sent to {[student.parent_email, student.parent_email_2].filter(Boolean).join(' and ')} on {sentDate}
              </p>
            </div>
          ) : (
            <button
              onClick={onSubmit}
              disabled={sending}
              className="btn btn-brand w-full text-base min-h-[52px]"
            >
              {sending ? 'Sending…' : 'Submit & send to parent'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

// ===== UI HELPER COMPONENTS =====
function Field({
  label,
  value,
  onChange,
  disabled,
  placeholder,
}: {
  label: string
  value: string | null
  onChange: (value: string) => void
  disabled: boolean
  placeholder?: string
}) {
  return (
    <div>
      <label className="label">{label}</label>
      <input
        type="text"
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder={placeholder}
        className="field"
      />
    </div>
  )
}

function TextField({
  label,
  value,
  onChange,
  disabled,
  placeholder,
}: {
  label: string
  value: string | null
  onChange: (value: string) => void
  disabled: boolean
  placeholder?: string
}) {
  return (
    <div>
      <label className="label">{label}</label>
      <textarea
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder={placeholder}
        rows={2}
        className="field"
      />
    </div>
  )
}

function StarRating({
  value,
  onChange,
  disabled,
}: {
  value: number | null
  onChange: (value: number) => void
  disabled: boolean
}) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          aria-label={`${star} out of 5`}
          aria-pressed={(value || 0) >= star}
          onClick={() => !disabled && onChange(star)}
          disabled={disabled}
          className={`w-11 h-11 grid place-items-center rounded-xl transition ${
            (value || 0) >= star ? 'bg-amber-100' : 'bg-slate-100'
          } ${disabled ? 'cursor-default' : 'hover:scale-110 active:scale-95 cursor-pointer'}`}
        >
          <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
            <path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z"
              fill={(value || 0) >= star ? '#f59e0b' : '#cbd5e1'} />
          </svg>
        </button>
      ))}
      <span className="ml-2 text-sm font-bold text-ink-muted">
        {value ? `${value}/5` : 'Not rated'}
      </span>
    </div>
  )
}

function SubScore({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string
  value: number | null
  onChange: (value: number | null) => void
  disabled: boolean
}) {
  return (
    <div>
      <p className="label">{label}</p>
      <select
        value={value || ''}
        onChange={(e) => onChange(e.target.value ? parseInt(e.target.value) : null)}
        disabled={disabled}
        className="field"
      >
        <option value="">— Select —</option>
        <option value="1">1 — Challenging</option>
        <option value="2">2</option>
        <option value="3">3 — Good Work</option>
        <option value="4">4</option>
        <option value="5">5 — Ur a Star!</option>
      </select>
    </div>
  )
}
// Stable, friendly colour per pupil (robot palette)
const AVATAR_COLORS = ['#c2410c', '#be123c', '#1d4ed8', '#6d28d9', '#15803d', '#0369a1', '#a21caf']
function avatarColor(name: string | null) {
  let h = 0
  for (const ch of name || '') h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return AVATAR_COLORS[h % AVATAR_COLORS.length]
}
