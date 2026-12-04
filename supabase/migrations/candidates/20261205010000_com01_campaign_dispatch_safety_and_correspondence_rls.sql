-- G2 Candidate Migration: Atomic Newsletter Dispatch Claim, Live Eligibility Snapshot Verification,
-- Staged Provider Reconciliation, and Queue-Scoped Correspondence Identity Projection.
--
-- CANDIDATE ONLY: Held under supabase/migrations/candidates/ pending independent G2/DBA & security
-- review on Issue #152 and separate Owner staging deployment warrant. Never auto-replayed on staging.

begin;

create or replace function public.communications_claim_campaign_dispatch(
  p_campaign_id uuid,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_actor uuid := public.newsroom_current_staff_id_basic();
  v_campaign public.audience_campaigns%rowtype;
  v_existing_idem public.communication_idempotency_keys%rowtype;
  v_list_id text;
  v_eligible integer := 0;
  v_no_consent integer := 0;
  v_suppressed integer := 0;
  v_eligible_emails_csv text := '';
  v_snapshot_hash text;
  v_idem_key text;
  v_existing_key text;
begin
  if not public.newsroom_has_capability('marketing.send') then
    raise exception using errcode = '42501', message = 'marketing.send capability required';
  end if;

  if p_campaign_id is null then
    raise exception using errcode = '22023', message = 'Campaign UUID is required';
  end if;

  v_idem_key := left(
    coalesce(nullif(trim(coalesce(p_idempotency_key, '')), ''), 'campaign:' || p_campaign_id::text),
    200
  );

  select *
  into v_campaign
  from public.audience_campaigns
  where id = p_campaign_id
  for update;

  if v_campaign.id is null then
    raise exception using errcode = 'P0002', message = 'Campaign not found';
  end if;

  select *
  into v_existing_idem
  from public.communication_idempotency_keys
  where scope = 'campaign_dispatch'
    and key = v_idem_key;

  if v_existing_idem.id is not null and v_existing_idem.resource_id is distinct from p_campaign_id then
    raise exception using errcode = '23505', message = 'IDEMPOTENCY_KEY_CONFLICT';
  end if;

  select provider_segment_id
  into v_list_id
  from public.contact_segments
  where id = v_campaign.segment_id
    and provider = 'brevo'
    and sync_state = 'synced';

  if v_campaign.status = 'sent' then
    return jsonb_build_object(
      'outcome', 'already_sent',
      'campaign_id', v_campaign.id,
      'name', v_campaign.name,
      'purpose', v_campaign.purpose,
      'subject', v_campaign.subject,
      'html_content', v_campaign.html_content,
      'text_content', v_campaign.text_content,
      'brevo_list_id', v_list_id,
      'provider_campaign_id', v_campaign.provider_campaign_id,
      'idempotency_key', coalesce(v_campaign.metadata->>'dispatch_idempotency_key', v_idem_key),
      'snapshot_hash', v_campaign.metadata->>'dispatch_snapshot_hash',
      'snapshot_list_id', v_campaign.metadata->>'dispatch_snapshot_list_id',
      'provider_send_state', coalesce(v_campaign.metadata->>'provider_send_state', 'provider_accepted'),
      'eligible_count', coalesce(nullif(v_campaign.metadata->>'dispatch_eligible_count', '')::integer, 0),
      'no_consent_count', coalesce(nullif(v_campaign.metadata->>'dispatch_no_consent_count', '')::integer, 0),
      'suppressed_count', coalesce(nullif(v_campaign.metadata->>'dispatch_suppressed_count', '')::integer, 0)
    );
  end if;

  if v_campaign.status = 'sending' then
    v_existing_key := coalesce(v_campaign.metadata->>'dispatch_idempotency_key', '');
    if v_existing_key = v_idem_key and v_campaign.provider_campaign_id is not null then
      return jsonb_build_object(
        'outcome', 'in_progress',
        'campaign_id', v_campaign.id,
        'name', v_campaign.name,
        'purpose', v_campaign.purpose,
        'subject', v_campaign.subject,
        'html_content', v_campaign.html_content,
        'text_content', v_campaign.text_content,
        'brevo_list_id', v_list_id,
        'provider_campaign_id', v_campaign.provider_campaign_id,
        'idempotency_key', v_existing_key,
        'snapshot_hash', v_campaign.metadata->>'dispatch_snapshot_hash',
        'snapshot_list_id', v_campaign.metadata->>'dispatch_snapshot_list_id',
        'provider_send_state', coalesce(v_campaign.metadata->>'provider_send_state', 'provider_created'),
        'eligible_count', coalesce(nullif(v_campaign.metadata->>'dispatch_eligible_count', '')::integer, 0),
        'no_consent_count', coalesce(nullif(v_campaign.metadata->>'dispatch_no_consent_count', '')::integer, 0),
        'suppressed_count', coalesce(nullif(v_campaign.metadata->>'dispatch_suppressed_count', '')::integer, 0)
      );
    end if;

    -- Reject concurrent dispatch while an active worker holds the claim prior to provider_campaign_id creation,
    -- unless the prior pre-provider claim is abandoned (> 120 seconds) with the same idempotency key.
    if not (
      v_existing_key = v_idem_key
      and v_campaign.provider_campaign_id is null
      and coalesce((v_campaign.metadata->>'dispatch_claimed_at')::timestamptz, to_timestamp(0)) < now() - interval '120 seconds'
    ) then
      raise exception using errcode = '55P03', message = 'CAMPAIGN_DISPATCH_IN_PROGRESS';
    end if;
  end if;

  if v_campaign.status = 'failed' and v_campaign.provider_campaign_id is not null then
    v_existing_key := coalesce(nullif(v_campaign.metadata->>'dispatch_idempotency_key', ''), v_idem_key);
    if v_existing_key <> v_idem_key then
      raise exception using errcode = '55P03', message = 'CAMPAIGN_DISPATCH_RECONCILIATION_KEY_MISMATCH';
    end if;
    return jsonb_build_object(
      'outcome', 'failed_requires_reconciliation',
      'campaign_id', v_campaign.id,
      'name', v_campaign.name,
      'purpose', v_campaign.purpose,
      'subject', v_campaign.subject,
      'html_content', v_campaign.html_content,
      'text_content', v_campaign.text_content,
      'brevo_list_id', v_list_id,
      'provider_campaign_id', v_campaign.provider_campaign_id,
      'idempotency_key', v_existing_key,
      'snapshot_hash', v_campaign.metadata->>'dispatch_snapshot_hash',
      'snapshot_list_id', v_campaign.metadata->>'dispatch_snapshot_list_id',
      'provider_send_state', coalesce(v_campaign.metadata->>'provider_send_state', 'failed'),
      'eligible_count', coalesce(nullif(v_campaign.metadata->>'dispatch_eligible_count', '')::integer, 0),
      'no_consent_count', coalesce(nullif(v_campaign.metadata->>'dispatch_no_consent_count', '')::integer, 0),
      'suppressed_count', coalesce(nullif(v_campaign.metadata->>'dispatch_suppressed_count', '')::integer, 0)
    );
  end if;

  if v_campaign.status not in ('approved', 'failed')
     or v_campaign.approved_by is null
     or v_campaign.approved_at is null then
    raise exception using errcode = '42501', message = 'Human campaign approval required before marketing send';
  end if;

  if v_campaign.segment_id is null then
    raise exception using errcode = '22023', message = 'Campaign segment is missing';
  end if;

  delete from public.campaign_recipients where campaign_id = p_campaign_id;

  insert into public.campaign_recipients(campaign_id, contact_id, eligibility_status, metadata)
  select
    p_campaign_id,
    sm.contact_id,
    case
      when exists (
        select 1
        from public.communication_suppressions s
        join public.contact_profiles cp on cp.id = sm.contact_id
        where s.active
          and lower(s.email) = lower(cp.email)
          and s.channel = 'email'
          and s.scope in ('marketing', 'all')
      ) then 'suppressed'
      when public.communications_marketing_eligible(sm.contact_id, v_campaign.purpose) then 'eligible'
      else 'no_consent'
    end,
    jsonb_build_object('evaluated_at', now(), 'idempotency_key', v_idem_key)
  from public.contact_segment_members sm
  where sm.segment_id = v_campaign.segment_id;

  select
    count(*) filter (where cr.eligibility_status = 'eligible'),
    count(*) filter (where cr.eligibility_status = 'no_consent'),
    count(*) filter (where cr.eligibility_status = 'suppressed'),
    coalesce(
      string_agg(lower(trim(cp.email)), ',' order by lower(trim(cp.email)))
        filter (where cr.eligibility_status = 'eligible'),
      ''
    )
  into v_eligible, v_no_consent, v_suppressed, v_eligible_emails_csv
  from public.campaign_recipients cr
  join public.contact_profiles cp on cp.id = cr.contact_id
  where cr.campaign_id = p_campaign_id;

  if v_eligible = 0 then
    raise exception using errcode = '42501', message = 'Marketing send denied: no consented, unsuppressed recipients';
  end if;

  if v_list_id is null or trim(v_list_id) = '' then
    raise exception using errcode = '55000', message = 'Brevo segment synchronization is not ready';
  end if;

  v_snapshot_hash := encode(extensions.digest(convert_to(v_eligible_emails_csv, 'UTF8'), 'sha256'), 'hex');

  insert into public.communication_idempotency_keys(scope, key, resource_type, resource_id)
  values ('campaign_dispatch', v_idem_key, 'audience_campaign', p_campaign_id)
  on conflict (scope, key) do nothing;

  update public.audience_campaigns
  set status = 'sending',
      provider = 'brevo',
      metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
        'dispatch_idempotency_key', v_idem_key,
        'dispatch_snapshot_hash', v_snapshot_hash,
        'dispatch_eligible_count', v_eligible,
        'dispatch_no_consent_count', v_no_consent,
        'dispatch_suppressed_count', v_suppressed,
        'dispatch_claimed_at', now(),
        'provider_send_state', 'claimed',
        'provider_error', null
      ),
      updated_at = now()
  where id = p_campaign_id;

  insert into public.audit_logs(actor_staff_id, action, target_table, target_id, metadata)
  values (
    v_actor,
    'marketing.campaign.dispatch.claimed',
    'audience_campaigns',
    p_campaign_id,
    jsonb_build_object(
      'eligible', v_eligible,
      'no_consent', v_no_consent,
      'suppressed', v_suppressed,
      'segment_id', v_campaign.segment_id,
      'snapshot_hash', v_snapshot_hash,
      'idempotency_key', v_idem_key
    )
  );

  return jsonb_build_object(
    'outcome', 'claimed',
    'campaign_id', v_campaign.id,
    'name', v_campaign.name,
    'purpose', v_campaign.purpose,
    'subject', v_campaign.subject,
    'html_content', v_campaign.html_content,
    'text_content', v_campaign.text_content,
    'brevo_list_id', v_list_id,
    'provider_campaign_id', null,
    'idempotency_key', v_idem_key,
    'snapshot_hash', v_snapshot_hash,
    'snapshot_list_id', v_campaign.metadata->>'dispatch_snapshot_list_id',
    'provider_send_state', 'claimed',
    'eligible_count', v_eligible,
    'no_consent_count', v_no_consent,
    'suppressed_count', v_suppressed
  );
