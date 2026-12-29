-- Draft for the next step (not yet run). Same rules as js/store.js.
create table profiles(id uuid primary key references auth.users on delete cascade, name text not null default '', role text not null default 'learner' check (role in ('learner','teacher','admin')));
create table groups(id bigint generated always as identity primary key, name text not null);
create table members(group_id bigint references groups on delete cascade, user_id uuid references profiles on delete cascade default auth.uid(), primary key(group_id,user_id));
create table messages(id bigint generated always as identity primary key, group_id bigint not null references groups on delete cascade, user_id uuid not null references profiles default auth.uid(), body text not null, created_at timestamptz default now());
create table tasks(id bigint generated always as identity primary key, group_id bigint not null references groups on delete cascade, title text not null);
create table answers(id bigint generated always as identity primary key, task_id bigint not null references tasks on delete cascade, user_id uuid not null references profiles default auth.uid(), body text not null, feedback text, unique(task_id,user_id));
create table posts(id bigint generated always as identity primary key, type text not null check (type in ('material','video')), title text not null, url text not null check (url like 'https://%'), user_id uuid not null references profiles default auth.uid(), status text not null default 'pending' check (status in ('pending','approved','rejected')));
create table updates(id bigint generated always as identity primary key, body text not null, created_at timestamptz default now());
create table events(id bigint generated always as identity primary key, title text not null, starts text not null);
create table rsvps(event_id bigint references events on delete cascade, user_id uuid references profiles default auth.uid(), primary key(event_id,user_id));

create function my_role() returns text language sql stable security definer set search_path=public as $$ select role from profiles where id=auth.uid() $$;
create function is_staff() returns boolean language sql stable as $$ select coalesce(my_role() in ('teacher','admin'),false) $$;
create function new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into profiles(id,name) values(new.id, coalesce(new.raw_user_meta_data->>'name','')); return new; end $$;
create trigger on_signup after insert on auth.users for each row execute function new_user();

do $$ declare t text; begin foreach t in array array['profiles','groups','members','messages','tasks','answers','posts','updates','events','rsvps']
loop execute format('alter table %I enable row level security',t); end loop; end $$;

create policy p_read on profiles for select using (id=auth.uid() or is_staff());
create policy p_role on profiles for update using (my_role()='admin' and id<>auth.uid()) with check (role in ('learner','teacher'));
create policy g_read on groups for select using (true);
create policy g_admin on groups for all using (my_role()='admin');
create policy m_read on members for select using (user_id=auth.uid() or is_staff());
create policy m_join on members for insert with check (user_id=auth.uid());
create policy c_read on messages for select using (is_staff() or exists(select 1 from members m where m.group_id=messages.group_id and m.user_id=auth.uid()));
create policy c_send on messages for insert with check (user_id=auth.uid() and (is_staff() or exists(select 1 from members m where m.group_id=messages.group_id and m.user_id=auth.uid())));
create policy t_read on tasks for select using (auth.uid() is not null);
create policy t_staff on tasks for all using (is_staff());
create policy a_read on answers for select using (user_id=auth.uid() or is_staff());
create policy a_send on answers for insert with check (user_id=auth.uid() and feedback is null and exists(select 1 from tasks t join members m on m.group_id=t.group_id where t.id=task_id and m.user_id=auth.uid()));
create policy a_mark on answers for update using (is_staff());
create policy s_read on posts for select using (status='approved' or user_id=auth.uid() or my_role()='admin');
create policy s_send on posts for insert with check (user_id=auth.uid() and (status='pending' or my_role()='admin'));
create policy s_review on posts for update using (my_role()='admin');
create policy u_read on updates for select using (true);
create policy u_admin on updates for all using (my_role()='admin');
create policy e_read on events for select using (true);
create policy e_admin on events for all using (my_role()='admin');
create policy r_read on rsvps for select using (user_id=auth.uid() or is_staff());
create policy r_add on rsvps for insert with check (user_id=auth.uid());

-- Make yourself admin (after signing up), in the SQL editor:
-- update profiles set role='admin' where id=(select id from auth.users where email='YOUR_EMAIL');
