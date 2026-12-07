create table members (
    id uuid primary key default gen_random_uuid(),
    display_name text not null,
    role text not null check (role in ('member', 'weaver')),
    is_demo boolean not null default true,
    auth_subject text unique,
    created_at timestamptz not null default now()
);

create table weaver_assignments (
    weaver_id uuid not null references members (id) on delete cascade,
    member_id uuid not null references members (id) on delete cascade,
    unique (weaver_id, member_id)
);
