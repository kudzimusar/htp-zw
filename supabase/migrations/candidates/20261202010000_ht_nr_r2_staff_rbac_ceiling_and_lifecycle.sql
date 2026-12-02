-- HT-MVP-NEWSROOM-STAFF-RECOVERY-01-R2-LR03 (G2 Candidate Remediation — Unapplied)
-- Hardens SECURITY DEFINER Newsroom staff governance RPCs and Auth sync trigger:
--   P0-01: Fail-closed staff status transitions (blocks revoked/deactivated/invited -> active
--          and revoked/deactivated -> suspended reactivation-laundering; preserves revoked_at=NULL
--          only for ordinary active <-> suspended while never restoring old sessions).
--   P0-02: Auth-sync identity binding & conflict fail-closed (forbids email-only identity takeover,
--          prevents overwriting auth_user_id/role/public_author_id, rejects revoked reactivation,
--          disallows re-using cancelled/expired invitations).
--   P0-03: Transactional invitation cancellation with FOR UPDATE + exact ROW_COUNT check, tied to
--          specific invitation auth_user_id + role_id + status='invited' + no newer invitation.
--   P0-04: Independent database-level RBAC ceilings across all 6 functions, FOR UPDATE locking,
--          active unrevoked actor checks, and restrictive EXECUTE grants.
-- Placed in supabase/migrations/candidates/ pending independent G2 review & Owner warrant.

begin;

