'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import type { Profile, Session, SessionInstructor, Organization } from '@/lib/types'
import Link from 'next/link'
import RobotArt from '@/app/components/RobotArt'
import { AppHeader, CountUp, NEUTRAL_BRAND, ProgressRing, useBrandColor, useSpotlight } from '@/app/components/ui'

type DashSession = Session & { students?: { id: string; feedback_sent_at: string | null }[] }
type Filter = 'upcoming' | 'completed' | 'all'

export default function Dashboard() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [orgs, setOrgs] = useState<Organization[]>([])
  const [activeOrg, setActiveOrg] = useState<Organization | null>(null)
  const [sessions, setSessions] = useState<DashSession[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<Filter>('upcoming')
  useBrandColor(activeOrg?.accent_color)
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    async function loadData() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }

      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single()

      if (profileData && profileData.active === false) {
        await supabase.auth.signOut()
        router.push('/login?error=' + encodeURIComponent('Your access has been removed. Please contact your admin.'))
        return
      }
      setProfile(profileData)

      // Resolve the active brand
      const { data: orgList } = await supabase.from('organizations').select('*').order('name')
      const allOrgs = orgList || []
      const isSuper = !!profileData?.is_super

      // Which brands can this person see? Super-users see all; everyone else
      // sees the brands they're a member of (an instructor can work for both).
      const { data: memRows } = await supabase
        .from('memberships').select('org_id').eq('user_id', user.id)
      const memIds = (memRows || []).map(m => m.org_id)
      const myOrgs = isSuper
        ? allOrgs
        : allOrgs.filter(o => memIds.includes(o.id) || o.id === profileData?.org_id)
      setOrgs(myOrgs)

      let activeId: string | null = profileData?.org_id ?? myOrgs[0]?.id ?? null
      if (isSuper || myOrgs.length > 1) {
        const stored = typeof window !== 'undefined' ? localStorage.getItem('activeOrgId') : null
        activeId = stored && myOrgs.some(o => o.id === stored)
          ? stored
          : (activeId && myOrgs.some(o => o.id === activeId)
              ? activeId
              : (myOrgs.find(o => o.slug === 'creative-iq')?.id ?? myOrgs[0]?.id ?? activeId))
      }
      setActiveOrg(myOrgs.find(o => o.id === activeId) ?? null)

      // Sessions for the active brand (RLS also restricts to what the user may see)
      let q = supabase
        .from('sessions')
        .select(`*, venues ( name, brand, requires_photos ), session_instructors ( profiles ( id, full_name ) ), students ( id, feedback_sent_at )`)
        .order('date', { ascending: true })
      if (activeId) q = q.eq('org_id', activeId)
      const { data: sessionsData } = await q

      setSessions(sessionsData || [])
      setLoading(false)
    }
    loadData()
  }, [])

  function switchOrg(id: string) {
    try { localStorage.setItem('activeOrgId', id) } catch {}
    window.location.reload()
  }

  async function handleLogout() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  const brandStyle = { '--brand': activeOrg?.accent_color || NEUTRAL_BRAND } as React.CSSProperties

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={brandStyle}>
        <p className="text-ink-muted font-display text-lg">Loading…</p>
      </div>
    )
  }

  const firstName = (profile?.full_name || '').split(' ')[0]
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

  const upcoming = sessions.filter(s => s.status !== 'completed')
  const completed = sessions.filter(s => s.status === 'completed')
  const allPupils = sessions.flatMap(s => s.students || [])
  const sentPupils = allPupils.filter(p => p.feedback_sent_at).length
  const awaiting = upcoming.flatMap(s => s.students || []).filter(p => !p.feedback_sent_at).length
  const share = allPupils.length ? sentPupils / allPupils.length : 0
  const next = upcoming[0]
  const shown = filter === 'upcoming' ? upcoming : filter === 'completed' ? completed : sessions

  return (
    <div className="min-h-screen pb-16" style={brandStyle}>
      <AppHeader
        logo={activeOrg?.logo_path}
        brandName={activeOrg?.name}
        orgs={orgs}
        activeOrgId={activeOrg?.id}
        onSwitchOrg={switchOrg}
        isAdmin={profile?.role === 'admin'}
        current="dashboard"
        userName={profile?.full_name}
        onSignOut={handleLogout}
      />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 mt-8">
        {/* ===== Bento ===== */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Welcome */}
          <section className="clay pop-in col-span-2 p-6 sm:p-7 flex items-center gap-5 overflow-hidden relative"
            style={{ background: 'linear-gradient(135deg, rgb(255 255 255 / 0.95) 40%, var(--brand-soft))' }}>
            <div className="min-w-0 flex-1">
              <p className="eyebrow">{today}</p>
              <h1 className="text-3xl sm:text-4xl font-black mt-1.5 leading-tight">
                {greeting}{firstName ? `, ${firstName}` : ''}!
              </h1>
              <p className="text-ink-muted mt-2">
                {awaiting > 0
                  ? <><strong className="text-brand-strong">{awaiting} pupil{awaiting === 1 ? '' : 's'}</strong> still need today&apos;s feedback.</>
                  : 'You’re all caught up. Lovely work.'}
              </p>
              {next && (
                <Link href={`/sessions/${next.id}`} className="btn btn-brand mt-5">
                  Open next session
                  <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4.5 13 10l-5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </Link>
              )}
            </div>
            <RobotArt spot="hello" brand={activeOrg?.slug} size={150} className="hidden sm:block -mr-2 -mb-6 self-end" />
          </section>

          {/* Feedback ring */}
          <section className="clay pop-in p-5 flex flex-col items-center justify-center text-center" style={{ '--delay': '60ms' } as React.CSSProperties}>
            <ProgressRing value={share} size={118} stroke={12}>
              <div>
                <p className="font-display text-3xl font-black leading-none"><CountUp value={Math.round(share * 100)} />%</p>
                <p className="text-[11px] font-bold text-ink-muted mt-1">sent</p>
              </div>
            </ProgressRing>
            <p className="text-sm font-bold mt-3">Feedback sent</p>
            <p className="text-xs text-ink-muted">{sentPupils} of {allPupils.length} pupils</p>
          </section>

          {/* Next up */}
          <section className="clay pop-in p-5 flex flex-col" style={{ '--delay': '120ms' } as React.CSSProperties}>
            <p className="eyebrow">Next up</p>
            {next ? (
              <>
                <p className="mt-2"><span className={`chip ${relative(next.date).tone}`}>{relative(next.date).label}</span></p>
                <p className="font-display text-xl font-black mt-3 leading-tight line-clamp-2">{next.title}</p>
                <p className="text-sm text-ink-muted mt-1 truncate">{next.venues?.name}</p>
                <p className="text-sm font-semibold mt-auto pt-3">
                  {formatDate(next.date)}{next.time ? ` · ${next.time.slice(0, 5)}` : ''}
                </p>
              </>
            ) : (
              <p className="text-sm text-ink-muted mt-2">Nothing scheduled.</p>
            )}
          </section>

          {/* Stat tiles */}
          <Stat label="Upcoming sessions" value={upcoming.length} delay={160} tone="var(--robo-blue)" />
          <Stat label="Awaiting feedback" value={awaiting} delay={200} tone="var(--robo-coral)" />
          <Stat label="Completed" value={completed.length} delay={240} tone="var(--robo-lime)" />
          <Stat label="Pupils this view" value={allPupils.length} delay={280} tone="var(--robo-purple)" />
        </div>

        {/* ===== Sessions ===== */}
        <section className="mt-10">
          <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
            <h2 className="text-2xl font-black">Sessions</h2>
            <div className="segmented" role="group" aria-label="Filter sessions">
              {([['upcoming', `Upcoming ${upcoming.length}`], ['completed', `Completed ${completed.length}`], ['all', 'All']] as const).map(([k, label]) => (
                <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}>{label}</button>
              ))}
            </div>
          </div>

          {shown.length === 0 ? (
            <div className="clay p-10 text-center">
              <RobotArt spot="empty" size={110} className="mb-2" />
              <h3 className="text-xl font-black">
                {sessions.length === 0 ? 'No sessions yet' : filter === 'upcoming' ? 'Nothing coming up' : 'Nothing here yet'}
              </h3>
              <p className="text-ink-muted mt-1">
                {sessions.length === 0 ? 'When sessions are added to the rota, they’ll appear here.' : 'Try another tab.'}
              </p>
            </div>
          ) : (
            <div className="grid gap-3">
              {shown.map((s, i) => <SessionCard key={s.id} session={s} index={i} />)}
            </div>
          )}
        </section>
      </main>
    </div>
  )
}