end;
$$;

create or replace function public.communications_get_campaign_dispatch_recipients(
  p_campaign_id uuid,
  p_expected_snapshot_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_campaign public.audience_campaigns%rowtype;
  v_list_id text;
  v_eligible_emails text[];
  v_excluded_emails text[];
  v_live_hash text;
begin
  select *
  into v_campaign
  from public.audience_campaigns
  where id = p_campaign_id
  for share;

  if v_campaign.id is null then
    raise exception using errcode = 'P0002', message = 'Campaign not found';
  end if;

  if v_campaign.status <> 'sending' then
    raise exception using errcode = '42501', message = 'Campaign dispatch claim is not active';
  end if;

  select provider_segment_id
  into v_list_id
  from public.contact_segments
  where id = v_campaign.segment_id
    and provider = 'brevo'
    and sync_state = 'synced';

  select
    coalesce(
      array_agg(lower(trim(cp.email)) order by lower(trim(cp.email)))
        filter (
          where cr.eligibility_status = 'eligible'
            and public.communications_marketing_eligible(cr.contact_id, v_campaign.purpose)
            and not exists (
              select 1
              from public.communication_suppressions s
              where s.active
                and lower(s.email) = lower(cp.email)
                and s.channel = 'email'
                and s.scope in ('marketing', 'all')
            )
        ),
      array[]::text[]
    ),
    coalesce(
      array_agg(distinct lower(trim(cp.email)) order by lower(trim(cp.email)))
        filter (
          where cr.eligibility_status <> 'eligible'
            or not public.communications_marketing_eligible(cr.contact_id, v_campaign.purpose)
            or exists (
              select 1
              from public.communication_suppressions s
              where s.active
                and lower(s.email) = lower(cp.email)
                and s.channel = 'email'
                and s.scope in ('marketing', 'all')
            )
        ),
      array[]::text[]
    )
  into v_eligible_emails, v_excluded_emails
  from public.campaign_recipients cr
  join public.contact_profiles cp on cp.id = cr.contact_id
  where cr.campaign_id = p_campaign_id;

  v_live_hash := encode(
    extensions.digest(convert_to(coalesce(array_to_string(v_eligible_emails, ','), ''), 'UTF8'), 'sha256'),
    'hex'
  );

  if coalesce(array_length(v_eligible_emails, 1), 0) = 0
     or p_expected_snapshot_hash is null
     or v_live_hash is distinct from p_expected_snapshot_hash then
    raise exception using errcode = '40001', message = 'ELIGIBILITY_DRIFT_DETECTED';
  end if;

  return jsonb_build_object(
    'campaign_id', v_campaign.id,
    'brevo_list_id', v_list_id,
    'snapshot_hash', v_live_hash,
    'eligible_emails', to_jsonb(v_eligible_emails),
    'excluded_emails', to_jsonb(v_excluded_emails)
  );
end;
$$;

create or replace function public.communications_record_campaign_dispatch_stage(
  p_campaign_id uuid,
  p_provider_campaign_id text,
  p_status text,
  p_provider_send_state text,
  p_snapshot_list_id text default null,
  p_error text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_campaign public.audience_campaigns%rowtype;
  v_next_provider_id text;
begin
  if p_status not in ('sending', 'sent', 'failed') then
    raise exception using errcode = '22023', message = 'Invalid campaign provider status';
  end if;
  if p_provider_send_state not in ('claimed', 'snapshot_synced', 'provider_created', 'provider_accepted', 'send_failed', 'failed') then
    raise exception using errcode = '22023', message = 'Invalid campaign provider send state';
  end if;

  select *
  into v_campaign
  from public.audience_campaigns
  where id = p_campaign_id
  for update;

  if v_campaign.id is null then
    raise exception using errcode = 'P0002', message = 'Campaign not found';
  end if;

  if v_campaign.status = 'sent' then
    return jsonb_build_object(
      'campaign_id', v_campaign.id,
      'status', v_campaign.status,
      'provider_campaign_id', v_campaign.provider_campaign_id,
      'provider_send_state', coalesce(v_campaign.metadata->>'provider_send_state', 'provider_accepted'),
      'monotonic_preserved', true
    );
  end if;

  v_next_provider_id := coalesce(
    nullif(trim(coalesce(p_provider_campaign_id, '')), ''),
    v_campaign.provider_campaign_id
  );

  update public.audience_campaigns
  set provider = 'brevo',
      provider_campaign_id = v_next_provider_id,
      status = p_status,
      sent_at = case when p_status = 'sent' then coalesce(sent_at, now()) else sent_at end,
      metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
        'provider_send_state', p_provider_send_state,
        'dispatch_snapshot_list_id', coalesce(nullif(trim(coalesce(p_snapshot_list_id, '')), ''), metadata->>'dispatch_snapshot_list_id'),
        'provider_error', p_error,
        'provider_result_at', now()
      ),
      updated_at = now()
  where id = p_campaign_id;

  return jsonb_build_object(
    'campaign_id', p_campaign_id,
    'status', p_status,
    'provider_campaign_id', v_next_provider_id,
    'provider_send_state', p_provider_send_state,
    'monotonic_preserved', false
  );
end;
$$;

create or replace function public.communications_list_authorized_threads(
  p_queue_key text default null,
  p_status text default null,
  p_limit integer default 50
)
returns table (
  id uuid,
  channel_id uuid,
  queue_key text,
  contact_id uuid,
  contact_email text,
  contact_name text,
  subject text,
  status text,
  priority text,
  assigned_staff_id uuid,
  linked_story_id uuid,
  last_message_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, auth
as $$
declare
  v_can_read_email boolean;
  v_bounded_limit integer;
begin
  if not public.newsroom_session_authorized()
     or not (
       public.newsroom_has_capability('communications.view')
       or public.newsroom_has_capability('communications.reply')
       or public.newsroom_has_capability('communications.assign')
       or public.newsroom_has_capability('communications.close')
     ) then
    raise exception using errcode = '42501', message = 'Communications capability required';
  end if;

  v_can_read_email := (
    public.newsroom_has_capability('communications.reply')
    or public.newsroom_has_capability('communications.manage_contacts')
    or public.newsroom_has_capability('communications.manage_consent')
  );
  v_bounded_limit := greatest(1, least(coalesce(p_limit, 50), 100));

  return query
  select
    t.id,
    t.channel_id,
    t.queue_key,
    t.contact_id,
    case
      when cp.email is null then null
      when v_can_read_email then lower(cp.email)
      else left(split_part(lower(cp.email), '@', 1), 1) || '***@' || split_part(lower(cp.email), '@', 2)
    end as contact_email,
    cp.display_name as contact_name,
    t.subject,
    t.status,
    t.priority,
    t.assigned_staff_id,
    t.linked_story_id,
    t.last_message_at,
    t.closed_at,
    t.created_at,
    t.updated_at
  from public.communication_threads t
  left join public.contact_profiles cp on cp.id = t.contact_id
  where public.communications_queue_allowed(t.queue_key)
    and (p_queue_key is null or p_queue_key = 'all' or t.queue_key = p_queue_key)
    and (p_status is null or p_status = 'all' or t.status = p_status)
  order by t.last_message_at desc
  limit v_bounded_limit;
end;
$$;

revoke execute on function public.communications_claim_campaign_dispatch(uuid, text) from public, anon, authenticated;
grant execute on function public.communications_claim_campaign_dispatch(uuid, text) to authenticated;

revoke execute on function public.communications_get_campaign_dispatch_recipients(uuid, text) from public, anon, authenticated;
grant execute on function public.communications_get_campaign_dispatch_recipients(uuid, text) to service_role;

revoke execute on function public.communications_record_campaign_dispatch_stage(uuid, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.communications_record_campaign_dispatch_stage(uuid, text, text, text, text, text) to service_role;

revoke execute on function public.communications_list_authorized_threads(text, text, integer) from public, anon, authenticated;
grant execute on function public.communications_list_authorized_threads(text, text, integer) to authenticated;

commit;

-- ROLLBACK SCRIPT (execute inside transaction if candidate migration needs reversal):
-- begin;
-- drop function if exists public.communications_list_authorized_threads(text, text, integer);
-- drop function if exists public.communications_record_campaign_dispatch_stage(uuid, text, text, text, text, text);
-- drop function if exists public.communications_get_campaign_dispatch_recipients(uuid, text);
-- drop function if exists public.communications_claim_campaign_dispatch(uuid, text);
-- commit;
