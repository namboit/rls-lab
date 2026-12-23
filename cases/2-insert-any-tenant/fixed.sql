alter table projects enable row level security;
create policy read on projects for select to authenticated
  using (private.is_member(org_id));
create policy add on projects for insert to authenticated
  with check (private.is_member(org_id));
