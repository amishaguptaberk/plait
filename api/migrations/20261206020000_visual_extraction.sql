alter table documents
    drop constraint documents_failure_reason_check,
    add constraint documents_failure_reason_check check (
        failure_reason in (
            'unsupported_format', 'unreadable_document', 'extractor_error',
            'simulated_extractor_unknown_document'
        )
    ),
    add column simulated boolean not null default false;

alter table measurement_candidates add column simulated boolean not null default false;
