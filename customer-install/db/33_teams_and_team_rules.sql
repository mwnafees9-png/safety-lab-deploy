-- 25 Dec 2026: teams inside a workspace, and the rules a team teaches the AI.
--
-- WHY. Waqas: the AI skills "need to evolve from user either in comments or Chats"; "named engineers can accept team
-- rules, and their rules only apply to their workspace and teams"; "build your team and then add people".
--
-- WHAT. A workspace can hold teams (named groups of its members). Anyone who may contribute can propose a rule for the
-- AI's drafts ("Always state the flight phase first"). Only an engineer NAMED for it can accept, reword, switch off or
-- decline one: named for the whole workspace, or for one team. An owner or admin names them; being an owner does not by
-- itself let you accept. A rule applies to the workspace it was accepted in, or to the drafts of one team's members.
--
-- HOW IT IS KEPT. The five tables are read-only to everyone through the API: every write goes through the functions
-- below, which check who is asking. History is only ever added to. A rule never carries project text (no quotes, no
-- project id), so erasing a project leaves nothing of it here; export-controlled projects never write here at all
-- (team_rules.js keeps their rules inside the project).

create table if not exists public.workspace_teams (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name         text not null check (length(btrim(name)) between 1 and 80),
  created_by   uuid,
  created_at   timestamptz not null default now(),
  removed_at   timestamptz,
  unique (id, workspace_id)
);
create unique index if not exists workspace_teams_name on public.workspace_teams (workspace_id, lower(btrim(name))) where removed_at is null;

-- leaving the workspace leaves its teams and any naming with it
create table if not exists public.workspace_team_members (
  team_id      uuid not null,
  workspace_id uuid not null,
  user_id      uuid not null,
  added_at     timestamptz not null default now(),
  primary key (team_id, user_id),
  foreign key (team_id, workspace_id) references public.workspace_teams (id, workspace_id) on delete cascade,
  foreign key (workspace_id, user_id) references public.workspace_members (workspace_id, user_id) on delete cascade
);
create index if not exists workspace_team_members_user on public.workspace_team_members (workspace_id, user_id);

-- team_id null: named for the whole workspace
create table if not exists public.team_rule_engineers (
  id           bigint generated always as identity primary key,
  workspace_id uuid not null,
  team_id      uuid,
  user_id      uuid not null,
  named_by     uuid,
  named_at     timestamptz not null default now(),
  foreign key (team_id, workspace_id) references public.workspace_teams (id, workspace_id) on delete cascade,
  foreign key (workspace_id, user_id) references public.workspace_members (workspace_id, user_id) on delete cascade
);
create unique index if not exists team_rule_engineers_one on public.team_rule_engineers
  (workspace_id, coalesce(team_id, '00000000-0000-0000-0000-000000000000'::uuid), user_id);

create table if not exists public.team_rules (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  team_id      uuid,
  num          integer not null,
  applies      text not null default 'every' check (applies ~ '^[a-z]{2,20}$'),
  body         text not null check (length(btrim(body)) between 8 and 400),
  state        text not null default 'proposed' check (state in ('proposed','on','off','declined','withdrawn')),
  rev          integer not null default 1,
  origin       text not null default 'typed' check (origin in ('typed','correction','comment','chat')),
  proposed_by  uuid,
  proposed_at  timestamptz not null default now(),
  decided_by   uuid,
  decided_at   timestamptz,
  unique (workspace_id, num),
  foreign key (team_id, workspace_id) references public.workspace_teams (id, workspace_id) on delete cascade
);
create index if not exists team_rules_ws on public.team_rules (workspace_id, state);

create table if not exists public.team_rule_history (
  id           bigint generated always as identity primary key,
  rule_id      uuid not null references public.team_rules(id) on delete cascade,
  workspace_id uuid not null,
  rev          integer not null,
  action       text not null,
  body         text not null,
  applies      text not null,
  note         text,
  by_user      uuid,
  at           timestamptz not null default now()
);
create index if not exists team_rule_history_rule on public.team_rule_history (rule_id, id);

-- an invitation can carry the team the person joins
alter table public.invitations add column if not exists team_id uuid references public.workspace_teams(id) on delete set null;

