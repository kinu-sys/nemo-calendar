alter table public.events
  add column end_date date,
  add constraint events_end_date_on_or_after_start
    check (case when end_date is not null then end_date >= date::date else true end);
