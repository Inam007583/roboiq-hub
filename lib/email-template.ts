// Parent email templates (feedback + end-of-term "report ready").
// Email-safe HTML: tables, inline styles, no CSS masks or web fonts required.
// Kept free of imports so it can also be run directly for previews.

export interface EmailBrand {
  name: string
  slug: string
  accent: string        // brand hex, e.g. #4d8f0f
  logoUrl: string
  contactEmail: string
  contactPhone: string
}

/** Turns an image file name (in public/robots/email/) into a src URL. */
export type ImageSrc = (file: string) => string

export interface EmailRow { label: string; value: unknown }

export interface FeedbackEmailData {
  brand: EmailBrand
  childName: string
  sessionTitle: string
  dateLabel?: string | null
  lesson: EmailRow[]
  scores: EmailRow[]
  time: EmailRow[]
  notes: EmailRow[]
  photosUrl?: string | null
  rateUrl: string
  reviewUrl?: string | null
  instructorName?: string | null
  img: ImageSrc
}

export interface ReportReadyEmailData {
  brand: EmailBrand
  childName: string
  sessionTitle: string
  reportUrl: string
  instructorName?: string | null
  img: ImageSrc
}

/** Header robot per brand: Creative IQ → green (waving), RoboThink → blue (its theme colour). */
export function brandRobot(slug: string) {
  return slug === 'robothink' ? 'coding-game-design-robot.png' : 'birthdays-workshop-robot.png'
}
/** End-of-term "report ready" email: the cheering robot. */
export const REPORT_ROBOT = 'jr-engineer-robot.png'

/** Every image a template can use (for inlining in previews). */
export function emailImageFiles() {
  return [
    'birthdays-workshop-robot.png', 'coding-game-design-robot.png', REPORT_ROBOT,
  ]
}

// ---------- helpers ----------
const esc = (v: unknown) =>
  String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function mix(hex: string, withHex: string, amount: number) {
  const p = (h: string) => {
    const n = h.replace('#', '')
    const full = n.length === 3 ? n.split('').map(c => c + c).join('') : n
    return [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16))
  }
  const a = p(hex), b = p(withHex)
  return '#' + a.map((v, i) => Math.round(v * (1 - amount) + b[i] * amount).toString(16).padStart(2, '0')).join('')
}

const FONT = "'Nunito','Segoe UI',-apple-system,Roboto,Helvetica,Arial,sans-serif"
const BODY_FONT = "-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
const INK = '#0b1220'
const MUTED = '#475569'
const LINE = '#e9edf3'

function colours(accent: string) {
  return {
    strong: mix(accent, '#000000', 0.2),  // ≥4.5:1 with white text
    soft: mix(accent, '#ffffff', 0.9),
    line: mix(accent, '#ffffff', 0.7),
  }
}

