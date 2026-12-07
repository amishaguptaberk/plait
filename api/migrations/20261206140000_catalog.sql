-- B3 (#8): the curated activity catalog (sample data) and members' add-ons.
create table activities (
    id text primary key,
    proposable boolean not null,   -- false: clinical services and diagnostics, information only
    data jsonb not null
);

create table member_add_ons (
    member_id uuid not null references members (id) on delete cascade,
    add_on text not null check (add_on in ('mend')),
    primary key (member_id, add_on)
);
