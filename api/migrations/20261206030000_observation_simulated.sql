alter table observations add column simulated boolean not null default false;

-- Observations confirmed before this column existed take the label of their source candidate.
update observations o set simulated = c.simulated
    from measurement_candidates c where c.id = o.candidate_id;