function pillButton(href: string, label: string, bg: string, color = '#ffffff') {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 10px;"><tr>
    <td style="border-radius:999px;background:${bg};">
      <a href="${esc(href)}" style="display:inline-block;padding:13px 26px;border-radius:999px;font-family:${BODY_FONT};font-size:15px;font-weight:700;color:${color};text-decoration:none;">${label}</a>
    </td></tr></table>`
}

function shell(opts: {
  brand: EmailBrand
  preheader: string
  eyebrow: string
  title: string
  subtitle: string
  robot: string
  body: string
  img: ImageSrc
}) {
  const { brand, img } = opts
  const c = colours(brand.accent)

  return `<!doctype html>
<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"></head>
<body style="margin:0;padding:0;background:#f3f5f9;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${esc(opts.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f3f5f9;">
<tr><td align="center" style="padding:24px 12px;">

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:#ffffff;border:1px solid ${LINE};border-radius:24px;overflow:hidden;">

    <!-- Header -->
    <tr><td style="background:${c.soft};padding:24px 24px 0;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td valign="top" style="padding-bottom:24px;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
            <td style="background:#ffffff;border-radius:14px;padding:6px 12px;">
              <img src="${esc(brand.logoUrl)}" alt="${esc(brand.name)}" height="36" style="display:block;height:36px;width:auto;border:0;" />
            </td></tr></table>
          <p style="margin:20px 0 6px;font-family:${BODY_FONT};font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:${c.strong};">${esc(opts.eyebrow)}</p>
          <h1 style="margin:0;font-family:${FONT};font-size:26px;line-height:1.15;font-weight:800;color:${INK};">${esc(opts.title)}</h1>
          <p style="margin:8px 0 0;font-family:${BODY_FONT};font-size:14px;line-height:1.5;color:${MUTED};">${esc(opts.subtitle)}</p>
        </td>
        <td valign="bottom" align="right" width="132" style="width:132px;">
          <img src="${esc(img(opts.robot))}" alt="" width="124" style="display:block;width:124px;max-width:100%;height:auto;border:0;" />
        </td>
      </tr></table>
    </td></tr>
    <tr><td style="height:4px;background:${brand.accent};font-size:0;line-height:0;">&nbsp;</td></tr>

    <!-- Body -->
    <tr><td style="padding:26px 24px 8px;font-family:${BODY_FONT};color:${INK};">
      ${opts.body}
    </td></tr>

    <!-- Footer -->
    <tr><td style="padding:18px 24px 22px;border-top:1px solid ${LINE};">
      <p style="margin:0;font-family:${BODY_FONT};font-size:13px;line-height:1.6;color:${MUTED};">
        Questions? Email <a href="mailto:${esc(brand.contactEmail)}" style="color:${c.strong};font-weight:700;">${esc(brand.contactEmail)}</a>
        or call <strong style="color:${INK};">${esc(brand.contactPhone)}</strong>.
      </p>
    </td></tr>
  </table>

</td></tr>
</table>
</body></html>`
}

function section(title: string, rowsHtml: string, accent: string) {
  if (!rowsHtml) return ''
  const c = colours(accent)
  return `
    <p style="margin:24px 0 8px;"><span style="display:inline-block;padding:5px 11px;border-radius:999px;background:${c.soft};color:${c.strong};font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;">${esc(title)}</span></p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="table-layout:fixed;border-collapse:collapse;">${rowsHtml}</table>`
}

function rows(items: EmailRow[]) {
  return items
    .filter(r => r.value != null && r.value !== '')
    .map(r => `<tr>
        <td width="42%" style="width:42%;padding:9px 12px 9px 0;border-bottom:1px solid ${LINE};font-size:13px;line-height:1.45;color:${MUTED};vertical-align:top;word-break:break-word;">${esc(r.label)}</td>
        <td style="padding:9px 0;border-bottom:1px solid ${LINE};font-size:14px;line-height:1.5;font-weight:600;color:${INK};vertical-align:top;word-break:break-word;">${esc(r.value)}</td>
      </tr>`)
    .join('')
}

function notes(items: EmailRow[]) {
  return items
    .filter(r => r.value != null && r.value !== '')
    .map(r => `
      <div style="margin:10px 0 0;padding:13px 15px;background:#f8fafc;border:1px solid ${LINE};border-radius:14px;">
        <p style="margin:0 0 3px;font-size:12px;font-weight:700;color:${MUTED};">${esc(r.label)}</p>
        <p style="margin:0;font-size:14px;line-height:1.55;color:${INK};word-break:break-word;">${esc(r.value)}</p>
      </div>`)
    .join('')
}

// ---------- templates ----------
export function renderFeedbackEmail(d: FeedbackEmailData) {
  const c = colours(d.brand.accent)
  const notesHtml = notes(d.notes)
  const buttons = [
    d.photosUrl ? pillButton(d.photosUrl, 'View session photos', '#4f46e5') : '',
    pillButton(d.rateUrl, 'Rate your experience', c.strong),
    d.reviewUrl ? pillButton(d.reviewUrl, '&#9733;&nbsp; Write a Google review', '#1a73e8') : '',
  ].join('')

  const body = `
      <p style="margin:0;font-size:15px;line-height:1.6;">Hi,</p>
      <p style="margin:10px 0 0;font-size:15px;line-height:1.6;">
        Thank you for coming along today! Here is <strong>${esc(d.childName)}</strong>&rsquo;s feedback from <strong>${esc(d.sessionTitle)}</strong>.
      </p>
      ${section('Lesson', rows(d.lesson), d.brand.accent)}
      ${section('Scores', rows(d.scores), d.brand.accent)}
      ${section('Time management', rows(d.time), d.brand.accent)}
      ${notesHtml ? `<p style="margin:24px 0 0;"><span style="display:inline-block;padding:5px 11px;border-radius:999px;background:${c.soft};color:${c.strong};font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;">Notes</span></p>${notesHtml}` : ''}
      <div style="margin:28px 0 6px;">${buttons}</div>
      ${d.instructorName ? `<p style="margin:18px 0 18px;font-size:14px;line-height:1.6;color:${MUTED};">Warm regards,<br><strong style="color:${INK};">${esc(d.instructorName)}</strong></p>` : ''}`

  return shell({
    brand: d.brand,
    img: d.img,
    preheader: `${d.childName}'s feedback from ${d.sessionTitle} is here.`,
    eyebrow: 'Session feedback',
    title: `${d.childName}'s session report`,
    subtitle: [d.sessionTitle, d.dateLabel].filter(Boolean).join(' · '),
    robot: brandRobot(d.brand.slug),
    body,
  })
}

export function renderReportReadyEmail(d: ReportReadyEmailData) {
  const c = colours(d.brand.accent)
  const body = `
      <p style="margin:0;font-size:15px;line-height:1.6;">Hi,</p>
      <p style="margin:10px 0 0;font-size:15px;line-height:1.6;">
        <strong>${esc(d.childName)}</strong>&rsquo;s end-of-term report from <strong>${esc(d.sessionTitle)}</strong> is ready!
      </p>
      <p style="margin:10px 0 0;font-size:15px;line-height:1.6;">
        We&rsquo;re planning an exciting Spring Term 2027. Answer three quick questions to help us shape it &mdash;
        the report appears straight after.
      </p>
      <div style="margin:24px 0 6px;">${pillButton(d.reportUrl, 'Complete the survey &amp; view the report', c.strong)}</div>
      <p style="margin:0;font-size:12px;color:${MUTED};">Takes under a minute.</p>
      ${d.instructorName ? `<p style="margin:22px 0 18px;font-size:14px;line-height:1.6;color:${MUTED};">Warm regards,<br><strong style="color:${INK};">${esc(d.instructorName)}</strong></p>` : '<p style="margin:0 0 18px;"></p>'}`

  return shell({
    brand: d.brand,
    img: d.img,
    preheader: `Answer 3 quick questions to unlock ${d.childName}'s end-of-term report.`,
    eyebrow: 'End-of-term report',
    title: `${d.childName}'s report is ready`,
    subtitle: d.sessionTitle,
    robot: REPORT_ROBOT,
    body,
  })
}
