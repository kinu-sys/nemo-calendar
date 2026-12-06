alter table public.daily_journal
  add column shared_calendar_id uuid references public.calendars(id) on delete set null;

create index daily_journal_shared_calendar_date_idx
  on public.daily_journal (shared_calendar_id, entry_date)
  where shared_calendar_id is not null;

create policy "Members can read shared journal entries"
  on public.daily_journal for select to authenticated
  using (
    shared_calendar_id is not null
    and public.is_calendar_member(shared_calendar_id)
    and exists (
      select 1
      from public.calendar_members as author
      where author.calendar_id = daily_journal.shared_calendar_id
        and author.user_id = daily_journal.user_id
    )
  );

alter policy "Create own journal entries" on public.daily_journal
  with check (
    (select auth.uid()) = user_id
    and (shared_calendar_id is null or public.is_calendar_member(shared_calendar_id))
  );

alter policy "Update own journal entries" on public.daily_journal
  with check (
    (select auth.uid()) = user_id
    and (shared_calendar_id is null or public.is_calendar_member(shared_calendar_id))
  );
