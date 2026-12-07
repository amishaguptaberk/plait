create table documents (
    id uuid primary key default gen_random_uuid(),
    owner_id uuid not null references members (id) on delete cascade,
    original_filename text not null,
    media_type text not null check (media_type in ('application/pdf', 'image/png', 'image/jpeg')),
    size_bytes bigint not null check (size_bytes > 0),
    sha256 text not null,
    page_count integer,
    uploaded_at timestamptz not null default now(),
    state text not null default 'uploaded'
        check (state in ('uploaded', 'processing', 'ready_for_review', 'failed')),
    failure_reason text
        check (failure_reason in ('unsupported_format', 'unreadable_document', 'extractor_error')),
    attempts integer not null default 0,
    notes jsonb not null default '[]',
    storage_key text not null,
    unique (owner_id, sha256)
);

create table extraction_jobs (
    id uuid primary key default gen_random_uuid(),
    document_id uuid not null unique references documents (id) on delete cascade,
    status text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed')),
    attempts integer not null default 0,
    next_attempt_at timestamptz not null default now(),
    locked_at timestamptz,
    last_error text
);
create index extraction_jobs_due on extraction_jobs (status, next_attempt_at);

create table measurement_candidates (
    id uuid primary key default gen_random_uuid(),
    document_id uuid not null references documents (id) on delete cascade,
    page integer not null check (page >= 1),
    line_position integer not null check (line_position >= 0),
    metric_id text not null,
    document_label text not null,
    value numeric,
    comparator text check (comparator in ('<', '<=', '>', '>=')),
    unit text,
    measurement_date date,
    raw_date_text text,
    aggregation text not null default 'single_value',
    source_text text not null,
    extraction_method text not null,
    model_id text,
    review_status text not null default 'pending',
    flags text[] not null default '{}',
    unique (document_id, page, line_position)
);
