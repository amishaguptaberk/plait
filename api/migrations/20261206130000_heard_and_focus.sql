-- B2 (#7): "Here's what we heard" candidates from free text, strand priorities and focus.

-- Candidates can be removed by the member; a removed candidate is kept, never shown or read.
alter table preferences drop constraint preferences_status_check;
alter table preferences add constraint preferences_status_check
    check (status in ('candidate', 'confirmed', 'removed'));

-- The extraction call that produced a heard candidate, and which free-text field it quotes.
alter table ai_suggestions drop constraint ai_suggestions_kind_check;
alter table ai_suggestions add constraint ai_suggestions_kind_check
    check (kind in ('weaver_brief', 'heard_extraction'));
alter table ai_suggestions add column request jsonb;  -- what was sent to the model

alter table preferences add column suggestion_id uuid references ai_suggestions (id) on delete set null;
alter table preferences add column source_field text
    check (source_field in ('tell_me_more', 'pain_description', 'other_goal', 'in_your_own_words'));
alter table preferences add column updated_at timestamptz not null default now();

-- Her confirmed strand ordering (all four) and focus. Written only when she confirms.
create table strand_choices (
    member_id uuid primary key references members (id) on delete cascade,
    priorities text[] check (priorities is null or (cardinality(priorities) = 4
        and priorities @> array['move', 'mend', 'mind', 'maint'])),
    focus text[] check (focus is null or (cardinality(focus) between 1 and 4
        and focus <@ array['move', 'mend', 'mind', 'maint'])),
    updated_at timestamptz not null default now()
);
