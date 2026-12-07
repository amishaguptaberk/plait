-- B4 (#11): weekly proposals she controls. Nothing is a commitment until she accepts it.
create table plan_items (
    id uuid primary key default gen_random_uuid(),
    member_id uuid not null references members (id) on delete cascade,
    week_start date not null check (extract(isodow from week_start) = 1),   -- ISO week, Monday
    activity_id text not null references activities (id),
    status text not null check (status in ('proposed', 'accepted', 'removed')),
    "where" text not null check ("where" in ('at_plait', 'outdoors', 'on_your_own')),
    times_per_week integer not null check (times_per_week between 1 and 7),
    suggested_day date not null,
    suggested_time text,                -- "HH:MM", simulated; null for on-your-own items
    availability_label text,            -- "Simulated availability" when a time is given
    goals jsonb not null,               -- goal ids it serves
    reason text not null,
    cited_inputs jsonb not null,        -- [{type, id}], each resolving to her confirmed data
    method text not null check (method = 'deterministic_ranker'),
    note text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    check (suggested_day between week_start and week_start + 6)
);

create index plan_items_member_week_idx on plan_items (member_id, week_start, status);
