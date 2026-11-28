-- ============================================================
-- End-of-term survey gate (Creative IQ: St Andrews & Grange).
-- Parents complete a short survey, then the child's feedback
-- unlocks on the same page. Gated per venue.
-- Safe to re-run. Run ONCE in Supabase → SQL Editor.
-- ============================================================

-- 1. Per-venue switch + per-pupil "survey done" marker ----------
alter table public.venues   add column if not exists survey_gated boolean not null default false;
alter table public.students add column if not exists survey_submitted_at timestamptz;

-- 2. Store the responses ----------------------------------------
create table if not exists public.survey_responses (
  id         uuid primary key default gen_random_uuid(),
  student_id uuid references public.students(id) on delete cascade,
  org_id     uuid,
  q1 text, q2 text, q3 text,
  created_at timestamptz not null default now()
);
alter table public.survey_responses enable row level security;
drop policy if exists survey_responses_admin on public.survey_responses;
create policy survey_responses_admin on public.survey_responses
  for select using (public.is_admin());
-- (inserts happen only via the SECURITY DEFINER function below)

-- 3. Public read of a child's report state (+ feedback once the
--    survey is done). SECURITY DEFINER so the parent (anon) can read
--    just this one child by its unguessable id, without opening up
--    the students table. Feedback is withheld until the survey is in.
create or replace function public.get_report(p_student uuid)
returns json language sql security definer stable set search_path = public as $$
  select case when s.id is null then null else json_build_object(
    'child_name',      s.full_name,
    'session_title',   sess.title,
    'survey_required', coalesce(v.survey_gated, false),
    'survey_done',     s.survey_submitted_at is not null,
    'brand',           o.name,
    'accent',          o.accent_color,
    'logo',            o.logo_path,
    'contact_email',   o.contact_email,
    'feedback', case
      when s.survey_submitted_at is not null or not coalesce(v.survey_gated, false)
      then json_build_object(
        'level',         s.level,
        'date',          coalesce(s.attended_on::text, sess.date::text),
        'day',           s.day_number,
        'lesson_focus',  s.lesson_focus,
        'understanding', s.understanding_score,
        'troubleshooting', s.troubleshooting_score,
        'design',        s.design_score,
        'time_intro',    s.time_intro_score,
        'time_build',    s.time_build_score,
        'time_play',     s.time_play_score,
        'what_learned',  s.what_learned_today,
        'remarks',       s.instructor_remarks,
        'learn_more',    s.learn_more_about,
        'safeguarding',  s.safeguarding,
        'drive_link',    s.drive_link
      ) else null end
  ) end
  from public.students s
  left join public.sessions sess on sess.id = s.session_id
  left join public.venues v on v.id = sess.venue_id
  left join public.organizations o on o.id = s.org_id
  where s.id = p_student;
$$;
grant execute on function public.get_report(uuid) to anon, authenticated;

-- 4. Submit the survey, mark it done, return the unlocked report.
create or replace function public.submit_survey(p_student uuid, p_q1 text, p_q2 text, p_q3 text)
returns json language plpgsql security definer set search_path = public as $$
declare oid uuid;
begin
  select org_id into oid from public.students where id = p_student;
  insert into public.survey_responses(student_id, org_id, q1, q2, q3)
    values (p_student, oid, p_q1, p_q2, p_q3);
  update public.students
    set survey_submitted_at = coalesce(survey_submitted_at, now())
    where id = p_student;
  return public.get_report(p_student);
end $$;
grant execute on function public.submit_survey(uuid, text, text, text) to anon, authenticated;

-- 5. Turn the gate ON for the two end-of-term venues:
-- update public.venues set survey_gated = true where name ilike '%andrew%' or name ilike '%grange%';
