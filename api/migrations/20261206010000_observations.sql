alter table documents drop constraint documents_state_check;
alter table documents add constraint documents_state_check
    check (state in ('uploaded', 'processing', 'ready_for_review', 'added', 'failed'));

alter table measurement_candidates add constraint measurement_candidates_review_status_check
    check (review_status in ('pending', 'accepted', 'edited', 'excluded'));

create table observations (
    id uuid primary key default gen_random_uuid(),
    member_id uuid not null references members (id) on delete cascade,
    candidate_id uuid not null unique references measurement_candidates (id) on delete cascade,
    metric_id text not null,
    value numeric,
    comparator text check (comparator in ('<', '<=', '>', '>=')),
    unit text,
    measurement_date date,
    interval_start date,
    interval_end date,
    aggregation text not null,
    document_label text not null,
    document_id uuid not null references documents (id) on delete cascade,
    page integer not null,
    source_text text not null,
    extraction_method text not null,
    model_id text,
    edited boolean not null default false,
    confirmed_by uuid not null references members (id),
    confirmed_at timestamptz not null default now()
);
create index observations_member_date on observations (member_id, measurement_date desc);
