-- ============================================================================
-- Test Suite: ht_nr_r2_staff_rbac_lifecycle.sql
-- Programme: HealthTimes 2.0 (HT-MVP-NEWSROOM-STAFF-RECOVERY-01-R2-LR03)
-- Description: Transactional isolated PostgreSQL verification for candidate
--              20261202010000_ht_nr_r2_staff_rbac_ceiling_and_lifecycle.sql.
--              Verifies DB RBAC, P0-01 status transitions, P0-02 Auth sync
--              conflict guards, P0-03 invitation cancellation isolation, grants,
--              trigger security, and P1-03 canonical WordPress author binding.
-- ============================================================================

begin;

create temp table if not exists _t_lr03_results (
  step int,
  name text,
  ok boolean,
  detail text
) on commit drop;

reset role;

do $$
declare
  v_owner_uid uuid := 'd1000000-0000-4000-8000-000000000001';
  v_eic_uid uuid := 'd1000000-0000-4000-8000-000000000002';
  v_me_uid uuid := 'd1000000-0000-4000-8000-000000000003';
  v_rep_uid uuid := 'd1000000-0000-4000-8000-000000000004';
  v_fin_uid uuid := 'd1000000-0000-4000-8000-000000000005';
  v_susp_uid uuid := 'd1000000-0000-4000-8000-000000000006';
  v_rev_uid uuid := 'd1000000-0000-4000-8000-000000000007';
  v_deact_uid uuid := 'd1000000-0000-4000-8000-000000000008';
  v_reader_uid uuid := 'd1000000-0000-4000-8000-000000000099';

  v_owner_staff uuid := 'd2000000-0000-4000-8000-000000000001';
  v_eic_staff uuid := 'd2000000-0000-4000-8000-000000000002';
  v_me_staff uuid := 'd2000000-0000-4000-8000-000000000003';
  v_rep_staff uuid := 'd2000000-0000-4000-8000-000000000004';
  v_fin_staff uuid := 'd2000000-0000-4000-8000-000000000005';
  v_susp_staff uuid := 'd2000000-0000-4000-8000-000000000006';
  v_rev_staff uuid := 'd2000000-0000-4000-8000-000000000007';
  v_deact_staff uuid := 'd2000000-0000-4000-8000-000000000008';

  v_wp_author_2 uuid := 'd3000000-0000-4000-8000-000000000002';
  v_story_id uuid := 'd4000000-0000-4000-8000-000000000002';

  v_rev_orphan_staff uuid := 'd2000000-0000-4000-8000-000000000009';
  v_new_invite_uid uuid := 'd1000000-0000-4000-8000-000000000101';
  v_hijack_uid uuid := 'd1000000-0000-4000-8000-000000000102';
  v_stale_uid uuid := 'd1000000-0000-4000-8000-000000000103';
  v_cancel_uid uuid := 'd1000000-0000-4000-8000-000000000104';

  v_inv jsonb;
  v_inv_id uuid;
  v_cancelled_inv_id uuid := 'd5000000-0000-4000-8000-000000000001';
  v_expired_inv_id uuid := 'd5000000-0000-4000-8000-000000000002';
  v_accepted_inv_id uuid := 'd5000000-0000-4000-8000-000000000003';
  v_err boolean;
  v_eic_err boolean;
  v_owner_err boolean;
  v_deact_err boolean;
  v_msg text;
  v_cnt integer;
  v_cnt_before integer;
  v_role_rep uuid;
  v_role_eic uuid;
  v_role_me uuid;
  v_role_fin uuid;
  v_role_pub uuid;
  v_role_sec uuid;
