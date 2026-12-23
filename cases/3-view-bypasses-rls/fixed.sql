alter table projects enable row level security;
create policy read on projects for select to authenticated
  using (private.is_member(org_id));
create view project_list with (security_invoker = true) as
  select org_id, title from projects;
grant select on project_list to authenticated;
