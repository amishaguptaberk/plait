-- B6 (#14): what she did. Only her own actions change an item's status; time never does.
alter table plan_items drop constraint plan_items_status_check;
alter table plan_items add constraint plan_items_status_check
    check (status in ('proposed', 'accepted', 'completed', 'skipped', 'removed'));
alter table plan_items add column completed_at timestamptz;
alter table plan_items add column day_history jsonb not null default '[]';  -- [{day, changed_at}], oldest first

create table activity_logs (
    id uuid primary key default gen_random_uuid(),
    member_id uuid not null references members (id) on delete cascade,
    plan_item_id uuid not null references plan_items (id) on delete cascade,
    kind text not null check (kind in ('completed', 'skipped')),
    day date not null,                  -- the calendar day it was done (or skipped)
    logged_at timestamptz not null default now()
);
-- One completion per item per day: a habit checked off twice on one day counts once.
create unique index activity_logs_one_completion_per_day on activity_logs (plan_item_id, day) where kind = 'completed';
create index activity_logs_member_idx on activity_logs (member_id, logged_at desc);

create table activity_feedback (
    id uuid primary key default gen_random_uuid(),
    log_id uuid not null unique references activity_logs (id) on delete cascade,   -- one per completion
    member_id uuid not null references members (id) on delete cascade,
    difficulty text not null check (difficulty in ('too_easy', 'about_right', 'too_hard')),
    fit text not null check (fit in ('fit_well', 'okay', 'did_not_fit')),
    note text check (note is null or char_length(note) <= 500),
    created_at timestamptz not null default now()
);
