alter table projects enable row level security;
create policy read on projects for select to authenticated
  using (private.is_member(org_id));
-- Checks that the user is signed in, not that they belong to the org.
create policy add on projects for insert to authenticated
  with check (auth.uid() is not null);
