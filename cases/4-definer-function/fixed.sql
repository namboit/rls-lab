alter table projects enable row level security;
create policy read on projects for select to authenticated
  using (private.is_member(org_id));
create function org_projects(org int) returns setof projects
  language sql stable security invoker set search_path = '' as
  $$ select * from public.projects where org_id = org $$;
