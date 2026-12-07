-- weaver_id must reference a Weaver and member_id a member.
alter table members add constraint members_id_role_key unique (id, role);

alter table weaver_assignments
    add column weaver_role text not null default 'weaver' check (weaver_role = 'weaver'),
    add column member_role text not null default 'member' check (member_role = 'member');

alter table weaver_assignments drop constraint weaver_assignments_weaver_id_fkey;
alter table weaver_assignments drop constraint weaver_assignments_member_id_fkey;

alter table weaver_assignments
    add foreign key (weaver_id, weaver_role) references members (id, role) on delete cascade,
    add foreign key (member_id, member_role) references members (id, role) on delete cascade;
