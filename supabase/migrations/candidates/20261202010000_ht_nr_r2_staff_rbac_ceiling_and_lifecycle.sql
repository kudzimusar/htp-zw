-- HT-MVP-NEWSROOM-STAFF-RECOVERY-01-R2 (G2 Candidate Remediation — Unapplied)
-- Hardens SECURITY DEFINER Newsroom staff governance RPCs against direct PostgREST
-- privilege escalation and fixes two staff invitation/re-invite lifecycle defects:
--   1. Target-role ceiling enforcement in newsroom_create_invitation, newsroom_change_staff_role,
--      newsroom_revoke_staff, newsroom_update_staff_status, and newsroom_cancel_invitation.
--   2. Clearing stale revoked_at in newsroom_sync_staff_from_auth() when re-activated.
--   3. Revoking unactivated 'invited' staff_profiles rows when cancelling an invitation.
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
    jsonb_build_object('email', v_email, 'role', v_target_role)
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
  if p_staff_id = v_actor then
    raise exception using errcode='42501', message='Self role changes are not permitted';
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

  select r.name into v_actor_role
  from public.staff_profiles sp
  join public.newsroom_roles r on r.id = sp.role_id
  where sp.id = v_actor
    and lower(sp.status) = 'active'
    and sp.revoked_at is null;

  select id into v_role_id
  from public.newsroom_roles
  where lower(name) = lower(v_target_role) or name = v_target_role;
  if v_role_id is null then
    raise exception using errcode='22023', message='Unknown newsroom role: ' || coalesce(p_role_name, '');
  end if;

  select true, r.name into v_target_exists, v_previous
  from public.staff_profiles sp
  left join public.newsroom_roles r on r.id = sp.role_id
  where sp.id = p_staff_id;

  if not coalesce(v_target_exists, false) then
    raise exception using errcode='P0002', message='Staff profile not found';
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
    jsonb_build_object('previous', coalesce(v_previous, 'none'), 'new', v_target_role)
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

  select true, r.name into v_target_exists, v_target_role
  from public.staff_profiles sp
  left join public.newsroom_roles r on r.id = sp.role_id
  where sp.id = p_staff_id;

  if not coalesce(v_target_exists, false) then
    raise exception using errcode='P0002', message='Staff profile not found';
  end if;

  if v_actor_role is distinct from 'Publisher / Owner'
     and not (coalesce(v_target_role, '') = any(c_editor_managed_roles)) then
    raise exception using errcode='42501', message='Target account requires separate Publisher authorization';
  end if;

  perform set_config('app.newsroom_rpc', '1', true);
  update public.staff_profiles
  set status = v_status,
      revoked_at = case when v_status = 'revoked' then now() else revoked_at end,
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
    jsonb_build_object('status', v_status)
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

  select sp.status, r.name into v_previous, v_target_role
  from public.staff_profiles sp
  left join public.newsroom_roles r on r.id = sp.role_id
  where sp.id = p_staff_id;

  if v_previous is null then
    raise exception using errcode='P0002', message='Staff profile not found';
  end if;

  if v_actor_role is distinct from 'Publisher / Owner'
     and not (coalesce(v_target_role, '') = any(c_editor_managed_roles)) then
    raise exception using errcode='42501', message='Target account requires separate Publisher authorization';
  end if;

  perform set_config('app.newsroom_rpc', '1', true);

  update public.staff_profiles
  set status = v_status,
      revoked_at = case
        when v_status in ('revoked', 'deactivated', 'suspended') then coalesce(revoked_at, now())
        when v_status = 'active' then null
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
    jsonb_build_object('previous_status', v_previous, 'new_status', v_status)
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
  v_invite public.newsroom_staff_invitations%rowtype;
  v_handle text;
  v_status text;
  v_staff_id uuid;
begin
  if new.raw_user_meta_data ? 'newsroom_invitation_id' then
    select * into v_invite
    from public.newsroom_staff_invitations
    where id = (new.raw_user_meta_data->>'newsroom_invitation_id')::uuid
      and lower(invited_email) = lower(new.email)
      and expires_at > now()
      and status in ('pending', 'sent')
    limit 1;
  end if;

  if v_invite.id is null and new.email is not null then
    select * into v_invite
    from public.newsroom_staff_invitations
    where lower(invited_email) = lower(new.email)
      and expires_at > now()
      and status in ('pending', 'sent')
    order by created_at desc
    limit 1;
  end if;

  if v_invite.id is not null then
    v_handle := lower(regexp_replace(split_part(new.email, '@', 1), '[^a-z0-9._-]+', '-', 'g'));
    if exists(select 1 from public.staff_profiles where lower(handle) = lower(v_handle) and auth_user_id is distinct from new.id) then
      v_handle := v_handle || '-' || left(replace(new.id::text, '-', ''), 8);
    end if;

    v_status := case when new.email_confirmed_at is not null then 'active' else 'invited' end;

    perform set_config('app.newsroom_rpc', '1', true);
    insert into public.staff_profiles (
      auth_user_id, display_name, email, role_id, desk, country, status, handle, assigned_editor_id, created_at, updated_at
    )
    values (
      new.id, v_invite.display_name, lower(new.email), v_invite.invited_role_id, v_invite.desk, v_invite.country, v_status, v_handle, v_invite.assigned_editor_id, now(), now()
    )
    on conflict (email) do update set
      auth_user_id = excluded.auth_user_id,
      display_name = excluded.display_name,
      role_id = excluded.role_id,
      desk = excluded.desk,
      country = excluded.country,
      status = excluded.status,
      revoked_at = case
        when excluded.status = 'active' then null
        else public.staff_profiles.revoked_at
      end,
      handle = coalesce(public.staff_profiles.handle, excluded.handle),
      assigned_editor_id = excluded.assigned_editor_id,
      updated_at = now()
    returning id into v_staff_id;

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
  end if;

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

  select * into v_invite from public.newsroom_staff_invitations where id = p_invitation_id;
  if v_invite.id is null then
    raise exception using errcode='P0002', message='Invitation not found';
  end if;

  select r.name into v_actor_role
  from public.staff_profiles sp
  join public.newsroom_roles r on r.id = sp.role_id
  where sp.id = v_actor
    and lower(sp.status) = 'active'
    and sp.revoked_at is null;

  select name into v_invited_role
  from public.newsroom_roles
  where id = v_invite.invited_role_id;

  if v_actor_role is distinct from 'Publisher / Owner'
     and not (coalesce(v_invited_role, '') = any(c_editor_managed_roles)) then
    raise exception using errcode='42501', message='Target role requires separate Publisher authorization';
  end if;

  update public.newsroom_staff_invitations
  set status = 'cancelled'
  where id = p_invitation_id and status in ('pending', 'sent');

  perform set_config('app.newsroom_rpc', '1', true);
  update public.staff_profiles
  set status = 'revoked',
      revoked_at = coalesce(revoked_at, now()),
      updated_at = now()
  where lower(status) = 'invited'
    and (
      lower(email) = lower(v_invite.invited_email)
      or (v_invite.auth_user_id is not null and auth_user_id = v_invite.auth_user_id)
    );

  insert into public.audit_logs(actor_staff_id, action, target_table, target_id, metadata)
  values(
    v_actor,
    'staff.invitation.cancelled',
    'newsroom_staff_invitations',
    p_invitation_id,
    jsonb_build_object('email', v_invite.invited_email, 'role_id', v_invite.invited_role_id)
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
