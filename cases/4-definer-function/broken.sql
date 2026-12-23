alter table projects enable row level security;
create policy read on projects for select to authenticated
  using (private.is_member(org_id));
-- Security definer skips RLS, and the function trusts whatever org it is given.
create function org_projects(org int) returns setof projects
  language sql stable security definer set search_path = '' as
  $$ select * from public.projects where org_id = org $$;