function Stat({ label, value, delay, tone }: { label: string; value: number; delay: number; tone: string }) {
  return (
    <section className="clay pop-in tile-hover p-5 relative overflow-hidden" style={{ '--delay': `${delay}ms` } as React.CSSProperties}>
      <span aria-hidden="true" className="absolute -right-6 -top-6 w-20 h-20 rounded-full opacity-20" style={{ background: tone }} />
      <p className="font-display text-4xl font-black leading-none"><CountUp value={value} /></p>
      <p className="text-sm font-semibold text-ink-muted mt-2">{label}</p>
    </section>
  )
}

function SessionCard({ session, index }: { session: DashSession; index: number }) {
  const spot = useSpotlight<HTMLAnchorElement>()
  const done = session.status === 'completed'
  const d = session.date ? new Date(session.date + 'T00:00:00') : null
  const pupils = session.students || []
  const sent = pupils.filter(p => p.feedback_sent_at).length
  const pct = pupils.length ? Math.round((sent / pupils.length) * 100) : 0
  const instructors = (session.session_instructors || [])
    .map((si: SessionInstructor) => si.profiles?.full_name)
    .filter(Boolean)
    .join(', ')
  const rel = relative(session.date)

  return (
    <Link
      href={`/sessions/${session.id}`}
      {...spot}
      className="clay spotlight tile-hover pop-in group flex items-center gap-4 p-4 sm:p-5"
      style={{ '--delay': `${Math.min(index, 8) * 40}ms` } as React.CSSProperties}
    >
      {/* Date block */}
      <div className={`shrink-0 w-[68px] text-center rounded-2xl py-2.5 ${done ? 'bg-slate-100' : 'bg-brand-soft'}`}>
        <p className={`text-[11px] font-black uppercase ${done ? 'text-ink-muted' : 'text-brand-strong'}`}>
          {d ? d.toLocaleDateString('en-GB', { weekday: 'short' }) : '—'}
        </p>
        <p className="font-display text-[1.7rem] font-black leading-none">{d ? d.getDate() : ''}</p>
        <p className="text-[11px] font-bold uppercase text-ink-muted">
          {d ? d.toLocaleDateString('en-GB', { month: 'short' }) : ''}
        </p>
      </div>

      <div className="min-w-0 flex-1 relative">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="text-lg font-black truncate">{session.title}</h3>
          {!done && <span className={`chip ${rel.tone}`}>{rel.label}</span>}
          {session.venues?.requires_photos && <span className="chip bg-violet-100 text-violet-800">Photos</span>}
        </div>
        <p className="text-sm text-ink-muted truncate">
          {session.venues?.name}
          {session.time ? ` · ${session.time.slice(0, 5)}` : ''}
          {instructors ? ` · ${instructors}` : ''}
        </p>
        {pupils.length > 0 && (
          <div className="flex items-center gap-3 mt-2.5 max-w-sm">
            <div className="h-2 flex-1 rounded-full bg-slate-100 overflow-hidden" role="progressbar"
              aria-valuenow={sent} aria-valuemin={0} aria-valuemax={pupils.length} aria-label="Feedback sent">
              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: 'var(--brand)' }} />
            </div>
            <span className="text-xs font-bold text-ink-muted whitespace-nowrap">{sent}/{pupils.length} sent</span>
          </div>
        )}
      </div>

      <div className="shrink-0 flex items-center gap-2 relative">
        {done && <span className="chip bg-brand-soft text-brand-strong">Completed</span>}
        <span className="grid place-items-center w-9 h-9 rounded-full bg-slate-100 transition group-hover:bg-brand-strong group-hover:text-white text-ink-muted">
          <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4.5 13 10l-5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
      </div>
    </Link>
  )
}

function formatDate(date: string | null) {
  if (!date) return ''
  return new Date(date + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

function relative(date: string | null): { label: string; tone: string } {
  if (!date) return { label: 'No date', tone: 'bg-slate-100 text-ink-muted' }
  const t = new Date(); t.setHours(0, 0, 0, 0)
  const days = Math.round((new Date(date + 'T00:00:00').getTime() - t.getTime()) / 86400000)
  if (days === 0) return { label: 'Today', tone: 'bg-brand-strong text-white' }
  if (days === 1) return { label: 'Tomorrow', tone: 'bg-sky-100 text-sky-800' }
  if (days > 1) return { label: `In ${days} days`, tone: 'bg-sky-100 text-sky-800' }
  return { label: 'Feedback due', tone: 'bg-amber-100 text-amber-900' }
}
