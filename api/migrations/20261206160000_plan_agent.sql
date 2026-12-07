-- B5 (#13): proposals may come from the constrained agent; every agent run is recorded.
alter table plan_items drop constraint plan_items_method_check;
alter table plan_items add constraint plan_items_method_check check (method in ('deterministic_ranker', 'agent'));
alter table plan_items add column suggestion_id uuid references ai_suggestions (id) on delete set null;

alter table ai_suggestions drop constraint ai_suggestions_kind_check;
alter table ai_suggestions add constraint ai_suggestions_kind_check
    check (kind in ('weaver_brief', 'heard_extraction', 'plan_agent'));
