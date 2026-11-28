import { NextResponse } from 'next/server'
import { Resend } from 'resend'
import { createServerSupabase } from '@/lib/supabase-server'
import { SURVEY_QUESTIONS } from '@/lib/survey'

// Public endpoint — parents aren't logged in. The student id in the link is
// the (unguessable) key; the database function only exposes that one child.
export async function POST(request: Request) {
  let body: { studentId?: string; answers?: string[] }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  const studentId = body.studentId
  const answers = body.answers || []
  if (!studentId) return NextResponse.json({ error: 'Missing report link.' }, { status: 400 })

  // Every question needs one of its listed options
  for (let i = 0; i < SURVEY_QUESTIONS.length; i++) {
    if (!SURVEY_QUESTIONS[i].options.includes(answers[i])) {
      return NextResponse.json({ error: 'Please answer every question.' }, { status: 422 })
    }
  }

  const supabase = await createServerSupabase()
  const { data: report, error } = await supabase.rpc('submit_survey', {
    p_student: studentId,
    p_q1: answers[0],
    p_q2: answers[1],
    p_q3: answers[2],
  })
  if (error || !report) {
    return NextResponse.json({ error: 'We couldn\'t find this report. Please use the link from your email.' }, { status: 404 })
  }

  // Email the answers to the brand's inbox (best-effort — never blocks the parent)
  const apiKey = process.env.RESEND_API_KEY
  if (apiKey) {
    const { data: org } = await supabase
      .from('organizations')
      .select('name, email_from, contact_email, accent_color')
      .eq('name', report.brand)
      .maybeSingle()
    const toEmail = org?.contact_email || process.env.RATINGS_TO_EMAIL
    const fromEmail = org?.email_from || process.env.FEEDBACK_FROM_EMAIL
    if (toEmail && fromEmail) {
      const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      const accent = org?.accent_color || '#4d8f0f'
      const rows = SURVEY_QUESTIONS.map((q, i) => `
        <p style="margin:16px 0 2px;font-size:13px;color:#6b7280;">${esc(q.question)}</p>
        <p style="margin:0;font-size:15px;color:#111827;"><strong>${esc(answers[i])}</strong></p>`).join('')
      const html = `
        <div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:600px;margin:0 auto;color:#111827;">
          <div style="border-bottom:3px solid ${accent};padding:16px 0;">
            <p style="margin:0;font-size:12px;font-weight:700;letter-spacing:.08em;color:#6b7280;">END-OF-TERM SURVEY RESPONSE</p>
            <p style="margin:6px 0 0;font-size:18px;"><strong>${esc(report.child_name)}</strong> · ${esc(report.session_title)}</p>
          </div>
          ${rows}
        </div>`
      await new Resend(apiKey).emails.send({
        from: `${org?.name || 'Creative IQ'} Surveys <${fromEmail}>`,
        to: toEmail,
        subject: `Survey response — ${report.child_name}`,
        html,
      }).catch(() => {})
    }
  }

  return NextResponse.json({ ok: true, report })
}
