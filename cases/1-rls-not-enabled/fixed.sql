alter table projects enable row level security;
create policy read on projects for select to authenticated
  using (private.is_member(org_id));
