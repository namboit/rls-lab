alter table projects enable row level security;
create policy read on projects for select to authenticated
  using (private.is_member(org_id));
-- A view runs with its owner's rights by default, and the owner skips RLS.
create view project_list as select org_id, title from projects;
grant select on project_list to authenticated;