create or replace function public.newsroom_create_invitation(
  p_email text,
  p_display_name text,
  p_role_name text,
  p_desk text default null,
  p_country text default null,
  p_assigned_editor_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_actor uuid := public.newsroom_current_staff_id_basic();
  v_actor_role text;
  v_target_role text;
  v_email text := lower(trim(coalesce(p_email, '')));
  v_display_name text := trim(coalesce(p_display_name, ''));
  v_role_id uuid;
  v_id uuid;
  c_editor_managed_roles constant text[] := array[
    'Reporter / Journalist', 'Contributor', 'Copy Editor', 'Fact Checker',
    'Section Editor', 'News Editor', 'Health / Science Editor',
    'Multimedia Editor', 'Newsletter Editor', 'Social Editor'
  ];
begin
  if v_actor is null or not public.newsroom_session_authorized() then
    raise exception using errcode='42501', message='Active Newsroom session required';
  end if;
  if not public.newsroom_has_capability('staff.invite') then
    raise exception using errcode='42501', message='staff.invite capability required';
  end if;

  select r.name into v_actor_role
  from public.staff_profiles sp
  join public.newsroom_roles r on r.id = sp.role_id
  where sp.id = v_actor
    and lower(sp.status) = 'active'
    and sp.revoked_at is null;

  if v_actor_role not in ('Publisher / Owner', 'Editor-in-Chief') then
    raise exception using errcode='42501', message='Publisher/EIC staff-invitation authority required';
  end if;

  v_target_role := case
    when lower(trim(coalesce(p_role_name, ''))) in ('admin', 'administrator', 'publisher', 'owner', 'publisher / owner') then 'Publisher / Owner'
    when lower(trim(coalesce(p_role_name, ''))) in ('editor-in-chief', 'editor in chief') then 'Editor-in-Chief'
    when lower(trim(coalesce(p_role_name, ''))) = 'managing editor' then 'Managing Editor'
    when lower(trim(coalesce(p_role_name, ''))) in ('commercial / ops', 'commercial manager', 'ops') then 'Commercial Manager'
    when lower(trim(coalesce(p_role_name, ''))) = 'finance manager' then 'Finance Manager'
    when lower(trim(coalesce(p_role_name, ''))) in ('reporter', 'journalist', 'reporter / journalist') then 'Reporter / Journalist'
    when lower(trim(coalesce(p_role_name, ''))) = 'contributor' then 'Contributor'
    when lower(trim(coalesce(p_role_name, ''))) = 'copy editor' then 'Copy Editor'
    when lower(trim(coalesce(p_role_name, ''))) = 'fact checker' then 'Fact Checker'
    when lower(trim(coalesce(p_role_name, ''))) = 'section editor' then 'Section Editor'
    when lower(trim(coalesce(p_role_name, ''))) = 'news editor' then 'News Editor'
    when lower(trim(coalesce(p_role_name, ''))) = 'health / science editor' then 'Health / Science Editor'
    when lower(trim(coalesce(p_role_name, ''))) = 'multimedia editor' then 'Multimedia Editor'
    when lower(trim(coalesce(p_role_name, ''))) = 'newsletter editor' then 'Newsletter Editor'
    when lower(trim(coalesce(p_role_name, ''))) = 'social editor' then 'Social Editor'
    else trim(coalesce(p_role_name, ''))
  end;

  if v_target_role = 'Publisher / Owner' or (
    v_actor_role is distinct from 'Publisher / Owner' and not (v_target_role = any(c_editor_managed_roles))
  ) then
    raise exception using errcode='42501', message='Target role requires separate Publisher authorization';
  end if;

  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     or v_display_name = '' or char_length(v_display_name) > 160 then
    raise exception using errcode='22023', message='Valid email and display name required';
  end if;

  if exists (
    select 1 from public.staff_profiles where lower(email) = v_email
  ) then
    raise exception using errcode='42501', message='Staff profile already exists for this email; generic invitation cannot overwrite or reactivate existing staff';
  end if;

  select id into v_role_id
  from public.newsroom_roles
  where lower(name) = lower(v_target_role) or name = v_target_role;
  if v_role_id is null then
    raise exception using errcode='22023', message='Unknown newsroom role';
  end if;

  insert into public.newsroom_staff_invitations(
    invited_email, display_name, invited_role_id, desk, country, assigned_editor_id, invited_by
  )
  values(
    v_email, v_display_name, v_role_id, p_desk, p_country, p_assigned_editor_id, v_actor
  )
  returning id into v_id;

  insert into public.audit_logs(actor_staff_id, action, target_table, target_id, metadata)
  values(
    v_actor, 'staff.invited', 'newsroom_staff_invitations', v_id,
    jsonb_build_object('email', v_email, 'role', v_target_role, 'actor_role', v_actor_role)
  );

  return jsonb_build_object(
    'id', v_id,
    'email', v_email,
    'display_name', v_display_name,
    'role', v_target_role
  );
end;
$$;

create or replace function public.newsroom_change_staff_role(p_staff_id uuid, p_role_name text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_actor uuid := public.newsroom_current_staff_id_basic();
  v_actor_role text;
  v_role_id uuid;
  v_previous text;
  v_target_status text;
  v_target_revoked_at timestamptz;
  v_target_exists boolean := false;
  v_target_role text;
  c_editor_managed_roles constant text[] := array[
    'Reporter / Journalist', 'Contributor', 'Copy Editor', 'Fact Checker',
    'Section Editor', 'News Editor', 'Health / Science Editor',
    'Multimedia Editor', 'Newsletter Editor', 'Social Editor'
  ];
begin
  if v_actor is null or not public.newsroom_session_authorized() then
    raise exception using errcode='42501', message='Active Newsroom session required';
  end if;
  if not (public.newsroom_has_capability('staff.manage') or public.newsroom_has_capability('staff.change_role')) then
    raise exception using errcode='42501', message='staff.manage capability required';
  end if;
  if p_staff_id is null then
    raise exception using errcode='22023', message='Target staff_profile_id required';
  end if;
  if p_staff_id = v_actor then
    raise exception using errcode='42501', message='Self role changes are not permitted';
  end if;

  select r.name into v_actor_role
  from public.staff_profiles sp
  join public.newsroom_roles r on r.id = sp.role_id
  where sp.id = v_actor
    and lower(sp.status) = 'active'
    and sp.revoked_at is null;

  if v_actor_role not in ('Publisher / Owner', 'Editor-in-Chief') then
    raise exception using errcode='42501', message='Publisher/EIC role-management authority required';
  end if;

  v_target_role := case
    when lower(trim(coalesce(p_role_name, ''))) in ('admin', 'administrator', 'publisher', 'owner', 'publisher / owner') then 'Publisher / Owner'
    when lower(trim(coalesce(p_role_name, ''))) in ('commercial / ops', 'commercial manager', 'ops') then 'Commercial Manager'
    when lower(trim(coalesce(p_role_name, ''))) = 'finance manager' then 'Finance Manager'
    when lower(trim(coalesce(p_role_name, ''))) in ('reporter', 'journalist', 'reporter / journalist') then 'Reporter / Journalist'
    when lower(trim(coalesce(p_role_name, ''))) = 'managing editor' then 'Managing Editor'
    when lower(trim(coalesce(p_role_name, ''))) in ('editor-in-chief', 'editor in chief') then 'Editor-in-Chief'
    when lower(trim(coalesce(p_role_name, ''))) = 'section editor' then 'Section Editor'
    when lower(trim(coalesce(p_role_name, ''))) = 'news editor' then 'News Editor'
    when lower(trim(coalesce(p_role_name, ''))) = 'health / science editor' then 'Health / Science Editor'
    when lower(trim(coalesce(p_role_name, ''))) = 'copy editor' then 'Copy Editor'
    when lower(trim(coalesce(p_role_name, ''))) = 'fact checker' then 'Fact Checker'
    when lower(trim(coalesce(p_role_name, ''))) = 'multimedia editor' then 'Multimedia Editor'
    when lower(trim(coalesce(p_role_name, ''))) = 'newsletter editor' then 'Newsletter Editor'
    when lower(trim(coalesce(p_role_name, ''))) = 'social editor' then 'Social Editor'
    when lower(trim(coalesce(p_role_name, ''))) = 'contributor' then 'Contributor'
    else trim(coalesce(p_role_name, ''))
  end;

  if v_target_role = 'Publisher / Owner' then
    raise exception using errcode='42501', message='Target role requires separate Publisher authorization';
  end if;

  select id into v_role_id
  from public.newsroom_roles
  where lower(name) = lower(v_target_role) or name = v_target_role;
  if v_role_id is null then
    raise exception using errcode='22023', message='Unknown newsroom role: ' || coalesce(p_role_name, '');
  end if;

  select true, r.name, lower(sp.status), sp.revoked_at
  into v_target_exists, v_previous, v_target_status, v_target_revoked_at
  from public.staff_profiles sp
  left join public.newsroom_roles r on r.id = sp.role_id
  where sp.id = p_staff_id
  for update of sp;

  if not coalesce(v_target_exists, false) then
    raise exception using errcode='P0002', message='Staff profile not found';
  end if;

  if v_target_status in ('revoked', 'deactivated') or v_target_revoked_at is not null then
    raise exception using errcode='42501', message='Revoked or deactivated staff accounts cannot be modified';
  end if;

  if v_actor_role is distinct from 'Publisher / Owner' and (
    not (v_target_role = any(c_editor_managed_roles))
    or not (coalesce(v_previous, '') = any(c_editor_managed_roles))
  ) then
    raise exception using errcode='42501', message='Target role requires separate Publisher authorization';
  end if;

  perform set_config('app.newsroom_rpc', '1', true);
  update public.staff_profiles set role_id = v_role_id, updated_at = now() where id = p_staff_id;

  insert into public.audit_logs(actor_staff_id, action, target_table, target_id, metadata)
  values(
    v_actor,
    'staff.role.changed',
    'staff_profiles',
    p_staff_id,
    jsonb_build_object(
      'previous', coalesce(v_previous, 'none'),
      'new', v_target_role,
      'actor_role', v_actor_role
    )
  );
end;
$$;

create or replace function public.newsroom_revoke_staff(p_staff_id uuid, p_status text default 'revoked')
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_actor uuid := public.newsroom_current_staff_id_basic();
  v_actor_role text;
  v_target_role text;
  v_previous text;
  v_previous_revoked_at timestamptz;
  v_target_exists boolean := false;
  v_status text := lower(trim(coalesce(p_status, '')));
  c_editor_managed_roles constant text[] := array[
    'Reporter / Journalist', 'Contributor', 'Copy Editor', 'Fact Checker',
    'Section Editor', 'News Editor', 'Health / Science Editor',
    'Multimedia Editor', 'Newsletter Editor', 'Social Editor'
  ];
begin
  if v_actor is null or not public.newsroom_session_authorized() then
    raise exception using errcode='42501', message='Active Newsroom session required';
  end if;
  if not (public.newsroom_has_capability('staff.manage') or public.newsroom_has_capability('staff.revoke')) then
    raise exception using errcode='42501', message='staff.revoke capability required';
  end if;
  if p_staff_id is null then
    raise exception using errcode='22023', message='Target staff_profile_id required';
  end if;
  if p_staff_id = v_actor then
    raise exception using errcode='42501', message='Self revocation is not permitted';
  end if;
  if v_status not in ('suspended', 'revoked', 'deactivated') then
    raise exception using errcode='22023', message='Invalid access status';
  end if;

  select r.name into v_actor_role
  from public.staff_profiles sp
  join public.newsroom_roles r on r.id = sp.role_id
  where sp.id = v_actor
    and lower(sp.status) = 'active'
    and sp.revoked_at is null;

  if v_actor_role not in ('Publisher / Owner', 'Editor-in-Chief') then
    raise exception using errcode='42501', message='Publisher/EIC revocation authority required';
  end if;

  select true, lower(sp.status), sp.revoked_at, r.name
  into v_target_exists, v_previous, v_previous_revoked_at, v_target_role
  from public.staff_profiles sp
  left join public.newsroom_roles r on r.id = sp.role_id
  where sp.id = p_staff_id
  for update of sp;

  if not coalesce(v_target_exists, false) then
    raise exception using errcode='P0002', message='Staff profile not found';
  end if;

  if v_actor_role is distinct from 'Publisher / Owner'
     and not (coalesce(v_target_role, '') = any(c_editor_managed_roles)) then
    raise exception using errcode='42501', message='Target account requires separate Publisher authorization';
  end if;

  -- Prevent downgrading a revoked/deactivated profile back to suspended.
  if (v_previous in ('revoked', 'deactivated') or v_previous_revoked_at is not null)
     and v_status = 'suspended' then
    raise exception using errcode='42501', message='Revoked or deactivated staff accounts cannot be moved to suspended status';
  end if;

  perform set_config('app.newsroom_rpc', '1', true);
  update public.staff_profiles
  set status = v_status,
      revoked_at = case
        when v_status in ('revoked', 'deactivated') then coalesce(revoked_at, now())
        else revoked_at
      end,
      updated_at = now()
  where id = p_staff_id;

  update public.newsroom_sessions
  set revoked_at = coalesce(revoked_at, now()),
      revoked_by = v_actor
  where staff_profile_id = p_staff_id and revoked_at is null;

  insert into public.audit_logs(actor_staff_id, action, target_table, target_id, metadata)
  values(
    v_actor,
    'staff.access.' || v_status,
    'staff_profiles',
    p_staff_id,
    jsonb_build_object(
      'previous_status', v_previous,
      'status', v_status,
      'actor_role', v_actor_role,
      'target_role', v_target_role
    )
  );
end;
$$;

create or replace function public.newsroom_update_staff_status(p_staff_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_actor uuid := public.newsroom_current_staff_id_basic();
  v_actor_role text;
  v_target_role text;
  v_status text := lower(trim(coalesce(p_status, '')));
  v_previous text;
  v_previous_revoked_at timestamptz;
  c_editor_managed_roles constant text[] := array[
    'Reporter / Journalist', 'Contributor', 'Copy Editor', 'Fact Checker',
    'Section Editor', 'News Editor', 'Health / Science Editor',
    'Multimedia Editor', 'Newsletter Editor', 'Social Editor'
  ];
begin
  if v_actor is null or not public.newsroom_session_authorized() then
    raise exception using errcode='42501', message='Active Newsroom session required';
  end if;
  if not (public.newsroom_has_capability('staff.manage') or public.newsroom_has_capability('staff.revoke')) then
    raise exception using errcode='42501', message='staff.manage capability required';
  end if;
  if p_staff_id is null then
    raise exception using errcode='22023', message='Target staff_profile_id required';
  end if;
  if p_staff_id = v_actor then
    raise exception using errcode='42501', message='Self status modification is not permitted';
  end if;
  if v_status not in ('active', 'suspended', 'revoked', 'deactivated') then
    raise exception using errcode='22023', message='Invalid staff status: ' || coalesce(p_status, '');
  end if;

  select r.name into v_actor_role
  from public.staff_profiles sp
  join public.newsroom_roles r on r.id = sp.role_id
  where sp.id = v_actor
    and lower(sp.status) = 'active'
    and sp.revoked_at is null;

  if v_actor_role not in ('Publisher / Owner', 'Editor-in-Chief') then
    raise exception using errcode='42501', message='Publisher/EIC status-management authority required';
  end if;

  select lower(sp.status), sp.revoked_at, r.name
  into v_previous, v_previous_revoked_at, v_target_role
  from public.staff_profiles sp
  left join public.newsroom_roles r on r.id = sp.role_id
  where sp.id = p_staff_id
  for update of sp;

  if v_previous is null then
    raise exception using errcode='P0002', message='Staff profile not found';
  end if;

  if v_actor_role is distinct from 'Publisher / Owner'
     and not (coalesce(v_target_role, '') = any(c_editor_managed_roles)) then
    raise exception using errcode='42501', message='Target account requires separate Publisher authorization';
  end if;

  -- Fail-closed transition policy:
  -- 1. Never transition revoked or deactivated accounts back to active or suspended
  --    through generic staff status management (requires separate verified reinstatement).
  -- 2. Never activate unconfirmed 'invited' profiles or any row carrying revoked_at.
  -- 3. Only ordinary temporary suspension ('suspended' with revoked_at IS NULL) may
  --    resume to 'active' via this RPC. Previously revoked sessions stay revoked.
  if v_previous in ('revoked', 'deactivated') and v_status in ('active', 'suspended') then
    raise exception using errcode='42501', message='Revoked or deactivated staff accounts cannot be reactivated through generic status management';
  end if;

  if v_status = 'active' and (v_previous not in ('active', 'suspended') or v_previous_revoked_at is not null) then
    raise exception using errcode='42501', message='Only an unrevoked suspended account may resume active status via generic status management';
  end if;

  perform set_config('app.newsroom_rpc', '1', true);

  update public.staff_profiles
  set status = v_status,
      revoked_at = case
        when v_status in ('revoked', 'deactivated') then coalesce(revoked_at, now())
        else revoked_at
      end,
      updated_at = now()
  where id = p_staff_id;

  if v_status in ('suspended', 'revoked', 'deactivated') then
    update public.newsroom_sessions
    set revoked_at = coalesce(revoked_at, now()),
        revoked_by = v_actor
    where staff_profile_id = p_staff_id and revoked_at is null;
  end if;

  insert into public.audit_logs(actor_staff_id, action, target_table, target_id, metadata)
  values(
    v_actor,
    'staff.status.' || v_status,
    'staff_profiles',
    p_staff_id,
    jsonb_build_object(
      'previous_status', v_previous,
      'new_status', v_status,
      'actor_role', v_actor_role,
      'target_role', v_target_role,
      'outcome', 'updated'
    )
  );
end;
$$;

create or replace function public.newsroom_sync_staff_from_auth()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $function$
declare
  v_raw_invite_id text;
  v_explicit_invite_id uuid;
  v_invite public.newsroom_staff_invitations%rowtype;
  v_existing public.staff_profiles%rowtype;
  v_conflict_count integer := 0;
  v_handle text;
  v_status text;
  v_staff_id uuid;
begin
  if new.raw_user_meta_data ? 'newsroom_invitation_id' then
    v_raw_invite_id := trim(coalesce(new.raw_user_meta_data->>'newsroom_invitation_id', ''));
    if v_raw_invite_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception using errcode='22023', message='Invalid newsroom invitation identifier';
    end if;
    v_explicit_invite_id := v_raw_invite_id::uuid;

    select * into v_invite
    from public.newsroom_staff_invitations
    where id = v_explicit_invite_id
    for update;

    if v_invite.id is null then
      raise exception using errcode='42501', message='Invitation record does not exist';
    end if;
    if new.email is null or lower(v_invite.invited_email) is distinct from lower(new.email) then
      raise exception using errcode='42501', message='Invitation email does not match Auth identity';
    end if;
    if v_invite.auth_user_id is not null and v_invite.auth_user_id is distinct from new.id then
      raise exception using errcode='42501', message='Invitation is already bound to another Auth identity';
    end if;

    -- Safe idempotency for duplicate callback/Auth metadata refresh of an already-accepted invitee
    if v_invite.status = 'accepted' then
      if v_invite.auth_user_id = new.id and exists (
        select 1 from public.staff_profiles sp
        where sp.auth_user_id = new.id
          and lower(sp.email) = lower(new.email)
          and lower(sp.status) = 'active'
          and sp.revoked_at is null
      ) then
        return new;
      end if;
      raise exception using errcode='42501', message='Accepted invitation cannot transfer or reactivate staff identity';
    end if;

    if v_invite.status in ('cancelled', 'expired') or v_invite.expires_at <= now()
       or v_invite.status not in ('pending', 'sent') then
      raise exception using errcode='42501', message='Expired or cancelled invitation cannot activate staff access';
    end if;
  elsif new.email is not null then
    select * into v_invite
    from public.newsroom_staff_invitations
    where lower(invited_email) = lower(new.email)
      and expires_at > now()
      and status in ('pending', 'sent')
      and (auth_user_id is null or auth_user_id = new.id)
    order by created_at desc
    limit 1
    for update;
  end if;

  if v_invite.id is null then
    return new;
  end if;

  -- Lock all existing staff_profiles rows matching this email or Auth UID to serialize races
  perform id
  from public.staff_profiles
  where lower(email) = lower(new.email)
     or auth_user_id = new.id
  for update;

  select count(*)::int
  into v_conflict_count
  from public.staff_profiles
  where lower(email) = lower(new.email)
     or auth_user_id = new.id;

  v_status := case when new.email_confirmed_at is not null then 'active' else 'invited' end;
  perform set_config('app.newsroom_rpc', '1', true);

  if v_conflict_count = 0 then
    v_handle := lower(regexp_replace(split_part(new.email, '@', 1), '[^a-z0-9._-]+', '-', 'g'));
    if exists(select 1 from public.staff_profiles where lower(handle) = lower(v_handle) and auth_user_id is distinct from new.id) then
      v_handle := v_handle || '-' || left(replace(new.id::text, '-', ''), 8);
    end if;

    insert into public.staff_profiles (
      auth_user_id, display_name, email, role_id, desk, country, status, revoked_at, handle, assigned_editor_id, public_author_id, created_at, updated_at
    )
    values (
      new.id, v_invite.display_name, lower(new.email), v_invite.invited_role_id, v_invite.desk, v_invite.country, v_status, null, v_handle, v_invite.assigned_editor_id, null, now(), now()
    )
    returning id into v_staff_id;
  else
    select * into v_existing
    from public.staff_profiles
    where lower(email) = lower(new.email)
       or auth_user_id = new.id
    limit 1;

    -- Only permit the exact invited Auth user progressing from status='invited' with matching role and no revocation
    if v_conflict_count <> 1
       or v_existing.auth_user_id is distinct from new.id
       or lower(v_existing.email) is distinct from lower(new.email)
       or lower(v_existing.status) is distinct from 'invited'
       or v_existing.revoked_at is not null
       or v_existing.role_id is distinct from v_invite.invited_role_id then
      raise exception using errcode='42501', message='Existing staff profile conflict: invitation cannot overwrite identity, alter privileges, or reactivate inactive staff';
    end if;

    update public.staff_profiles
    set status = v_status,
        updated_at = now()
    where id = v_existing.id
    returning id into v_staff_id;
  end if;

  update public.newsroom_staff_invitations
  set auth_user_id = new.id,
      status = case when new.email_confirmed_at is not null then 'accepted' else 'sent' end,
      accepted_at = case when new.email_confirmed_at is not null then coalesce(accepted_at, now()) else accepted_at end
  where id = v_invite.id;

  insert into public.audit_logs (
    actor_staff_id, action, target_table, target_id, metadata
  )
  values (
    v_staff_id,
    case when new.email_confirmed_at is not null then 'staff.account.activated' else 'staff.account.invited_registered' end,
    'staff_profiles',
    v_staff_id,
    jsonb_build_object(
      'email', lower(new.email),
      'invitation_id', v_invite.id,
      'email_confirmed', new.email_confirmed_at is not null,
      'status', v_status
    )
  );

  return new;
end;
$function$;

drop trigger if exists on_auth_user_newsroom_sync on auth.users;
create trigger on_auth_user_newsroom_sync
  after insert or update of email_confirmed_at, raw_user_meta_data, email
  on auth.users
  for each row
  execute function public.newsroom_sync_staff_from_auth();

create or replace function public.newsroom_cancel_invitation(p_invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_actor uuid := public.newsroom_current_staff_id_basic();
  v_actor_role text;
  v_invite public.newsroom_staff_invitations%rowtype;
  v_invited_role text;
  v_cancelled_rows integer := 0;
  c_editor_managed_roles constant text[] := array[
    'Reporter / Journalist', 'Contributor', 'Copy Editor', 'Fact Checker',
    'Section Editor', 'News Editor', 'Health / Science Editor',
    'Multimedia Editor', 'Newsletter Editor', 'Social Editor'
  ];
begin
  if v_actor is null or not public.newsroom_session_authorized() then
    raise exception using errcode='42501', message='Active Newsroom session required';
  end if;
  if not (public.newsroom_has_capability('staff.manage') or public.newsroom_has_capability('staff.invite')) then
    raise exception using errcode='42501', message='staff.manage capability required';
  end if;
  if p_invitation_id is null then
    raise exception using errcode='22023', message='Invitation id required';
  end if;

  select r.name into v_actor_role
  from public.staff_profiles sp
  join public.newsroom_roles r on r.id = sp.role_id
  where sp.id = v_actor
    and lower(sp.status) = 'active'
    and sp.revoked_at is null;

  if v_actor_role not in ('Publisher / Owner', 'Editor-in-Chief') then
    raise exception using errcode='42501', message='Publisher/EIC invitation-cancellation authority required';
  end if;

  select * into v_invite
  from public.newsroom_staff_invitations
  where id = p_invitation_id
  for update;

  if v_invite.id is null then
    raise exception using errcode='P0002', message='Invitation not found';
  end if;

  select name into v_invited_role
  from public.newsroom_roles
  where id = v_invite.invited_role_id;

  if v_actor_role is distinct from 'Publisher / Owner'
     and not (coalesce(v_invited_role, '') = any(c_editor_managed_roles)) then
    raise exception using errcode='42501', message='Target role requires separate Publisher authorization';
  end if;

  -- Deterministic handling for already cancelled, accepted, or expired invitations
  if v_invite.status = 'cancelled' then
    return;
  end if;
  if v_invite.status = 'accepted' then
    raise exception using errcode='42501', message='Accepted invitations cannot be cancelled';
  end if;
  if v_invite.status = 'expired' or v_invite.expires_at <= now() then
    raise exception using errcode='42501', message='Expired invitations cannot be cancelled';
  end if;
  if v_invite.status not in ('pending', 'sent') then
    raise exception using errcode='42501', message='Invitation is not in a cancellable state';
  end if;

  update public.newsroom_staff_invitations
  set status = 'cancelled'
  where id = p_invitation_id
    and status in ('pending', 'sent')
    and expires_at > now();

  get diagnostics v_cancelled_rows = row_count;
  if v_cancelled_rows <> 1 then
    return;
  end if;

  -- Cleanup is strictly tied to THIS cancelled row (ROW_COUNT = 1), exact auth_user_id,
  -- invited role, unactivated 'invited' state, and absence of any newer open/accepted invite.
  if v_invite.auth_user_id is not null then
    perform set_config('app.newsroom_rpc', '1', true);
    update public.staff_profiles sp
    set status = 'revoked',
        revoked_at = coalesce(sp.revoked_at, now()),
        updated_at = now()
    where sp.auth_user_id = v_invite.auth_user_id
      and lower(sp.email) = lower(v_invite.invited_email)
      and sp.role_id = v_invite.invited_role_id
      and lower(sp.status) = 'invited'
      and sp.revoked_at is null
      and not exists (
        select 1
        from public.newsroom_staff_invitations other_inv
        where other_inv.id <> p_invitation_id
          and (
            other_inv.auth_user_id = v_invite.auth_user_id
            or lower(other_inv.invited_email) = lower(v_invite.invited_email)
          )
          and other_inv.status in ('pending', 'sent', 'accepted')
      );
  end if;

  insert into public.audit_logs(actor_staff_id, action, target_table, target_id, metadata)
  values(
    v_actor,
    'staff.invitation.cancelled',
    'newsroom_staff_invitations',
    p_invitation_id,
    jsonb_build_object(
      'email', v_invite.invited_email,
      'role_id', v_invite.invited_role_id,
      'actor_role', v_actor_role
    )
  );
end;
$$;

revoke execute on function public.newsroom_create_invitation(text,text,text,text,text,uuid) from public, anon;
grant execute on function public.newsroom_create_invitation(text,text,text,text,text,uuid) to authenticated;

revoke all on function public.newsroom_change_staff_role(uuid, text) from public, anon;
grant execute on function public.newsroom_change_staff_role(uuid, text) to authenticated, service_role;

revoke execute on function public.newsroom_revoke_staff(uuid, text) from public, anon;
grant execute on function public.newsroom_revoke_staff(uuid, text) to authenticated;

revoke all on function public.newsroom_update_staff_status(uuid, text) from public, anon;
grant execute on function public.newsroom_update_staff_status(uuid, text) to authenticated, service_role;

revoke execute on function public.newsroom_sync_staff_from_auth() from public, anon, authenticated;

revoke all on function public.newsroom_cancel_invitation(uuid) from public, anon;
grant execute on function public.newsroom_cancel_invitation(uuid) to authenticated, service_role;

commit;
