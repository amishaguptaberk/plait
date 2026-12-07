create table review_notes (
    id uuid primary key default gen_random_uuid(),
    member_id uuid not null references members(id) on delete cascade,
    author_id uuid not null references members(id) on delete cascade,
    body text not null check (char_length(body) between 1 and 4000),
    created_at timestamptz not null default now(),
    edited_at timestamptz
);
create index review_notes_member_idx on review_notes (member_id, created_at desc);

create table ai_suggestions (
    id uuid primary key default gen_random_uuid(),
    member_id uuid not null references members(id) on delete cascade,
    requested_by uuid not null references members(id) on delete cascade,
    kind text not null check (kind in ('weaver_brief')),
    summary text not null,
    points jsonb not null,
    cited_observation_ids uuid[] not null,
    model_id text not null,
    prompt_version text not null,
    created_at timestamptz not null default now()
);
create index ai_suggestions_member_idx on ai_suggestions (member_id, kind, created_at desc);