begin
  select id into v_role_rep from public.newsroom_roles where name = 'Reporter / Journalist';
  select id into v_role_eic from public.newsroom_roles where name = 'Editor-in-Chief';
  select id into v_role_me from public.newsroom_roles where name = 'Managing Editor';
  select id into v_role_fin from public.newsroom_roles where name = 'Finance Manager';
  select id into v_role_pub from public.newsroom_roles where name = 'Publisher / Owner';
  select id into v_role_sec from public.newsroom_roles where name = 'Section Editor';

  insert into auth.users (id, email, email_confirmed_at) values
    (v_owner_uid, 'lr03-owner@healthtimes.test', now()),
    (v_eic_uid, 'lr03-eic@healthtimes.test', now()),
    (v_me_uid, 'lr03-me@healthtimes.test', now()),
    (v_rep_uid, 'lr03-rep@healthtimes.test', now()),
    (v_fin_uid, 'lr03-fin@healthtimes.test', now()),
    (v_susp_uid, 'lr03-susp@healthtimes.test', now()),
    (v_rev_uid, 'lr03-rev@healthtimes.test', now()),
    (v_deact_uid, 'lr03-deact@healthtimes.test', now()),
    (v_reader_uid, 'lr03-reader@healthtimes.test', now());

  perform set_config('app.newsroom_rpc', '1', true);
  insert into public.staff_profiles (id, auth_user_id, email, display_name, status, revoked_at, role_id) values
    (v_owner_staff, v_owner_uid, 'lr03-owner@healthtimes.test', 'LR03 Owner', 'active', null, v_role_pub),
    (v_eic_staff, v_eic_uid, 'lr03-eic@healthtimes.test', 'LR03 EIC', 'active', null, v_role_eic),
    (v_me_staff, v_me_uid, 'lr03-me@healthtimes.test', 'LR03 ME', 'active', null, v_role_me),
    (v_rep_staff, v_rep_uid, 'lr03-rep@healthtimes.test', 'LR03 Rep', 'active', null, v_role_rep),
    (v_fin_staff, v_fin_uid, 'lr03-fin@healthtimes.test', 'LR03 Fin', 'active', null, v_role_fin),
    (v_susp_staff, v_susp_uid, 'lr03-susp@healthtimes.test', 'LR03 Susp', 'suspended', null, v_role_rep),
    (v_rev_staff, v_rev_uid, 'lr03-rev@healthtimes.test', 'LR03 Revoked', 'revoked', now() - interval '30 days', v_role_rep),
    (v_deact_staff, v_deact_uid, 'lr03-deact@healthtimes.test', 'LR03 Deactivated', 'deactivated', now() - interval '20 days', v_role_me),
    (v_rev_orphan_staff, null, 'lr03-rev-orphan@healthtimes.test', 'LR03 Revoked Orphan', 'revoked', now() - interval '60 days', v_role_rep);

  insert into public.newsroom_sessions (auth_user_id, staff_profile_id, provider_session_id, revoked_at) values
    (v_owner_uid, v_owner_staff, 'lr03-sess-owner', null),
    (v_eic_uid, v_eic_staff, 'lr03-sess-eic', null),
    (v_me_uid, v_me_staff, 'lr03-sess-me', null),
    (v_rep_uid, v_rep_staff, 'lr03-sess-rep', null),
    (v_susp_uid, v_susp_staff, 'lr03-sess-susp-rev', now() - interval '1 day'),
    (v_rev_uid, v_rev_staff, 'lr03-sess-revstaff', null);

  insert into public.authors (id, display_name, slug, wordpress_source_id)
  values (v_wp_author_2, 'LR03 Canonical Author', 'lr03-michael-gwarisa', '9002');

  insert into public.stories (id, slug, title, status, workflow_status, author_id, owner_staff_id)
  values (v_story_id, 'lr03-wp-history-story', 'LR03 Canonical History Story', 'publish', 'Published', v_wp_author_2, v_rep_staff);

  -- 1. Grant and SECURITY DEFINER invariants
  insert into _t_lr03_results values (
    1,
    'Trigger & RPC grants + SECURITY DEFINER invariants hold',
    (
      not has_function_privilege('anon', 'public.newsroom_create_invitation(text,text,text,text,text,uuid)', 'EXECUTE')
      and not has_function_privilege('anon', 'public.newsroom_update_staff_status(uuid,text)', 'EXECUTE')
      and not has_function_privilege('anon', 'public.newsroom_cancel_invitation(uuid)', 'EXECUTE')
      and not has_function_privilege('authenticated', 'public.newsroom_sync_staff_from_auth()', 'EXECUTE')
      and exists (
        select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = 'newsroom_update_staff_status' and p.prosecdef
      )
    ),
    'Checked anon/authenticated privileges and prosecdef'
  );

  -- 2. EIC allowed editorial invite succeeds; Publisher elevation rejected
  perform set_config('request.jwt.claim.sub', v_eic_uid::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_eic_uid, 'session_id', 'lr03-sess-eic', 'role', 'authenticated')::text, true);

  v_inv := public.newsroom_create_invitation('lr03-new-invitee@healthtimes.test', 'New Invitee', 'Section Editor', 'Health', 'Zimbabwe', null);
  v_inv_id := (v_inv->>'id')::uuid;

  v_err := false;
  begin
    perform public.newsroom_create_invitation('lr03-elevated@healthtimes.test', 'Elevated', 'Finance Manager', null, null, null);
  exception when others then v_err := true; v_msg := SQLERRM; end;

  insert into _t_lr03_results values (
    2,
    'EIC editorial invite passes; Finance Manager invite rejected',
    v_inv_id is not null and v_err and v_msg ilike '%Publisher authorization%',
    coalesce(v_msg, 'missing denial')
  );

  -- 3. P0-01: Publisher and EIC cannot reactivate revoked or deactivated staff
  v_eic_err := false;
  begin
    perform public.newsroom_update_staff_status(v_rev_staff, 'active');
  exception when others then v_eic_err := true; v_msg := SQLERRM; end;

  perform set_config('request.jwt.claim.sub', v_owner_uid::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_owner_uid, 'session_id', 'lr03-sess-owner', 'role', 'authenticated')::text, true);

  v_owner_err := false;
  begin
    perform public.newsroom_update_staff_status(v_rev_staff, 'active');
  exception when others then v_owner_err := true; v_msg := SQLERRM; end;

  v_deact_err := false;
  begin
    perform public.newsroom_update_staff_status(v_deact_staff, 'suspended');
  exception when others then v_deact_err := true; end;

  insert into _t_lr03_results values (
    3,
    'P0-01: Revoked/deactivated accounts cannot be activated or laundered via suspended',
    v_eic_err and v_owner_err and v_deact_err and exists (select 1 from public.staff_profiles where id = v_rev_staff and status = 'revoked' and revoked_at is not null),
    coalesce(v_msg, 'unexpected reactivation')
  );

  -- 4. P0-01 positive: suspended -> active works ONLY when revoked_at IS NULL and keeps old sessions revoked
  perform public.newsroom_update_staff_status(v_susp_staff, 'active');
  insert into _t_lr03_results values (
    4,
    'P0-01: Ordinary suspended -> active works without restoring prior revoked session',
    exists (select 1 from public.staff_profiles where id = v_susp_staff and status = 'active' and revoked_at is null)
    and exists (select 1 from public.newsroom_sessions where staff_profile_id = v_susp_staff and provider_session_id = 'lr03-sess-susp-rev' and revoked_at is not null),
    'Checked suspended->active resumption and session preservation'
  );

  -- 5. P0-02: Legitimate Auth invite lifecycle & duplicate idempotency
  insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
  values (v_new_invite_uid, 'lr03-new-invitee@healthtimes.test', null, jsonb_build_object('newsroom_invitation_id', v_inv_id));

  update auth.users set email_confirmed_at = now() where id = v_new_invite_uid;
  -- Duplicate auth update / callback must be safe idempotent
  update auth.users set raw_user_meta_data = raw_user_meta_data || '{"repeat":true}'::jsonb where id = v_new_invite_uid;

  insert into _t_lr03_results values (
    5,
    'P0-02: Legitimate Auth confirmation activates invitee and duplicate callback is idempotent',
    exists (
      select 1 from public.staff_profiles
      where auth_user_id = v_new_invite_uid and status = 'active' and role_id = v_role_sec and revoked_at is null
    )
    and exists (
      select 1 from public.newsroom_staff_invitations where id = v_inv_id and status = 'accepted' and accepted_at is not null
    ),
    'Checked new invite confirmation + idempotent duplicate'
  );

  -- 6. P0-02: Auth conflict (different Auth UID or existing active/revoked staff) fails closed
  v_eic_err := false;
  begin
    perform public.newsroom_create_invitation('lr03-rep@healthtimes.test', 'Hijack', 'Managing Editor', null, null, null);
  exception when others then v_eic_err := true; end;

  -- Direct Auth sync trigger conflict (e.g., stale open invitation row vs existing historical revoked profile)
  insert into public.newsroom_staff_invitations (id, invited_email, display_name, invited_role_id, invited_by)
  values ('d5000000-0000-4000-8000-000000000099', 'lr03-rev-orphan@healthtimes.test', 'Revoked Hijack', v_role_me, v_owner_staff);

  v_err := false;
  begin
    insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
    values (v_hijack_uid, 'lr03-rev-orphan@healthtimes.test', now(), jsonb_build_object('newsroom_invitation_id', 'd5000000-0000-4000-8000-000000000099'));
  exception when others then v_err := true; v_msg := SQLERRM; end;

  insert into _t_lr03_results values (
    6,
    'P0-02: Existing profile invite & Auth sync conflict against revoked profile fail closed',
    v_eic_err and v_err and exists (select 1 from public.staff_profiles where id = v_rev_orphan_staff and status = 'revoked' and auth_user_id is null),
    coalesce(v_msg, 'unexpected hijack')
  );

  -- 7. P0-03: Accepted & expired invitations cannot cancel active or unrelated accounts
  perform set_config('request.jwt.claim.sub', v_owner_uid::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_owner_uid, 'session_id', 'lr03-sess-owner', 'role', 'authenticated')::text, true);

  v_err := false;
  begin
    perform public.newsroom_cancel_invitation(v_inv_id);
  exception when others then v_err := true; v_msg := SQLERRM; end;

  insert into public.newsroom_staff_invitations (id, invited_email, display_name, invited_role_id, invited_by, status, expires_at)
  values (v_expired_inv_id, 'lr03-expired@healthtimes.test', 'Expired', v_role_rep, v_owner_staff, 'sent', now() - interval '1 hour');

  v_owner_err := false;
  begin
    perform public.newsroom_cancel_invitation(v_expired_inv_id);
  exception when others then v_owner_err := true; end;

  insert into _t_lr03_results values (
    7,
    'P0-03: Accepted/expired invitations reject cancellation and leave accounts untouched',
    v_err and v_owner_err and exists (select 1 from public.staff_profiles where auth_user_id = v_new_invite_uid and status = 'active'),
    coalesce(v_msg, 'missing cancel denial')
  );

  -- 8. P1-03: Canonical WordPress author binding preserves existing ID and story attribution
  select count(*) into v_cnt_before from public.authors;
  perform public.newsroom_bind_staff_public_author(v_rep_staff, v_wp_author_2);
  select count(*) into v_cnt from public.authors;

  insert into _t_lr03_results values (
    8,
    'P1-03: Canonical WP author binding preserves author row and story attribution',
    v_cnt = v_cnt_before
    and exists (select 1 from public.staff_profiles where id = v_rep_staff and public_author_id = v_wp_author_2)
    and exists (select 1 from public.stories where id = v_story_id and author_id = v_wp_author_2),
    'Checked canonical author count unchanged (' || v_cnt::text || ')'
  );
end $$;

do $$
declare v_failures text;
begin
  select string_agg(step || ':' || name || ' -> ' || detail, '; ')
  into v_failures
  from _t_lr03_results
  where not ok;

  if v_failures is not null then
    raise exception 'HT-NR-R2 SQL test failures: %', v_failures;
  end if;
end $$;

select step, name, ok, detail from _t_lr03_results order by step;

rollback;
