import { NextResponse } from 'next/server'
import { Resend } from 'resend'
import { createServerSupabase } from '@/lib/supabase-server'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function POST(request: Request) {
  const supabase = await createServerSupabase()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  }

  let studentId: string
  try {
    const body = await request.json()
    studentId = body.studentId
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }
  if (!studentId) {
    return NextResponse.json({ error: 'Missing studentId' }, { status: 400 })
  }

  const { data: student, error: fetchError } = await supabase
    .from('students')
    .select(`*, sessions ( title, date, instructor_id, org_id, venues ( name, review_url, survey_gated ) )`)
    .eq('id', studentId)
    .single()

  if (fetchError || !student) {
    return NextResponse.json({ error: 'Student not found' }, { status: 404 })
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, full_name')
    .eq('id', user.id)
    .single()

  const isOwner = student.sessions?.instructor_id === user.id
  const isAdmin = profile?.role === 'admin'
  let isCoInstructor = false
  if (!isOwner && !isAdmin) {
    const { data: co } = await supabase
      .from('session_instructors')
      .select('id')
      .eq('session_id', student.session_id)
      .eq('instructor_id', user.id)
      .maybeSingle()
    isCoInstructor = !!co
  }
  if (!isOwner && !isAdmin && !isCoInstructor) {
    return NextResponse.json({ error: 'Not authorized for this session' }, { status: 403 })
  }

  // Up to two parent emails — send to whichever are valid.
  const parentEmails = [student.parent_email, student.parent_email_2]
    .map((e: unknown) => String(e || '').trim())
    .filter((e: string) => EMAIL_RE.test(e))
  // de-dupe (case-insensitive) in case both fields hold the same address
  const uniqueParents = [...new Map(parentEmails.map((e: string) => [e.toLowerCase(), e])).values()]
  if (uniqueParents.length === 0) {
    return NextResponse.json(
      { error: 'This student has no valid parent email. Add one before sending.' },
      { status: 422 }
    )
  }
  const parentEmail = uniqueParents[0]

  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) {
    return NextResponse.json(
      { error: 'Email is not configured yet (missing RESEND_API_KEY).' },
      { status: 500 }
    )
  }

  // Brand (organization) config for this session — governs sender, logo, colours, footer
  const orgId = (student.sessions as { org_id?: string } | null)?.org_id
  const { data: org } = orgId
    ? await supabase.from('organizations').select('*').eq('id', orgId).single()
    : { data: null }

  const brandName = org?.name || 'Creative IQ'
  const brandFrom = org?.email_from || process.env.FEEDBACK_FROM_EMAIL
  const brandReplyTo = org?.email_reply_to || process.env.REPLY_TO_EMAIL
  const brandAccent = org?.accent_color || '#4d8f0f'
  const brandContactEmail = org?.contact_email || 'info@creative-iq.co.uk'
  const brandContactPhone = org?.contact_phone || '07361 594569'
  const brandLogoPath = org?.logo_path || '/creative-iq-logo.png'

  if (!brandFrom) {
    return NextResponse.json(
      { error: `${brandName}'s email isn't set up yet — verify its domain in Resend first.` },
      { status: 422 }
    )
  }

  const childName = student.full_name || 'your child'
  const sessionTitle = student.sessions?.title || "today's session"
  const instructorName = profile?.full_name || ''
  const appUrl = process.env.APP_URL || 'http://localhost:3000'
  const brandLogo = `${appUrl}${brandLogoPath}`
  const rateUrl = `${appUrl}/rate?n=${encodeURIComponent(childName)}&se=${encodeURIComponent(sessionTitle)}&b=${encodeURIComponent(org?.slug || 'creative-iq')}`

  // Render the feedback inline in the email body
  const esc = (s: unknown) =>
    String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

  // Short key/value pairs (Lesson, Scores, Time): label column is given a fixed
  // share and allowed to wrap, so long labels never push the table off-screen.
  const row = (label: string, value: unknown) =>
    value == null || value === ''
      ? ''
      : `<tr>
          <td style="padding:7px 12px 7px 0;font-size:13px;color:#6b7280;vertical-align:top;width:42%;word-break:break-word;">${esc(label)}</td>
          <td style="padding:7px 0;font-size:14px;color:#111827;line-height:1.5;vertical-align:top;word-break:break-word;">${esc(value)}</td>
        </tr>`

  const section = (heading: string, rows: string) =>
    !rows
      ? ''
      : `<p style="margin:22px 0 4px;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:${brandAccent};">${esc(heading)}</p>
         <table style="width:100%;border-collapse:collapse;table-layout:fixed;">${rows}</table>`

  // Long free-text notes: stacked (label on its own line, value full width below)
  // so paragraphs never get crammed into a narrow column on phones.
  const noteRow = (label: string, value: unknown) =>
    value == null || value === ''
      ? ''
      : `<p style="margin:14px 0 2px;font-size:13px;color:#6b7280;">${esc(label)}</p>
         <p style="margin:0;font-size:14px;color:#111827;line-height:1.55;word-break:break-word;">${esc(value)}</p>`

  const lessonRows = [
    row('Level', student.level),
    row('Date', student.attended_on || student.sessions?.date),
    row('Day', student.day_number),
    student.is_repeat ? row('Repeat session', 'Yes') : '',
    row('Lesson Focus', student.lesson_focus),
  ].join('')

  const scoreRows = [
    row('Understanding of Instructions', student.understanding_score != null ? `${student.understanding_score} / 5` : ''),
    row('Troubleshooting & Debugging', student.troubleshooting_score),
    row('Design & Creativity', student.design_score),
  ].join('')

  const timeRows = [
    row('Intro & Pre-built', student.time_intro_score),
    row('Build Time', student.time_build_score),
    row('Playtime & Activity', student.time_play_score),
  ].join('')

  const notesRows = [
    noteRow('What Did We Learn Today?', student.what_learned_today),
    noteRow('Instructor Remarks', student.instructor_remarks),
    noteRow("Let's Learn More About", student.learn_more_about),
    noteRow('Safeguarding', student.safeguarding),
  ].join('')

  const notesSection = notesRows
    ? `<p style="margin:22px 0 2px;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:${brandAccent};">Notes</p>${notesRows}`
    : ''

  const feedbackHtml = [
    section('Lesson', lessonRows),
    section('Scores', scoreRows),
    section('Time management', timeRows),
    notesSection,
  ].join('')

  const button = (href: string, label: string, bg: string) =>
    `<a href="${href}" style="display:inline-block;background:${bg};color:#fff;text-decoration:none;font-weight:700;font-size:15px;padding:12px 22px;border-radius:10px;margin:6px 8px 6px 0;">${label}</a>`

  // Google review link: the session's VENUE first (each venue has its own
  // review page), falling back to an org-level link if one is set.
  const sessionVenue = (student.sessions as { venues?: { review_url?: string } } | null)?.venues
  const reviewUrl = (sessionVenue?.review_url || org?.review_url || '').trim()

  // Stack the action buttons vertically, each on its own line.
  const links = [
    student.drive_link ? button(student.drive_link, 'View session photos', '#4f46e5') : '',
    button(rateUrl, 'Rate your experience', '#f59e0b'),
    reviewUrl ? button(reviewUrl, '⭐ Write a Google review', '#4285F4') : '',
  ]
    .filter(Boolean)
    .map(b => `<div style="margin:0 0 10px;">${b}</div>`)
    .join('')

  const html = `
  <div style="background:#ffffff;padding:24px 16px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
    <div style="width:100%;max-width:600px;margin:0 auto;background:#fff;border:1px solid #eeeeee;border-radius:16px;overflow:hidden;">
      <div style="background:#ffffff;padding:26px 24px 18px;text-align:center;border-bottom:3px solid ${brandAccent};">
        <img src="${brandLogo}" alt="${esc(brandName)}" width="150" style="width:150px;max-width:62%;height:auto;" />
        <p style="margin:12px 0 0;color:#6b7280;font-size:12px;font-weight:700;letter-spacing:.08em;">SESSION FEEDBACK</p>
      </div>

      <div style="padding:24px 22px;">
        <p style="margin:0 0 14px;font-size:15px;color:#111827;line-height:1.6;">
          Hi,<br><br>
          Thank you for attending our session today! Here is <strong>${esc(childName)}</strong>'s
          feedback from <strong>${esc(sessionTitle)}</strong>.
        </p>

        ${feedbackHtml}

        ${links ? `<div style="margin:22px 0 4px;">${links}</div>` : ''}
        ${instructorName ? `<p style="margin:20px 0 0;font-size:14px;color:#374151;">Warm regards,<br><strong>${instructorName}</strong></p>` : ''}
      </div>

      <div style="background:#f9fafb;padding:18px 22px;border-top:1px solid #eee;">
        <p style="margin:0;font-size:13px;color:#6b7280;line-height:1.6;">
          For any queries, email us at
          <a href="mailto:${brandContactEmail}" style="color:${brandAccent};">${esc(brandContactEmail)}</a>
          or call <strong>${esc(brandContactPhone)}</strong>.
        </p>
      </div>
    </div>
  </div>`

  // End-of-term survey gate: for gated venues, the parent gets a link to a short
  // survey; the feedback unlocks on that page once they submit it.
  const surveyGated = !!(student.sessions as { venues?: { survey_gated?: boolean } } | null)?.venues?.survey_gated
  const reportUrl = `${appUrl}/report?s=${encodeURIComponent(studentId)}`
  const gatedHtml = `
  <div style="background:#ffffff;padding:24px 16px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
    <div style="width:100%;max-width:600px;margin:0 auto;background:#fff;border:1px solid #eeeeee;border-radius:16px;overflow:hidden;">
      <div style="background:#ffffff;padding:26px 24px 18px;text-align:center;border-bottom:3px solid ${brandAccent};">
        <img src="${brandLogo}" alt="${esc(brandName)}" width="150" style="width:150px;max-width:62%;height:auto;" />
        <p style="margin:12px 0 0;color:#6b7280;font-size:12px;font-weight:700;letter-spacing:.08em;">END-OF-TERM REPORT</p>
      </div>
      <div style="padding:24px 22px;">
        <p style="margin:0 0 14px;font-size:15px;color:#111827;line-height:1.6;">
          Hi,<br><br>
          <strong>${esc(childName)}</strong>'s end-of-term report from <strong>${esc(sessionTitle)}</strong> is ready!
        </p>
        <p style="margin:0 0 18px;font-size:15px;color:#111827;line-height:1.6;">
          We're planning an exciting Spring Term 2027. Please answer three quick questions to help us shape it —
          your child's report will appear straight after.
        </p>
        <div style="margin:0 0 10px;">${button(reportUrl, 'Complete the survey &amp; view the report', brandAccent)}</div>
        ${instructorName ? `<p style="margin:20px 0 0;font-size:14px;color:#374151;">Warm regards,<br><strong>${esc(instructorName)}</strong></p>` : ''}
      </div>
      <div style="background:#f9fafb;padding:18px 22px;border-top:1px solid #eee;">
        <p style="margin:0;font-size:13px;color:#6b7280;line-height:1.6;">
          For any queries, email us at
          <a href="mailto:${brandContactEmail}" style="color:${brandAccent};">${esc(brandContactEmail)}</a>
          or call <strong>${esc(brandContactPhone)}</strong>.
        </p>
      </div>
    </div>
  </div>`

  // TEST: while TEST_REDIRECT_EMAIL is set, deliver to that inbox instead of the
  // real parent (Resend test mode only delivers to your own address).
  const redirectTo = process.env.TEST_REDIRECT_EMAIL
  const to = redirectTo ? [redirectTo] : uniqueParents
  const testBanner = redirectTo
    ? `<div style="background:#fef3c7;color:#92400e;padding:10px 16px;font-size:13px;font-family:-apple-system,Segoe UI,Roboto,sans-serif;">TEST MODE — this would normally be sent to <strong>${esc(uniqueParents.join(', '))}</strong></div>`
    : ''

  const resend = new Resend(apiKey)
  const { error: sendError } = await resend.emails.send({
    from: `${brandName} <${brandFrom}>`,
    to,
    ...(brandReplyTo ? { replyTo: brandReplyTo } : {}),
    subject: surveyGated
      ? `${childName}'s end-of-term report is ready`
      : `${childName}'s feedback — ${sessionTitle}`,
    html: testBanner + (surveyGated ? gatedHtml : html),
  })

  if (sendError) {
    return NextResponse.json({ error: sendError.message }, { status: 502 })
  }

  const sentAt = new Date().toISOString()
  await supabase
    .from('students')
    .update({ feedback_sent_at: sentAt })
    .eq('id', studentId)

  return NextResponse.json({ ok: true, sentAt, recipients: uniqueParents })
}
