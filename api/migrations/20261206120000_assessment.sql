-- B1 (#4): assessment submissions (versioned), self-reported scores and confirmed preferences.

create table assessment_responses (
    id uuid primary key default gen_random_uuid(),
    member_id uuid not null references members (id) on delete cascade,
    version integer not null check (version >= 1),
    kind text not null check (kind in ('intake', 'check_in')),
    answers jsonb not null,             -- all 18 question ids; unanswered is null
    goals jsonb not null,
    goal_details jsonb not null default '{}',
    why jsonb not null default '{}',
    your_week jsonb not null,
    pain_level text check (pain_level in ('minor', 'moderate', 'significant')),
    pain_description text,
    seed_source text check (seed_source in ('demo_persona')),
    submitted_at timestamptz not null default now(),
    unique (member_id, version)
);

-- Written only by assessment submission (intake or check-in).
create table self_reported_scores (
    id uuid primary key default gen_random_uuid(),
    member_id uuid not null references members (id) on delete cascade,
    response_id uuid not null unique references assessment_responses (id) on delete cascade,
    version integer not null,
    move integer check (move between 0 and 100),
    mend integer check (mend between 0 and 100),
    mind integer check (mind between 0 and 100),
    maint integer check (maint between 0 and 100),
    overall integer check (overall between 0 and 100),
    connection integer check (connection between 0 and 100),
    source text not null default 'self_report' check (source = 'self_report'),
    label text not null default 'Self-reported starting score',
    computed_at timestamptz not null default now()
);

-- Shared with B2 ("Here's what we heard"): candidates from free text, confirmed by the member.
create table preferences (
    id uuid primary key default gen_random_uuid(),
    member_id uuid not null references members (id) on delete cascade,
    response_id uuid references assessment_responses (id) on delete cascade,
    key text not null,
    value jsonb not null,
    status text not null check (status in ('candidate', 'confirmed')),
    source text not null,
    source_text text,
    created_at timestamptz not null default now()
);

create index preferences_member_idx on preferences (member_id, status);
