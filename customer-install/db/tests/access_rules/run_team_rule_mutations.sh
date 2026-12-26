#!/usr/bin/env bash
# 25 Dec 2026: each line breaks one guard of 33_teams_and_team_rules.sql in a copy of the kit; checks_team_rules.txt
# must then fail. Same Postgres as run_proof.sh.
set -u
W="$(cd "$(dirname "$0")" && pwd)"; KIT0=${KIT:-$W/../..}; F=33_teams_and_team_rules.sql
MUT=(
"  elsif not private.is_rule_engineer(v.workspace_id, v.team_id) then~  elsif false then~anyone accepts"
"      and (e.team_id is null or e.team_id = p_team));~      );~named for one team accepts everywhere"
"      and (e.team_id is null or e.team_id = p_team));~      and e.team_id = p_team);~named for the workspace accepts nothing"
"if v.proposed_by is distinct from auth.uid() or v.state <> 'proposed' then~if false then~anyone withdraws"
"where id = v_id and workspace_id = p_workspace and removed_at is null;~where id = v_id;~another workspace's team renamed"
"  if v.rev <> p_rev then~  if false then~an old revision overwrites a newer one"
"  if not coalesce(private.can_review_workspace(p_workspace), false) then raise exception 'Your role~  if false then raise exception 'Your role~a viewer proposes"
"  if not coalesce(private.can_admin_workspace(p_workspace), false) then raise exception 'Only a workspace owner or admin can name~  if false then raise exception 'Only a workspace owner or admin can name~people name themselves"
"  if not coalesce(private.can_admin_workspace(p_workspace), false) then raise exception 'Only a workspace owner or admin can build~  if false then raise exception 'Only a workspace owner or admin can build~anyone builds teams"
"    raise exception 'That person is not in this team. Add them to it first.'; end if;~    null; end if;~outsiders named for a team"
"    raise exception 'That rule is already there.'; end if;~    null; end if;~duplicates"
"    raise exception 'This team has rules in use. Switch them off first.'; end if;~    null; end if;~a team removed under its rules"
"    execute format('revoke all on public.%I from anon, authenticated', t);~    execute format('grant all on public.%I to authenticated', t);~the tables can be written directly"
"for select to authenticated using (private.is_workspace_member(workspace_id))'~for select to authenticated using (true)'~outsiders read the rules"
"  perform private.team_rule_log(v, v_word, p_note);~  null;~no history"
"r.state = 'on') >= 50 then~r.state = 'on') >= 5000 then~no limit"
"    delete from public.team_rule_engineers where team_id = v_id and not (user_id = any(p_members));~    null;~naming outlives leaving the team"
"    if tg_op = 'INSERT' then raise exception 'That team is not in this workspace.'; end if;~    ~an invitation names another workspace's team"
"  if tg_op = 'UPDATE' and new.team_id is not null~  if false and new.team_id is not null~the invited person is in no team"
)
red=0; n=0
for m in "${MUT[@]}"; do
  IFS='~' read -r from to what <<< "$m"; n=$((n+1)); K=$(mktemp -d); cp "$KIT0"/*.sql "$K"/
  python3 - "$K/$F" "$from" "$to" <<'PY' || { echo "  ?     $what (pattern not found once)"; continue; }
import sys; p,a,b=sys.argv[1:4]; s=open(p).read()
if s.count(a)!=1: sys.exit(1)
open(p,'w').write(s.replace(a,b))
PY
  O=$(KIT="$K" DB=proofm bash "$W/run_proof.sh" checks_team_rules.txt 2>&1); rc=$?; if echo "$O" | grep -q 'APPLY FAILED\|FIXTURE FAILED' || ! echo "$O" | grep -q '^== '; then echo "  ?     $what (the kit did not build: $(echo "$O" | grep -m1 'error\|FAILED' | cut -c1-120))"; elif [ $rc -eq 0 ]; then echo "  GREEN $what"; else red=$((red+1)); echo "  RED   $what :: $(echo "$O" | grep 'FAIL' | head -1 | cut -c1-110)"; fi
  rm -rf "$K"
done
echo "== $red/$n mutations caught"; [ $red -eq $n ]
