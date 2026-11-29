import { NextResponse } from 'next/server'
import { Resend } from 'resend'
import { createServerSupabase } from '@/lib/supabase-server'
import { renderFeedbackEmail, renderReportReadyEmail, type EmailBrand } from '@/lib/email-template'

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
  const rateUrl = `${appUrl}/rate?n=${encodeURIComponent(childName)}&se=${encodeURIComponent(sessionTitle)}&b=${encodeURIComponent(org?.slug || 'creative-iq')}`

  const esc = (s: unknown) =>
    String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

  const brand: EmailBrand = {
    name: brandName,
    slug: org?.slug || 'creative-iq',
    accent: brandAccent,
    logoUrl: `${appUrl}${brandLogoPath}`,
    contactEmail: brandContactEmail,
    contactPhone: brandContactPhone,
  }
  // Robot images are served from the site (public/robots/email/)
  const img = (file: string) => `${appUrl}/robots/email/${file}`

  const shownDate = student.attended_on || student.sessions?.date
  const dateLabel = shownDate
    ? new Date(shownDate + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
    : null

  // Google review link: the session's VENUE first (each venue has its own
  // review page), falling back to an org-level link if one is set.
  const sessionVenue = (student.sessions as { venues?: { review_url?: string } } | null)?.venues
  const reviewUrl = (sessionVenue?.review_url || org?.review_url || '').trim()

  const html = renderFeedbackEmail({
    brand,
    img,
    childName,
    sessionTitle,
    dateLabel,
    lesson: [
      { label: 'Level', value: student.level },
      { label: 'Date', value: dateLabel },
      { label: 'Day', value: student.day_number },
      { label: 'Repeat session', value: student.is_repeat ? 'Yes' : '' },
      { label: 'Lesson Focus', value: student.lesson_focus },
    ],
    scores: [
      { label: 'Understanding of Instructions', value: student.understanding_score != null ? `${student.understanding_score} / 5` : '' },
      { label: 'Troubleshooting & Debugging', value: student.troubleshooting_score },
      { label: 'Design & Creativity', value: student.design_score },
    ],
    time: [
      { label: 'Intro & Pre-built', value: student.time_intro_score },
      { label: 'Build Time', value: student.time_build_score },
      { label: 'Playtime & Activity', value: student.time_play_score },
    ],
    notes: [
      { label: 'What Did We Learn Today?', value: student.what_learned_today },
      { label: 'Instructor Remarks', value: student.instructor_remarks },
      { label: "Let's Learn More About", value: student.learn_more_about },
      { label: 'Safeguarding', value: student.safeguarding },
    ],
    photosUrl: student.drive_link,
    rateUrl,
    reviewUrl: reviewUrl || null,
    instructorName,
  })

  // End-of-term survey gate: for gated venues, the parent gets a link to a short
  // survey; the feedback unlocks on that page once they submit it.
  const surveyGated = !!(student.sessions as { venues?: { survey_gated?: boolean } } | null)?.venues?.survey_gated
  const reportUrl = `${appUrl}/report?s=${encodeURIComponent(studentId)}`
  const gatedHtml = renderReportReadyEmail({ brand, img, childName, sessionTitle, reportUrl, instructorName })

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
    // test banner goes just inside <body> (the template is a full HTML document)
    html: (surveyGated ? gatedHtml : html).replace(/(<body[^>]*>)/, `$1${testBanner}`),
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
