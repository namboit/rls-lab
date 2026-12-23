-- The policy is correct, but nobody switched RLS on, so Postgres ignores it.
create policy read on projects for select to authenticated
  using (private.is_member(org_id));
