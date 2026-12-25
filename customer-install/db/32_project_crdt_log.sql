-- 25 Dec 2026: the live shared copy is saved as a LOG OF CHANGES, not as the whole copy each time.
--
-- WHY. project_crdt holds one row per project and every save sent the whole copy again: 16 MB of text for the Aeolus.
-- Reading that much JSON takes this database about 2.6 seconds before anything is written, the API stops a statement at 8,
-- and on 24 Dec 2026 dozens of saves were cancelled and the server restarted under them. A change is now one small row;
-- now and then one browser writes the whole copy, compressed and in parts, and removes the rows it covers (crdt_store.js).
--
-- NOTHING IS OVERWRITTEN. Rows are only ever added, and removed only by a reader that has already folded them into a full
-- copy that the server confirmed. Two people saving at once both keep their work. project_crdt stays: older builds write it,
-- and readers fold it in when it is newer than what the last full copy covers (folded_at).
create table if not exists public.project_crdt_log (
  id          bigint generated always as identity primary key,
  project_id  uuid not null references public.projects(id) on delete cascade,
  batch       uuid not null,
  part        integer not null check (part >= 0),
  parts       integer not null check (parts between 1 and 400 and part < parts),
  kind        text not null check (kind in ('full','delta')),
  data        text not null check (length(data) <= 700000),
  folded_at   timestamptz,
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now(),
  unique (batch, part)
);
create index if not exists project_crdt_log_project on public.project_crdt_log (project_id, id);
alter table public.project_crdt_log enable row level security;

drop policy if exists project_crdt_log_member_read on public.project_crdt_log;
create policy project_crdt_log_member_read on public.project_crdt_log for select to authenticated
  using (exists (select 1 from public.projects p where p.id = project_crdt_log.project_id
                 and private.is_workspace_member(p.workspace_id) and p.deleted_at is null));
drop policy if exists project_crdt_log_editor_add on public.project_crdt_log;
create policy project_crdt_log_editor_add on public.project_crdt_log for insert to authenticated
  with check (created_by = auth.uid() and exists (select 1 from public.projects p where p.id = project_crdt_log.project_id
                 and private.can_edit_workspace(p.workspace_id) and p.deleted_at is null));
drop policy if exists project_crdt_log_editor_fold on public.project_crdt_log;
create policy project_crdt_log_editor_fold on public.project_crdt_log for delete to authenticated
  using (exists (select 1 from public.projects p where p.id = project_crdt_log.project_id
                 and private.can_edit_workspace(p.workspace_id)));

-- added and removed, never changed
revoke all on public.project_crdt_log from anon, authenticated;
grant select, insert, delete on public.project_crdt_log to authenticated;
grant all on public.project_crdt_log to service_role;

-- The certificate of an erasure counts every table it empties. The log goes with its project (on delete cascade), so its rows
-- are counted with the live shared copy they belong to. Both functions are changed in place; one that is not as expected stops
-- the migration.
do $$
declare d text; e text;
begin
  d := pg_get_functiondef('public.erase_project(uuid,boolean)'::regprocedure);
  if position('project_crdt_log' in d) = 0 then
    e := regexp_replace(d, 'select count\(\*\) into v_crdt from public\.project_crdt\s+where project_id = p_project_id;',
      'select (select count(*) from public.project_crdt where project_id = p_project_id) + (select count(*) from public.project_crdt_log where project_id = p_project_id) into v_crdt;');
    if e = d then raise exception 'erase_project: the count of project_crdt was not found'; end if;
    execute e;
  end if;
  d := pg_get_functiondef('private.erase_my_account(boolean)'::regprocedure);
  if position('project_crdt_log' in d) = 0 then
    e := regexp_replace(d, 'select count\(\*\) into v_crdt from public\.project_crdt\s+where project_id = any\(v_projects\);',
      'select (select count(*) from public.project_crdt where project_id = any(v_projects)) + (select count(*) from public.project_crdt_log where project_id = any(v_projects)) into v_crdt;');
    if e = d then raise exception 'erase_my_account: the count of project_crdt was not found'; end if;
    execute e;
  end if;
end $$;
