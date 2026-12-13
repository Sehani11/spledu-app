-- Supabase (Postgres) table for AI-generated CEFR assessments
-- Apply this in your Supabase SQL editor.

create table if not exists public.cefr_assessment_questions (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  options jsonb not null,
  correct_answer text not null,
  cefr_level text not null check (cefr_level in ('A1','A2','B1','B2','C1','C2')),
  weightage integer not null,
  is_active boolean not null default false,
  assessment_label text not null,
  programme_id text not null references public.programmes(id) on delete restrict on update cascade,
  archived_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Helpful indexes for lookups
create index if not exists idx_cefr_assessment_questions_active on public.cefr_assessment_questions (is_active);
create index if not exists idx_cefr_assessment_questions_level on public.cefr_assessment_questions (cefr_level);
create index if not exists idx_cefr_assessment_questions_label on public.cefr_assessment_questions (assessment_label);
create index if not exists idx_cefr_assessment_questions_programme on public.cefr_assessment_questions (programme_id);

-- Enable RLS (service_role key bypasses RLS automatically)
alter table public.cefr_assessment_questions enable row level security;

-- Grant schema usage & table privileges to Supabase roles
grant usage on schema public to anon, authenticated, service_role;
grant all on public.cefr_assessment_questions to service_role;
grant select on public.cefr_assessment_questions to anon, authenticated;

-- Optional: keep updated_at current
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_set_updated_at on public.cefr_assessment_questions;
create trigger trg_set_updated_at
before update on public.cefr_assessment_questions
for each row execute procedure public.set_updated_at();

