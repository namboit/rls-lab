alter table projects enable row level security;
-- Users can edit their own user_metadata, so they can pick any org.
create policy read on projects for select to authenticated
  using (org_id = (auth.jwt() -> 'user_metadata' ->> 'org_id')::int);