-- ---- reading: members of the workspace, nobody else; writing: only through the functions -----------------------------
do $$
declare t text;
begin
  foreach t in array array['workspace_teams','workspace_team_members','team_rule_engineers','team_rules','team_rule_history'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_member_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (private.is_workspace_member(workspace_id))', t || '_member_read', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- ---- who may accept --------------------------------------------------------------------------------------------------
-- named for this team, or for the whole workspace; and still a member (with a second factor where the account has one)
create or replace function private.is_rule_engineer(p_workspace uuid, p_team uuid)
returns boolean language sql stable security definer set search_path to '' as $function$
  select coalesce(private.is_workspace_member(p_workspace), false) and exists (
    select 1 from public.team_rule_engineers e
    where e.workspace_id = p_workspace and e.user_id = auth.uid()
      and (e.team_id is null or e.team_id = p_team));
$function$;

create or replace function private.team_rule_log(p_rule public.team_rules, p_action text, p_note text)
returns void language plpgsql security definer set search_path to '' as $function$
begin
  insert into public.team_rule_history (rule_id, workspace_id, rev, action, body, applies, note, by_user)
  values (p_rule.id, p_rule.workspace_id, p_rule.rev, p_action, p_rule.body, p_rule.applies, nullif(left(btrim(coalesce(p_note,'')),400),''), auth.uid());
  perform private.ws_audit_write(p_rule.workspace_id, 'team_rule.' || p_action, p_rule.id,
    jsonb_build_object('rule', p_rule.num, 'rev', p_rule.rev, 'team', p_rule.team_id), auth.uid());
end $function$;

create or replace function private.team_rule_text(p text)
returns text language sql immutable set search_path to '' as $function$
  select lower(regexp_replace(btrim(coalesce(p,''), E' \t\r\n.'), '\s+', ' ', 'g'));
$function$;

-- ---- teams -----------------------------------------------------------------------------------------------------------
-- p_team null makes a team; p_members null leaves its people as they are
create or replace function public.save_workspace_team(p_workspace uuid, p_team uuid, p_name text, p_members uuid[] default null)
returns uuid language plpgsql security definer set search_path to '' as $function$
declare v_id uuid := p_team; v_name text := btrim(coalesce(p_name,''));
begin
  if not coalesce(private.can_admin_workspace(p_workspace), false) then raise exception 'Only a workspace owner or admin can build a team.'; end if;
  if length(v_name) not between 1 and 80 then raise exception 'Give the team a name of up to 80 characters.'; end if;
  if exists (select 1 from public.workspace_teams t where t.workspace_id = p_workspace and t.removed_at is null
             and lower(btrim(t.name)) = lower(v_name) and t.id is distinct from p_team) then
    raise exception 'This workspace already has a team called %.', v_name; end if;
  if v_id is null then
    insert into public.workspace_teams (workspace_id, name, created_by) values (p_workspace, v_name, auth.uid()) returning id into v_id;
    perform private.ws_audit_write(p_workspace, 'team.created', v_id, jsonb_build_object('name', v_name), auth.uid());
  else
    update public.workspace_teams set name = v_name where id = v_id and workspace_id = p_workspace and removed_at is null;
    if not found then raise exception 'That team is not in this workspace.'; end if;
  end if;
  if p_members is not null then
    if exists (select 1 from unnest(p_members) u where not exists (select 1 from public.workspace_members m where m.workspace_id = p_workspace and m.user_id = u)) then
      raise exception 'Someone on that list is not a member of this workspace.'; end if;
    delete from public.team_rule_engineers where team_id = v_id and not (user_id = any(p_members));
    delete from public.workspace_team_members where team_id = v_id and not (user_id = any(p_members));
    insert into public.workspace_team_members (team_id, workspace_id, user_id)
      select distinct v_id, p_workspace, u from unnest(p_members) u on conflict do nothing;
    perform private.ws_audit_write(p_workspace, 'team.people_set', v_id, jsonb_build_object('name', v_name, 'people', to_jsonb(p_members)), auth.uid());
  end if;
  return v_id;
end $function$;

-- a team whose rules are in use cannot be removed from under them
create or replace function public.remove_workspace_team(p_team uuid)
returns void language plpgsql security definer set search_path to '' as $function$
declare v public.workspace_teams; r public.team_rules;
begin
  select * into v from public.workspace_teams where id = p_team and removed_at is null for update;
  if v.id is null or not coalesce(private.can_admin_workspace(v.workspace_id), false) then raise exception 'Only a workspace owner or admin can remove a team.'; end if;
  if exists (select 1 from public.team_rules where team_id = p_team and state = 'on') then
    raise exception 'This team has rules in use. Switch them off first.'; end if;
  for r in update public.team_rules set state = 'declined', rev = rev + 1, decided_by = auth.uid(), decided_at = now()
           where team_id = p_team and state = 'proposed' returning * loop
    perform private.team_rule_log(r, 'declined', 'The team was removed.');
  end loop;
  update public.workspace_teams set removed_at = now() where id = p_team;
  delete from public.team_rule_engineers where team_id = p_team;
  delete from public.workspace_team_members where team_id = p_team;
  perform private.ws_audit_write(v.workspace_id, 'team.removed', p_team, jsonb_build_object('name', v.name), auth.uid());
end $function$;

-- an invited person joins the team named on the invitation when they accept it
create or replace function private.tg_invitation_team()
returns trigger language plpgsql security definer set search_path to '' as $function$
begin
  if new.team_id is not null and not exists (select 1 from public.workspace_teams t where t.id = new.team_id and t.workspace_id = new.workspace_id and t.removed_at is null) then
    if tg_op = 'INSERT' then raise exception 'That team is not in this workspace.'; end if;
    return new;   -- removed meanwhile: they still join the workspace
  end if;
  if tg_op = 'UPDATE' and new.team_id is not null and old.accepted_at is null and new.accepted_at is not null then
    insert into public.workspace_team_members (team_id, workspace_id, user_id)
      select new.team_id, new.workspace_id, m.user_id from public.workspace_members m
      where m.workspace_id = new.workspace_id and m.user_id = auth.uid() on conflict do nothing;
  end if;
  return new;
end $function$;
create or replace trigger invitation_team before insert or update of accepted_at on public.invitations
  for each row execute function private.tg_invitation_team();

-- ---- naming the engineers --------------------------------------------------------------------------------------------
create or replace function public.name_rule_engineer(p_workspace uuid, p_team uuid, p_user uuid, p_named boolean)
returns void language plpgsql security definer set search_path to '' as $function$
begin
  if not coalesce(private.can_admin_workspace(p_workspace), false) then raise exception 'Only a workspace owner or admin can name the engineers who accept rules.'; end if;
  if p_team is not null and not exists (select 1 from public.workspace_teams t where t.id = p_team and t.workspace_id = p_workspace and t.removed_at is null) then
    raise exception 'That team is not in this workspace.'; end if;
  if p_named then
    if p_team is null and not exists (select 1 from public.workspace_members where workspace_id = p_workspace and user_id = p_user) then
      raise exception 'That person is not a member of this workspace.'; end if;
    if p_team is not null and not exists (select 1 from public.workspace_team_members where team_id = p_team and user_id = p_user) then
      raise exception 'That person is not in this team. Add them to it first.'; end if;
    insert into public.team_rule_engineers (workspace_id, team_id, user_id, named_by) values (p_workspace, p_team, p_user, auth.uid()) on conflict do nothing;
  else
    delete from public.team_rule_engineers where workspace_id = p_workspace and team_id is not distinct from p_team and user_id = p_user;
  end if;
  perform private.ws_audit_write(p_workspace, case when p_named then 'rule_engineer.named' else 'rule_engineer.removed' end, p_user, jsonb_build_object('team', p_team), auth.uid());
end $function$;

-- ---- rules -----------------------------------------------------------------------------------------------------------
create or replace function public.propose_team_rule(p_workspace uuid, p_team uuid, p_body text, p_applies text default 'every', p_origin text default 'typed')
returns public.team_rules language plpgsql security definer set search_path to '' as $function$
declare v public.team_rules;
begin
  if not coalesce(private.can_review_workspace(p_workspace), false) then raise exception 'Your role in this workspace is view only, so you cannot propose a rule.'; end if;
  if p_team is not null and not exists (select 1 from public.workspace_teams t where t.id = p_team and t.workspace_id = p_workspace and t.removed_at is null) then
    raise exception 'That team is not in this workspace.'; end if;
  perform 1 from public.workspaces where id = p_workspace for update;   -- one number each, and no two the same at once
  if exists (select 1 from public.team_rules r where r.workspace_id = p_workspace and r.state in ('proposed','on')
             and (r.team_id is null or r.team_id is not distinct from p_team) and (r.applies = 'every' or r.applies = p_applies)
             and private.team_rule_text(r.body) = private.team_rule_text(p_body)) then
    raise exception 'That rule is already there.'; end if;
  if (select count(*) from public.team_rules r where r.workspace_id = p_workspace and r.state = 'proposed') >= 200 then
    raise exception 'There are 200 rules waiting for an answer. Have some accepted or declined first.'; end if;
  insert into public.team_rules (workspace_id, team_id, num, applies, body, origin, proposed_by)
  values (p_workspace, p_team, (select coalesce(max(num),0) + 1 from public.team_rules where workspace_id = p_workspace),
          coalesce(p_applies,'every'), btrim(p_body), coalesce(p_origin,'typed'), auth.uid())
  returning * into v;
  perform private.team_rule_log(v, 'proposed', null);
  return v;
end $function$;

-- p_action: accept, decline, off, on, reword (named engineers); withdraw (the person who proposed it)
-- p_rev is the revision the person was looking at: a rule someone else changed meanwhile is not changed over it.
create or replace function public.decide_team_rule(p_rule uuid, p_rev integer, p_action text, p_body text default null, p_applies text default null, p_note text default null)
returns public.team_rules language plpgsql security definer set search_path to '' as $function$
declare v public.team_rules; v_to text; v_word text;
begin
  select * into v from public.team_rules where id = p_rule;
  if v.id is null or not coalesce(private.is_workspace_member(v.workspace_id), false) then raise exception 'That rule is not in your workspace.'; end if;
  perform 1 from public.workspaces where id = v.workspace_id for update;
  select * into v from public.team_rules where id = p_rule for update;
  if p_action = 'withdraw' then
    if v.proposed_by is distinct from auth.uid() or v.state <> 'proposed' then raise exception 'Only the person who proposed a rule can withdraw it, before it is answered.'; end if;
  elsif not private.is_rule_engineer(v.workspace_id, v.team_id) then
    raise exception 'Only an engineer named for this can do that.';
  end if;
  if v.rev <> p_rev then raise exception 'Someone changed this rule while you had it open. Look at it again.'; end if;
  if v.team_id is not null and exists (select 1 from public.workspace_teams t where t.id = v.team_id and t.removed_at is not null) then
    raise exception 'The team this rule belongs to was removed.'; end if;
  v_to := case when p_action = 'accept' and v.state = 'proposed' then 'on'
               when p_action = 'decline' and v.state = 'proposed' then 'declined'
               when p_action = 'withdraw' then 'withdrawn'
               when p_action = 'off' and v.state = 'on' then 'off'
               when p_action = 'on' and v.state = 'off' then 'on'
               when p_action = 'reword' and v.state in ('on','off') then v.state end;
  if v_to is null then raise exception 'A rule that is % cannot be answered with %.', v.state, p_action; end if;
  if p_action in ('accept','reword') then v.body := coalesce(nullif(btrim(p_body),''), v.body); v.applies := coalesce(p_applies, v.applies); end if;
  if v_to = 'on' then
    if exists (select 1 from public.team_rules r where r.workspace_id = v.workspace_id and r.id <> v.id and r.state = 'on'
               and (r.team_id is null or r.team_id is not distinct from v.team_id) and (r.applies = 'every' or r.applies = v.applies)
               and private.team_rule_text(r.body) = private.team_rule_text(v.body)) then
      raise exception 'A rule with these words is already in use.'; end if;
    if v.state <> 'on' and (select count(*) from public.team_rules r where r.workspace_id = v.workspace_id and r.team_id is not distinct from v.team_id and r.state = 'on') >= 50 then
      raise exception 'There are 50 rules in use here, the most a draft can follow well. Switch one off, or join two into one.'; end if;
  end if;
  update public.team_rules set state = v_to, body = v.body, applies = v.applies, rev = rev + 1,
         decided_by = case when p_action = 'withdraw' then decided_by else auth.uid() end,
         decided_at = case when p_action = 'withdraw' then decided_at else now() end
   where id = v.id returning * into v;
  v_word := case p_action when 'accept' then 'accepted' when 'decline' then 'declined' when 'withdraw' then 'withdrawn'
                          when 'off' then 'switched_off' when 'on' then 'switched_on' else 'reworded' end;
  perform private.team_rule_log(v, v_word, p_note);
  return v;
end $function$;

revoke execute on function private.is_rule_engineer(uuid, uuid) from public, anon, authenticated;
revoke execute on function private.team_rule_log(public.team_rules, text, text) from public, anon, authenticated;
revoke execute on function private.team_rule_text(text) from public, anon, authenticated;
revoke execute on function private.tg_invitation_team() from public, anon, authenticated;
do $$
declare f text;
begin
  foreach f in array array['save_workspace_team(uuid,uuid,text,uuid[])','remove_workspace_team(uuid)','name_rule_engineer(uuid,uuid,uuid,boolean)',
                           'propose_team_rule(uuid,uuid,text,text,text)','decide_team_rule(uuid,integer,text,text,text,text)'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated, service_role';
  end loop;
end $$;

-- The certificate of an account erasure counts what goes with the workspaces the person owned. Changed in place; a
-- function that is not as expected stops the migration.
do $$
declare d text; e text;
begin
  d := pg_get_functiondef('private.erase_my_account(boolean)'::regprocedure);
  if position('team_rules' in d) = 0 then
    e := regexp_replace(d, '''user_secrets''\s*,\s*v_sec\s*\)',
      '''user_secrets'',v_sec,''workspace_teams'',(select count(*) from public.workspace_teams where workspace_id = any(v_owned)),' ||
      '''team_rules'',(select count(*) from public.team_rules where workspace_id = any(v_owned)))');
    if e = d then raise exception 'erase_my_account: the manifest was not found'; end if;
    execute e;
  end if;
end $$;
