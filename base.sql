create table orgs (id int primary key, name text not null);
create table org_members (
  org_id int not null references orgs,
  user_id uuid not null,
  primary key (org_id, user_id)
);
create table projects (
  id int generated always as identity primary key,
  org_id int not null references orgs,
  title text not null
);
alter table orgs enable row level security;
alter table org_members enable row level security;

-- The API roles need these grants to use a table at all. After that, RLS is the only guard.
grant select, insert, update, delete on orgs, org_members, projects to anon, authenticated;

-- Security definer so policies can read org_members without opening it to the API.
create schema private;
grant usage on schema private to authenticated;
create function private.is_member(org int) returns boolean
  language sql stable security definer set search_path = '' as
  $$ select exists (
       select 1 from public.org_members m
       where m.org_id = org and m.user_id = (select auth.uid())
     ) $$;

insert into orgs values (1, 'Alice Ltd'), (2, 'Bob Ltd');
insert into org_members values
  (1, '00000000-0000-0000-0000-00000000000a'),
  (2, '00000000-0000-0000-0000-00000000000b');
insert into projects (org_id, title) values (1, 'alice project'), (2, 'bob secret');
