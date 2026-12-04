'use strict';

const crypto = require('crypto');

const COOKIE_ACCESS = 'htp_nr_access';
const COOKIE_CSRF = 'htp_nr_csrf';
const rateState = globalThis.__HTP_COM01_RATE__ || (globalThis.__HTP_COM01_RATE__ = new Map());

function config() {
  return {
    supabaseUrl: String(process.env.SUPABASE_URL || process.env.HEALTHTIMES_SUPABASE_URL || '').replace(/\/$/, ''),
    publishableKey: process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.HEALTHTIMES_SUPABASE_PUBLISHABLE_KEY || '',
    serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.HEALTHTIMES_SUPABASE_SERVICE_ROLE_KEY || '',
    resendApiKey: process.env.RESEND_API_KEY || '',
    resendFrom: process.env.COM01_RESEND_FROM || '',
    resendWebhookSecret: process.env.COM01_RESEND_WEBHOOK_SECRET || '',
    replyDomain: process.env.COM01_REPLY_DOMAIN || '',
    inboundSecret: process.env.COM01_INBOUND_WEBHOOK_SECRET || '',
    brevoApiKey: process.env.BREVO_API_KEY || '',
    brevoSenderEmail: process.env.COM01_BREVO_SENDER_EMAIL || '',
    brevoSenderName: process.env.COM01_BREVO_SENDER_NAME || 'HealthTimes',
    brevoSnapshotFolderId: process.env.COM01_BREVO_SNAPSHOT_FOLDER_ID || '',
    brevoWebhookToken: process.env.COM01_BREVO_WEBHOOK_TOKEN || '',
    brevoListNewsletter: process.env.COM01_BREVO_LIST_NEWSLETTER || '',
    brevoListBreaking: process.env.COM01_BREVO_LIST_BREAKING_NEWS || '',
    brevoListMarketing: process.env.COM01_BREVO_LIST_MARKETING || ''
  };
}

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, private');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.end(JSON.stringify(body));
}

function parseCookies(req) {
  const out = {};
  String(req.headers.cookie || '').split(';').forEach(part => {
    const i = part.indexOf('=');
    if (i < 0) return;
    const key = decodeURIComponent(part.slice(0, i).trim());
    const value = decodeURIComponent(part.slice(i + 1).trim());
    if (key) out[key] = value;
  });
  return out;
}

function expectedHost(req) {
  return String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
}

function isLoopbackHost(host) {
  const name = String(host || '').split(':')[0].toLowerCase();
  return name === 'localhost' || name === '127.0.0.1' || name === '[::1]';
}

function sameOrigin(req, { requireOriginHeader = false } = {}) {
  const origin = String(req.headers.origin || '').trim();
  if (!origin) return !requireOriginHeader;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = expectedHost(req);
    if (!host || parsed.host.toLowerCase() !== host) return false;
    if (parsed.origin !== origin) return false;
    const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
    const expectedProtocol = forwardedProto === 'http' || forwardedProto === 'https'
      ? forwardedProto + ':'
      : (isLoopbackHost(host) ? parsed.protocol : 'https:');
    if (!isLoopbackHost(host) && parsed.protocol !== 'https:') return false;
    if (forwardedProto && parsed.protocol !== expectedProtocol) return false;
    return true;
  } catch {
    return false;
  }
}

function timingSafeString(a, b) {
  const left = Buffer.from(String(a || ''));
  const right = Buffer.from(String(b || ''));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function requireCsrf(req) {
  if (!sameOrigin(req, { requireOriginHeader: true })) return false;
  const cookies = parseCookies(req);
  const cookieCsrf = String(cookies[COOKIE_CSRF] || '').trim();
  const headerCsrf = String(req.headers['x-htp-csrf'] || '').trim();
  if (cookieCsrf.length < 16 || headerCsrf.length < 16) return false;
  return timingSafeString(cookieCsrf, headerCsrf);
}

function clientIp(req) {
  return String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim().slice(0, 80);
}

function rateLimit(req, action) {
  const spec = {
    signup: [20, 60 * 60_000],
    reply: [60, 60_000],
    sendCampaign: [20, 60 * 60_000],
    inbound: [180, 60_000],
    resendWebhook: [300, 60_000],
    brevoWebhook: [300, 60_000]
  }[action];
  if (!spec) return true;
  const [limit, windowMs] = spec;
  const now = Date.now();
  const key = clientIp(req) + ':' + action;
  const state = rateState.get(key);
  if (!state || now - state.started > windowMs) {
    rateState.set(key, { started: now, count: 1 });
    return true;
  }
  state.count += 1;
  return state.count <= limit;
}

async function readRawBody(req) {
  if (Buffer.isBuffer(req.body)) return { raw: req.body.toString('utf8'), exact: true };
  if (typeof req.body === 'string') return { raw: req.body, exact: true };
  if (req.body && typeof req.body === 'object') return { raw: JSON.stringify(req.body), exact: false };
  const chunks = [];
  for await (const chunk of req) chunks.push(Buffer.from(chunk));
  return { raw: Buffer.concat(chunks).toString('utf8'), exact: true };
}

function parseJson(raw) {
  try {
    const parsed = JSON.parse(raw || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return null;
  }
}

async function supabaseRequest(path, { method = 'GET', token, service = false, body } = {}) {
  const c = config();
  if (!c.supabaseUrl || !c.publishableKey) {
    const error = new Error('HealthTimes staging backend is not configured.');
    error.status = 503;
    throw error;
  }
  const key = service ? c.serviceKey : c.publishableKey;
  if (!key) {
    const error = new Error(service ? 'Server-only staging credential is not configured.' : 'Staging publishable credential is not configured.');
    error.status = 503;
    throw error;
  }
  const headers = { apikey: key };
  headers.Authorization = 'Bearer ' + (service ? key : token || key);
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(c.supabaseUrl + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual'
  });
  const raw = await response.text();
  let data = null;
  if (raw) {
    try { data = JSON.parse(raw); } catch { data = raw; }
  }
  if (!response.ok) {
    const error = new Error(
      (data && typeof data === 'object' && (data.message || data.error_description || data.error || data.msg)) ||
      ('Backend request failed (' + response.status + ')')
    );
    error.status = response.status;
    error.backend = data;
    throw error;
  }
  return data;
}

async function rpc(name, args, { token, service = false } = {}) {
  return supabaseRequest('/rest/v1/rpc/' + encodeURIComponent(name), {
    method: 'POST',
    token,
    service,
    body: args || {}
  });
}

function extractBearerAuthToken(req) {
  const match = String(req.headers.authorization || '').match(/^Bearer\s+([A-Za-z0-9._-]+)$/i);
  return match ? match[1] : '';
}

function isBearerClientOptIn(req) {
  return String(req.headers['x-htp-client'] || '') === 'newsroom-bearer-v1';
}

async function requireStaffToken(req) {
  const bearerOptIn = isBearerClientOptIn(req);
  if (bearerOptIn && req.method === 'POST' && !sameOrigin(req, { requireOriginHeader: true })) {
    const error = new Error('Origin check failed.');
    error.status = 403;
    throw error;
  }
  const bearerToken = extractBearerAuthToken(req);
  const cookieToken = parseCookies(req)[COOKIE_ACCESS];
  const token = bearerOptIn ? bearerToken : (cookieToken || (req.method === 'GET' ? bearerToken : ''));
  if (!token) {
    const error = new Error('Authentication required.');
    error.status = 401;
    throw error;
  }
  await supabaseRequest('/auth/v1/user', { token });
  await rpc('newsroom_current_context', {}, { token });
  return token;
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function verifyHmac(raw, secret, supplied) {
  if (!secret || !supplied) return false;
  const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(raw).digest('hex');
  return timingSafeString(expected, supplied);
}

function verifyResendWebhook(raw, req, secret) {
  if (!secret) return { ok: false, reason: 'resend_webhook_secret_unconfigured' };
  const id = String(req.headers['svix-id'] || '');
  const timestamp = String(req.headers['svix-timestamp'] || '');
  const signatureHeader = String(req.headers['svix-signature'] || '');
  if (!id || !timestamp || !signatureHeader) return { ok: false, reason: 'missing_svix_headers' };

  const timestampNumber = Number(timestamp);
  if (!Number.isFinite(timestampNumber) || Math.abs(Date.now() / 1000 - timestampNumber) > 300) {
    return { ok: false, reason: 'stale_svix_timestamp' };
  }

  let key;
  try {
    const encoded = secret.startsWith('whsec_') ? secret.slice(6) : secret;
    key = Buffer.from(encoded, 'base64');
  } catch {
    return { ok: false, reason: 'invalid_webhook_secret' };
  }

  const signed = [id, timestamp, raw].join('.');
  const expected = crypto.createHmac('sha256', key).update(signed).digest('base64');
  const candidates = signatureHeader.split(/\s+/).map(value => {
    const parts = value.split(',');
    return parts[0] === 'v1' ? parts[1] : '';
  }).filter(Boolean);

  return {
    ok: candidates.some(candidate => timingSafeString(expected, candidate)),
    reason: 'signature_mismatch',
    id
  };
}

function extractEmails(value) {
  const list = Array.isArray(value) ? value : [value];
  return list.flatMap(item => String(item || '').split(','))
    .map(item => {
      const match = item.match(/<([^<>]+@[^<>]+)>/);
      return (match ? match[1] : item).trim().toLowerCase();
    })
    .filter(item => item.includes('@'));
}

function extractReplyToken(value) {
  for (const address of extractEmails(value)) {
    const match = address.match(/^reply\+([0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})@/i);
    if (match) return match[1].toLowerCase();
  }
  return null;
}

function queueFromRecipient(value) {
  const allowed = new Set(['newsroom','tips','corrections','advertising','subscriptions','support','privacy','press']);
  for (const address of extractEmails(value)) {
    const local = address.split('@')[0].toLowerCase();
    if (allowed.has(local)) return local;
  }
  return null;
}

async function recordSendFailure(messageId, reason) {
  try {
    await rpc('communications_record_send_result', {
      p_message_id: messageId,
      p_provider_message_id: null,
      p_status: 'failed',
      p_error: String(reason || 'provider unavailable').slice(0, 1000)
    }, { service: true });
  } catch {}
}

async function sendResendReply(prepared) {
  const c = config();
  if (!c.resendApiKey || !c.resendFrom || !c.replyDomain) {
    const missing = [
      !c.resendApiKey && 'RESEND_API_KEY',
      !c.resendFrom && 'COM01_RESEND_FROM',
      !c.replyDomain && 'COM01_REPLY_DOMAIN'
    ].filter(Boolean).join(',');
    await recordSendFailure(prepared.message_id, 'Resend staging configuration missing: ' + missing);
    const error = new Error('Resend staging is not configured: ' + missing);
    error.status = 503;
    throw error;
  }

  const payload = {
    from: c.resendFrom,
    to: [prepared.to_email],
    subject: prepared.subject,
    text: prepared.body_text,
    reply_to: 'reply+' + prepared.reply_token + '@' + c.replyDomain,
    headers: {
      'X-HealthTimes-Thread': prepared.thread_id
    }
  };

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + c.resendApiKey,
      'Content-Type': 'application/json',
      'Idempotency-Key': 'com01-' + prepared.message_id
    },
    body: JSON.stringify(payload)
  });
  const raw = await response.text();
  let data = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch { data = { error: raw }; }

  if (!response.ok || !data.id) {
    const reason = data.message || data.error || ('Resend HTTP ' + response.status);
    await recordSendFailure(prepared.message_id, reason);
    const error = new Error('Transactional provider send failed.');
    error.status = 502;
    error.provider = reason;
    throw error;
  }

  await rpc('communications_record_send_result', {
    p_message_id: prepared.message_id,
    p_provider_message_id: data.id,
    p_status: 'sent',
    p_error: null
  }, { service: true });

  return { provider: 'resend', providerMessageId: data.id };
}

function brevoListForPurpose(purpose) {
  const c = config();
  const raw =
    purpose === 'NEWSLETTER' ? c.brevoListNewsletter :
    purpose === 'BREAKING_NEWS' ? c.brevoListBreaking :
    purpose === 'MARKETING' ? c.brevoListMarketing : '';
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : null;
}

async function syncBrevoContact(email, purpose, contactId) {
  const c = config();
  if (!c.brevoApiKey) {
    await rpc('communications_mark_consent_sync', {
      p_contact_id: contactId,
      p_purpose: purpose,
      p_state: 'failed',
      p_error: 'BREVO_API_KEY is not configured for HealthTimes staging.'
    }, { service: true });
    return { ok: false, reason: 'brevo_api_key_unconfigured' };
  }

  const listId = brevoListForPurpose(purpose);
  const body = { email, updateEnabled: true, getId: true };
  if (listId) body.listIds = [listId];

  const response = await fetch('https://api.brevo.com/v3/contacts', {
    method: 'POST',
    headers: {
      'api-key': c.brevoApiKey,
      'Content-Type': 'application/json',
      accept: 'application/json'
    },
    body: JSON.stringify(body)
  });
  const raw = await response.text();
  let data = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch { data = { raw }; }

  if (!response.ok) {
    const reason = data.message || data.code || ('Brevo HTTP ' + response.status);
    await rpc('communications_mark_consent_sync', {
      p_contact_id: contactId,
      p_purpose: purpose,
      p_state: 'failed',
      p_error: String(reason).slice(0, 1000)
    }, { service: true });
    return { ok: false, reason: 'brevo_sync_failed' };
  }

  await rpc('communications_mark_consent_sync', {
    p_contact_id: contactId,
    p_purpose: purpose,
    p_state: 'synced',
    p_error: null
  }, { service: true });
  return { ok: true, provider: 'brevo', providerContactId: data.id || null, listId };
}

function escapeHtmlText(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function backendSqlCode(error) {
  return String((error && error.backend && typeof error.backend === 'object' && (error.backend.code || error.backend.sqlstate)) || '');
}

function isStaleDispatchFenceError(error) {
  const msg = String((error && error.message) || '') + ' ' + String((error && error.backend && error.backend.message) || '');
  return msg.includes('STALE_DISPATCH_FENCE');
}

function createStaleFenceError() {
  const error = new Error('Campaign dispatch fencing token or lease is stale; aborting without calling provider.');
  error.status = 409;
  error.staleFence = true;
  return error;
}

async function recordCampaignDispatchStage(
  campaignId,
  providerCampaignId,
  status,
  providerSendState,
  snapshotListId,
  errorMessage,
  fencingToken
) {
  const parsedFence = Number(fencingToken);
  if (!Number.isSafeInteger(parsedFence) || parsedFence <= 0) {
    throw createStaleFenceError();
  }
  try {
    return await rpc('communications_record_campaign_dispatch_stage', {
      p_campaign_id: campaignId,
      p_provider_campaign_id: providerCampaignId || null,
      p_status: status,
      p_provider_send_state: providerSendState,
      p_fencing_token: parsedFence,
      p_snapshot_list_id: snapshotListId ? String(snapshotListId) : null,
      p_error: errorMessage ? String(errorMessage).slice(0, 1000) : null
    }, { service: true });
  } catch (err) {
    if (isStaleDispatchFenceError(err)) throw createStaleFenceError();
    throw err;
  }
}

async function brevoJsonRequest(url, { method = 'GET', apiKey, body } = {}) {
  const headers = {
    'api-key': apiKey,
    accept: 'application/json'
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const raw = await response.text();
  let data = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch { data = { raw }; }
  return { ok: response.ok, status: response.status, data };
}

function normalizeEmailList(values) {
  const seen = new Set();
  const out = [];
  for (const raw of Array.isArray(values) ? values : []) {
    const email = String(raw || '').trim().toLowerCase();
    if (email && email.includes('@') && !seen.has(email)) {
      seen.add(email);
      out.push(email);
    }
  }
  return out.sort();
}

async function fetchBrevoListEmails(listId, apiKey, options = {}) {
  const limit = Math.max(1, Math.min(Number(options.pageLimit || 500) || 500, 500));
  const maxPages = Math.max(1, Math.floor(Number(options.maxPages || 100) || 100));
  const collected = [];
  const seen = new Set();
  let expectedTotal = null;
  let offset = 0;

  for (let page = 0; page < maxPages; page += 1) {
    const res = await brevoJsonRequest(
      'https://api.brevo.com/v3/contacts/lists/' + encodeURIComponent(String(listId)) + '/contacts?limit=' + limit + '&offset=' + offset,
      { method: 'GET', apiKey }
    );
    if (!res.ok) {
      const error = new Error('Brevo snapshot list verification failed (HTTP ' + res.status + ').');
      error.status = 502;
      throw error;
    }

    if (!res.data || typeof res.data !== 'object' || !Array.isArray(res.data.contacts)) {
      const error = new Error('Brevo snapshot list verification returned malformed contacts payload.');
      error.status = 502;
      error.code = 'SNAPSHOT_LIST_INCOMPLETE_PAGINATION';
      throw error;
    }

    const rawCount = res.data.count;
    const total = Number(rawCount);
    if (rawCount === undefined || rawCount === null || !Number.isInteger(total) || total < 0) {
      const error = new Error('Brevo snapshot list verification requires a valid integer contact count.');
      error.status = 502;
      error.code = 'SNAPSHOT_LIST_INCOMPLETE_PAGINATION';
      throw error;
    }

    if (expectedTotal === null) {
      expectedTotal = total;
      if (expectedTotal > maxPages * limit) {
        const error = new Error('Brevo snapshot list size (' + expectedTotal + ') exceeds fail-closed verification bound (' + (maxPages * limit) + ').');
        error.status = 409;
        error.code = 'SNAPSHOT_LIST_EXCEEDS_VERIFICATION_BOUND';
        throw error;
      }
    } else if (total !== expectedTotal) {
      const error = new Error('Brevo snapshot list contact count changed mid-verification.');
      error.status = 502;
      error.code = 'SNAPSHOT_LIST_INCOMPLETE_PAGINATION';
      throw error;
    }

    const batch = res.data.contacts;
    if (batch.length > limit) {
      const error = new Error('Brevo snapshot list page exceeded requested page limit.');
      error.status = 502;
      error.code = 'SNAPSHOT_LIST_INCOMPLETE_PAGINATION';
      throw error;
    }
    if (batch.length === 0 && collected.length < expectedTotal) {
      const error = new Error('Brevo snapshot list pagination terminated before reaching reported count.');
      error.status = 502;
      error.code = 'SNAPSHOT_LIST_INCOMPLETE_PAGINATION';
      throw error;
    }

    for (const contact of batch) {
      const email = String(contact && contact.email ? contact.email : '').trim().toLowerCase();
      if (!email || !email.includes('@')) {
        const error = new Error('Brevo snapshot list contained an invalid recipient email.');
        error.status = 502;
        error.code = 'SNAPSHOT_LIST_INCOMPLETE_PAGINATION';
        throw error;
      }
      if (seen.has(email)) {
        const error = new Error('Brevo snapshot list pagination returned duplicate recipient email.');
        error.status = 409;
        error.code = 'SNAPSHOT_LIST_DUPLICATE_RECIPIENT';
        throw error;
      }
      seen.add(email);
      collected.push(email);
    }

    if (collected.length >= expectedTotal) break;
    offset += batch.length;
  }

  if (expectedTotal === null || collected.length !== expectedTotal) {
    const error = new Error('Brevo snapshot list verification count mismatch or pagination exhausted.');
    error.status = 409;
    error.code = 'SNAPSHOT_LIST_COUNT_MISMATCH';
    throw error;
  }

  return collected.sort();
}

async function verifyLiveEligibilityAndSnapshotMembership({
  campaignId,
  snapshotHash,
  snapshotListId,
  apiKey,
  fencingToken,
  providerCampaignId = null,
  requireSnapshotListCheck = true
}) {
  const parsedFence = Number(fencingToken);
  if (!Number.isSafeInteger(parsedFence) || parsedFence <= 0) {
    throw createStaleFenceError();
  }

  let recipientSnapshot;
  try {
    recipientSnapshot = await rpc('communications_get_campaign_dispatch_recipients', {
      p_campaign_id: campaignId,
      p_expected_snapshot_hash: snapshotHash,
      p_fencing_token: parsedFence
    }, { service: true });
  } catch (err) {
    if (isStaleDispatchFenceError(err)) {
      throw createStaleFenceError();
    }
    const code = backendSqlCode(err);
    const msg = String((err && err.message) || '');
    if (code === '40001' || msg.includes('ELIGIBILITY_DRIFT_DETECTED')) {
      await recordCampaignDispatchStage(
        campaignId,
        providerCampaignId,
        'failed',
        'aborted_consent_drift',
        snapshotListId ? String(snapshotListId) : null,
        'CONSENT_OR_SUPPRESSION_DRIFT',
        parsedFence
      ).catch(() => {});
      const driftError = new Error('Canonical consent or suppression changed before dispatch; send aborted.');
      driftError.status = 409;
      driftError.consentDriftAborted = true;
      throw driftError;
    }
    await recordCampaignDispatchStage(
      campaignId,
      providerCampaignId,
      'failed',
      'failed',
      snapshotListId ? String(snapshotListId) : null,
      msg || 'RECIPIENT_VERIFICATION_FAILED',
      parsedFence
    ).catch(() => {});
    throw err;
  }

  const eligibleEmails = normalizeEmailList(recipientSnapshot && recipientSnapshot.eligible_emails);
  const excludedEmails = normalizeEmailList(recipientSnapshot && recipientSnapshot.excluded_emails);
  const excludedSet = new Set(excludedEmails);
  if (eligibleEmails.length === 0) {
    await recordCampaignDispatchStage(
      campaignId,
      providerCampaignId,
      'failed',
      'aborted_consent_drift',
      snapshotListId ? String(snapshotListId) : null,
      'NO_ELIGIBLE_RECIPIENTS',
      parsedFence
    ).catch(() => {});
    const error = new Error('Marketing send denied: no consented, unsuppressed recipients.');
    error.status = 403;
    throw error;
  }

  if (requireSnapshotListCheck) {
    let verifiedEmails;
    try {
      verifiedEmails = await fetchBrevoListEmails(snapshotListId, apiKey);
    } catch (verifyErr) {
      await recordCampaignDispatchStage(
        campaignId,
        providerCampaignId,
        'failed',
        providerCampaignId ? 'send_failed' : 'failed',
        String(snapshotListId),
        verifyErr.code || verifyErr.message || 'SNAPSHOT_LIST_VERIFICATION_FAILED',
        parsedFence
      ).catch(() => {});
      throw verifyErr;
    }
    const exactMatch =
      verifiedEmails.length === eligibleEmails.length &&
      verifiedEmails.every((email, index) => email === eligibleEmails[index] && !excludedSet.has(email));
    if (!exactMatch) {
      await recordCampaignDispatchStage(
        campaignId,
        providerCampaignId,
        'failed',
        'aborted_consent_drift',
        String(snapshotListId),
        'RECIPIENT_SET_MISMATCH',
        parsedFence
      ).catch(() => {});
      const error = new Error('Brevo snapshot list verification failed; unexpected or ineligible recipient detected.');
      error.status = 409;
      throw error;
    }
  }

  return { eligibleEmails, excludedEmails };
}

async function commitCampaignSendIntent({
  campaignId,
  providerCampaignId,
  snapshotHash,
  snapshotListId,
  fencingToken
}) {
  const parsedFence = Number(fencingToken);
  if (!Number.isSafeInteger(parsedFence) || parsedFence <= 0) {
    throw createStaleFenceError();
  }

  try {
    return await rpc('communications_commit_campaign_send_intent', {
      p_campaign_id: campaignId,
      p_provider_campaign_id: String(providerCampaignId || ''),
      p_expected_snapshot_hash: snapshotHash,
      p_snapshot_list_id: String(snapshotListId || ''),
      p_fencing_token: parsedFence
    }, { service: true });
  } catch (err) {
    if (isStaleDispatchFenceError(err)) {
      throw createStaleFenceError();
    }
    const msg = String((err && err.message) || '') + ' ' + String((err && err.backend && err.backend.message) || '');
    if (msg.includes('SEND_INTENT_ALREADY_RECORDED')) {
      const error = new Error('Irreversible Brevo send intent was already recorded for this campaign; automatic resend is blocked and manual reconciliation is required.');
      error.status = 409;
      error.reconciliationRequired = true;
      error.manualReviewRequired = true;
      error.sendIntentRecorded = true;
      error.providerCampaignId = String(providerCampaignId || '');
      throw error;
    }
    if (msg.includes('ELIGIBILITY_DRIFT_DETECTED')) {
      await recordCampaignDispatchStage(
        campaignId,
        providerCampaignId,
        'failed',
        'aborted_consent_drift',
        snapshotListId ? String(snapshotListId) : null,
        'CONSENT_OR_SUPPRESSION_DRIFT',
        parsedFence
      ).catch(() => {});
      const driftError = new Error('Canonical consent or suppression changed before dispatch; send aborted.');
      driftError.status = 409;
      driftError.consentDriftAborted = true;
      throw driftError;
    }
    if (msg.includes('PROVIDER_CAMPAIGN_IDENTITY_MISMATCH') || msg.includes('SNAPSHOT_LIST_IDENTITY_MISMATCH')) {
      const mismatchError = new Error('Campaign provider or snapshot identity mismatch before send intent; aborting.');
      mismatchError.status = 409;
      mismatchError.reconciliationRequired = true;
      mismatchError.manualReviewRequired = true;
      throw mismatchError;
    }
    throw err;
  }
}

async function sendBrevoCampaignNow(providerCampaignId, apiKey) {
  let sendRes;
  try {
    sendRes = await brevoJsonRequest(
      'https://api.brevo.com/v3/emailCampaigns/' + encodeURIComponent(String(providerCampaignId)) + '/sendNow',
      { method: 'POST', apiKey }
    );
  } catch (transportErr) {
    const reason = String((transportErr && transportErr.message) || 'BREVO_SEND_NOW_TRANSPORT_ERROR');
    const error = new Error('Brevo campaign sendNow outcome is uncertain after transport error; manual provider reconciliation is required without resending.');
    error.status = 503;
    error.outcomeUncertain = true;
    error.reconciliationRequired = true;
    error.manualReviewRequired = true;
    error.sendIntentRecorded = true;
    error.provider = reason;
    throw error;
  }

  if (!sendRes.ok) {
    const reason = (sendRes.data && (sendRes.data.message || sendRes.data.code)) || ('Brevo sendNow HTTP ' + sendRes.status);
    const uncertain = sendRes.status >= 500 || sendRes.status === 408 || sendRes.status === 429;
    const error = new Error(
      uncertain
        ? 'Brevo sendNow outcome is uncertain (HTTP ' + sendRes.status + '); manual provider reconciliation is required without automatic resend.'
        : 'Brevo rejected sendNow after send intent was recorded; manual reconciliation is required.'
    );
    error.status = uncertain ? 503 : 502;
    error.outcomeUncertain = true;
    error.reconciliationRequired = true;
    error.manualReviewRequired = true;
    error.sendIntentRecorded = true;
    error.provider = reason;
    throw error;
  }
}

async function reconcileExistingBrevoCampaign(claimed) {
  const c = config();
  const campaignId = String(claimed.campaign_id);
  const providerCampaignId = String(claimed.provider_campaign_id || '').trim();
  const baseResponse = {
    campaignId,
    provider: 'brevo',
    providerCampaignId,
    snapshotListId: claimed.snapshot_list_id ? String(claimed.snapshot_list_id) : undefined,
    snapshotHash: claimed.snapshot_hash || undefined,
    idempotencyKey: claimed.idempotency_key || ('campaign:' + campaignId),
    eligibleCount: Number(claimed.eligible_count || 0),
    noConsentCount: Number(claimed.no_consent_count || 0),
    suppressedCount: Number(claimed.suppressed_count || 0)
  };

  if (claimed.outcome === 'already_sent') {
    return {
      ...baseResponse,
      status: 'sent',
      deliveryState: 'provider-accepted',
      idempotentReplay: true
    };
  }

  if (claimed.outcome === 'manual_reconciliation_required') {
    const error = new Error('Previous Brevo campaign creation ended in an uncertain state; manual provider reconciliation is required before retrying dispatch.');
    error.status = 409;
    error.reconciliationRequired = true;
    error.manualReviewRequired = true;
    error.idempotencyKey = baseResponse.idempotencyKey;
    if (providerCampaignId) error.providerCampaignId = providerCampaignId;
    throw error;
  }

  const fencingToken = Number(claimed.fencing_token);
  if (!providerCampaignId || !Number.isSafeInteger(fencingToken) || fencingToken <= 0) {
    const error = new Error('Campaign dispatch claim is invalid or stale.');
    error.status = 409;
    throw error;
  }

  if (!c.brevoApiKey) {
    const error = new Error('Brevo campaign reconciliation requires BREVO_API_KEY.');
    error.status = 503;
    throw error;
  }

  const readOnlyReconciliation =
    claimed.outcome === 'reconcile_readonly' ||
    Boolean(claimed.send_intent_recorded) ||
    claimed.allow_send_now === false;

  const remote = await brevoJsonRequest(
    'https://api.brevo.com/v3/emailCampaigns/' + encodeURIComponent(providerCampaignId),
    { method: 'GET', apiKey: c.brevoApiKey }
  );
  if (!remote.ok) {
    if (readOnlyReconciliation) {
      await recordCampaignDispatchStage(
        campaignId,
        providerCampaignId,
        'failed',
        'manual_reconciliation_required',
        claimed.snapshot_list_id || null,
        'READONLY_RECONCILE_INSPECT_HTTP_' + remote.status,
        fencingToken
      ).catch(() => {});
    }
    const error = new Error('Unable to inspect existing Brevo campaign state.');
    error.status = 502;
    error.reconciliationRequired = true;
    if (readOnlyReconciliation) {
      error.manualReviewRequired = true;
      error.sendIntentRecorded = true;
    }
    error.providerCampaignId = providerCampaignId;
    error.idempotencyKey = baseResponse.idempotencyKey;
    throw error;
  }

  const remoteStatus = String(remote.data && remote.data.status ? remote.data.status : '').toLowerCase();
  if (['sent', 'queued', 'inprocess', 'in_process'].includes(remoteStatus)) {
    try {
      await recordCampaignDispatchStage(campaignId, providerCampaignId, 'sent', 'provider_accepted', claimed.snapshot_list_id || null, null, fencingToken);
    } catch (err) {
      if (isStaleDispatchFenceError(err) || err.staleFence) throw createStaleFenceError();
      const error = new Error('Brevo accepted dispatch but local ledger recording failed; retry with the same idempotencyKey to reconcile without resending.');
      error.status = 503;
      error.reconciliationRequired = true;
      error.providerAccepted = true;
      error.sendIntentRecorded = true;
      error.providerCampaignId = providerCampaignId;
      error.idempotencyKey = baseResponse.idempotencyKey;
      throw error;
    }
    return {
      ...baseResponse,
      status: 'sent',
      deliveryState: 'provider-accepted',
      reconciled: true
    };
  }

  // R4-01/R4-02/R4-03: If send intent was already recorded, remote 'draft' (or any non-accepted status)
  // never proves sendNow was absent from Brevo's async queue. Hold in manual reconciliation; NEVER re-sendNow.
  if (readOnlyReconciliation) {
    await recordCampaignDispatchStage(
      campaignId,
      providerCampaignId,
      'failed',
      'manual_reconciliation_required',
      claimed.snapshot_list_id || null,
      'SEND_INTENT_RECORDED_REMOTE_STATE_' + String(remoteStatus || 'unknown').toUpperCase(),
      fencingToken
    ).catch(() => {});
    const error = new Error('Send intent was already recorded and Brevo does not yet confirm acceptance (remote status: ' + (remoteStatus || 'unknown') + '); automatic resend is blocked pending manual reconciliation.');
    error.status = 409;
    error.reconciliationRequired = true;
    error.manualReviewRequired = true;
    error.sendIntentRecorded = true;
    error.outcomeUncertain = true;
    error.providerCampaignId = providerCampaignId;
    error.idempotencyKey = baseResponse.idempotencyKey;
    throw error;
  }

  if (remoteStatus === 'draft') {
    const expectedListId = Number(claimed.snapshot_list_id);
    const remoteListIds = Array.isArray(remote.data?.recipients?.listIds)
      ? remote.data.recipients.listIds.map(Number)
      : [];
    if (!Number.isInteger(expectedListId) || expectedListId <= 0 || remoteListIds.length !== 1 || remoteListIds[0] !== expectedListId) {
      await recordCampaignDispatchStage(campaignId, providerCampaignId, 'failed', 'failed', claimed.snapshot_list_id || null, 'REMOTE_RECIPIENT_LIST_MISMATCH', fencingToken).catch(() => {});
      const error = new Error('Existing Brevo draft campaign list binding does not match snapshot.');
      error.status = 409;
      throw error;
    }

    await verifyLiveEligibilityAndSnapshotMembership({
      campaignId,
      snapshotHash: claimed.snapshot_hash,
      snapshotListId: expectedListId,
      apiKey: c.brevoApiKey,
      fencingToken,
      providerCampaignId,
      requireSnapshotListCheck: true
    });

    await commitCampaignSendIntent({
      campaignId,
      providerCampaignId,
      snapshotHash: claimed.snapshot_hash,
      snapshotListId: expectedListId,
      fencingToken
    });

    try {
      await sendBrevoCampaignNow(providerCampaignId, c.brevoApiKey);
    } catch (err) {
      await recordCampaignDispatchStage(
        campaignId,
        providerCampaignId,
        'failed',
        'manual_reconciliation_required',
        String(expectedListId),
        'SEND_OUTCOME_UNCERTAIN: ' + String(err.provider || err.message),
        fencingToken
      ).catch(() => {});
      err.reconciliationRequired = true;
      err.manualReviewRequired = true;
      err.sendIntentRecorded = true;
      err.providerCampaignId = providerCampaignId;
      err.idempotencyKey = baseResponse.idempotencyKey;
      throw err;
    }

    try {
      await recordCampaignDispatchStage(campaignId, providerCampaignId, 'sent', 'provider_accepted', String(expectedListId), null, fencingToken);
    } catch (err) {
      if (isStaleDispatchFenceError(err) || err.staleFence) throw createStaleFenceError();
      const error = new Error('Brevo accepted dispatch but local ledger recording failed; retry with the same idempotencyKey to reconcile without resending.');
      error.status = 503;
      error.reconciliationRequired = true;
      error.providerAccepted = true;
      error.sendIntentRecorded = true;
      error.providerCampaignId = providerCampaignId;
      error.idempotencyKey = baseResponse.idempotencyKey;
      throw error;
    }

    return {
      ...baseResponse,
      status: 'sent',
      deliveryState: 'provider-accepted',
      reconciled: true
    };
  }

  const error = new Error('Existing Brevo campaign is in unexpected state: ' + (remoteStatus || 'unknown'));
  error.status = 409;
  error.reconciliationRequired = true;
  error.providerCampaignId = providerCampaignId;
  throw error;
}

async function sendBrevoCampaign(claimed) {
  if (claimed && claimed.outcome && claimed.outcome !== 'claimed') {
    return reconcileExistingBrevoCampaign(claimed);
  }

  const c = config();
  const campaignId = String(claimed && claimed.campaign_id ? claimed.campaign_id : '');
  const fencingToken = Number(claimed && claimed.fencing_token);
  if (!Number.isSafeInteger(fencingToken) || fencingToken <= 0) {
    throw createStaleFenceError();
  }

  const snapshotFolderId = Number(c.brevoSnapshotFolderId);
  if (!c.brevoApiKey || !c.brevoSenderEmail || !Number.isInteger(snapshotFolderId) || snapshotFolderId <= 0) {
    const missing = [
      !c.brevoApiKey && 'BREVO_API_KEY',
      !c.brevoSenderEmail && 'COM01_BREVO_SENDER_EMAIL',
      (!Number.isInteger(snapshotFolderId) || snapshotFolderId <= 0) && 'COM01_BREVO_SNAPSHOT_FOLDER_ID'
    ].filter(Boolean).join(',');
    try {
      await recordCampaignDispatchStage(campaignId, null, 'failed', 'failed', null, 'Brevo campaign sending is not configured: ' + missing, fencingToken);
    } catch {}
    const error = new Error('Brevo campaign sending is not configured: ' + missing);
    error.status = 503;
    throw error;
  }

  const baseListId = Number(claimed.brevo_list_id);
  if (!Number.isInteger(baseListId) || baseListId <= 0) {
    try {
      await recordCampaignDispatchStage(campaignId, null, 'failed', 'failed', null, 'Invalid Brevo destination list ID.', fencingToken);
    } catch {}
    const error = new Error('Invalid Brevo destination list ID.');
    error.status = 400;
    throw error;
  }

  const { eligibleEmails } = await verifyLiveEligibilityAndSnapshotMembership({
    campaignId,
    snapshotHash: claimed.snapshot_hash,
    snapshotListId: null,
    apiKey: c.brevoApiKey,
    fencingToken,
    requireSnapshotListCheck: false
  });

  // Never mutate shared base Brevo lists during campaign dispatch; upserted contacts are bound strictly to
  // the isolated per-dispatch snapshot list inside snapshotFolderId.
  for (const email of eligibleEmails) {
    const upsertRes = await brevoJsonRequest('https://api.brevo.com/v3/contacts', {
      method: 'POST',
      apiKey: c.brevoApiKey,
      body: { email, updateEnabled: true }
    });
    if (!upsertRes.ok) {
      await recordCampaignDispatchStage(campaignId, null, 'failed', 'failed', null, 'BREVO_CONTACT_UPSERT_FAILED', fencingToken).catch(() => {});
      const error = new Error('Failed to synchronize eligible contact with Brevo.');
      error.status = 502;
      throw error;
    }
  }

  const listName = 'ht-snap-' + campaignId.slice(0, 8) + '-' + String(claimed.snapshot_hash || '').slice(0, 8);
  const createListRes = await brevoJsonRequest('https://api.brevo.com/v3/contacts/lists', {
    method: 'POST',
    apiKey: c.brevoApiKey,
    body: { name: listName, folderId: snapshotFolderId }
  });
  if (!createListRes.ok || createListRes.data?.id === undefined || createListRes.data?.id === null) {
    await recordCampaignDispatchStage(campaignId, null, 'failed', 'failed', null, 'BREVO_SNAPSHOT_LIST_CREATE_FAILED', fencingToken).catch(() => {});
    const error = new Error('Failed to create isolated Brevo snapshot list.');
    error.status = 502;
    throw error;
  }
  const snapshotListId = Number(createListRes.data.id);

  const addRes = await brevoJsonRequest(
    'https://api.brevo.com/v3/contacts/lists/' + encodeURIComponent(String(snapshotListId)) + '/contacts/add',
    { method: 'POST', apiKey: c.brevoApiKey, body: { emails: eligibleEmails } }
  );
  if (!addRes.ok) {
    await recordCampaignDispatchStage(campaignId, null, 'failed', 'failed', String(snapshotListId), 'BREVO_SNAPSHOT_LIST_ADD_FAILED', fencingToken).catch(() => {});
    const error = new Error('Failed to populate isolated Brevo snapshot list.');
    error.status = 502;
    throw error;
  }

  await verifyLiveEligibilityAndSnapshotMembership({
    campaignId,
    snapshotHash: claimed.snapshot_hash,
    snapshotListId,
    apiKey: c.brevoApiKey,
    fencingToken,
    requireSnapshotListCheck: true
  });

  await recordCampaignDispatchStage(campaignId, null, 'sending', 'snapshot_synced', String(snapshotListId), null, fencingToken);
  await recordCampaignDispatchStage(campaignId, null, 'sending', 'provider_creating', String(snapshotListId), null, fencingToken);

  const htmlContent = (typeof claimed.html_content === 'string' && claimed.html_content.trim())
    ? claimed.html_content
    : ('<p>' + escapeHtmlText(claimed.text_content || claimed.subject || '') + '</p>');

  const createPayload = {
    name: String(claimed.name || 'HealthTimes Campaign').slice(0, 180),
    subject: String(claimed.subject || 'HealthTimes Update').slice(0, 200),
    sender: {
      name: c.brevoSenderName || 'HealthTimes',
      email: c.brevoSenderEmail
    },
    type: 'classic',
    htmlContent,
    recipients: { listIds: [snapshotListId] }
  };

  let createRes;
  try {
    createRes = await brevoJsonRequest('https://api.brevo.com/v3/emailCampaigns', {
      method: 'POST',
      apiKey: c.brevoApiKey,
      body: createPayload
    });
  } catch (transportErr) {
    const reason = String((transportErr && transportErr.message) || 'BREVO_CAMPAIGN_CREATE_TRANSPORT_ERROR');
    await recordCampaignDispatchStage(
      campaignId,
      null,
      'failed',
      'manual_reconciliation_required',
      String(snapshotListId),
      reason,
      fencingToken
    ).catch(() => {});
    const error = new Error('Brevo campaign creation outcome is uncertain after transport error; manual provider reconciliation is required.');
    error.status = 503;
    error.reconciliationRequired = true;
    error.manualReviewRequired = true;
    error.idempotencyKey = claimed.idempotency_key || ('campaign:' + campaignId);
    throw error;
  }

  const createdRawId = createRes && createRes.data && createRes.data.id !== undefined && createRes.data.id !== null
    ? String(createRes.data.id).trim()
    : '';
  const createAmbiguous = createRes.status >= 500 || (createRes.ok && !createdRawId);
  if (createAmbiguous) {
    const reason = (createRes.data && (createRes.data.message || createRes.data.code)) || ('Brevo campaign create ambiguous HTTP ' + createRes.status);
    await recordCampaignDispatchStage(
      campaignId,
      null,
      'failed',
      'manual_reconciliation_required',
      String(snapshotListId),
      reason,
      fencingToken
    ).catch(() => {});
    const error = new Error('Brevo campaign creation outcome is uncertain; manual provider reconciliation is required.');
    error.status = 503;
    error.reconciliationRequired = true;
    error.manualReviewRequired = true;
    error.idempotencyKey = claimed.idempotency_key || ('campaign:' + campaignId);
    throw error;
  }

  if (!createRes.ok) {
    const reason = (createRes.data && (createRes.data.message || createRes.data.code)) || ('Brevo campaign create HTTP ' + createRes.status);
    await recordCampaignDispatchStage(campaignId, null, 'failed', 'failed', String(snapshotListId), reason, fencingToken).catch(() => {});
    const error = new Error('Newsletter provider campaign creation failed.');
    error.status = 502;
    error.provider = reason;
    throw error;
  }

  const providerCampaignId = createdRawId;
  try {
    await recordCampaignDispatchStage(campaignId, providerCampaignId, 'sending', 'provider_created', String(snapshotListId), null, fencingToken);
  } catch (err) {
    if (isStaleDispatchFenceError(err) || err.staleFence) throw createStaleFenceError();
    await recordCampaignDispatchStage(
      campaignId,
      providerCampaignId,
      'failed',
      'manual_reconciliation_required',
      String(snapshotListId),
      'PROVIDER_CREATED_PERSISTENCE_FAILED',
      fencingToken
    ).catch(() => {});
    const error = new Error('Failed to record Brevo campaign identity before dispatch; manual provider reconciliation is required.');
    error.status = 503;
    error.reconciliationRequired = true;
    error.manualReviewRequired = true;
    error.providerCampaignId = providerCampaignId;
    error.idempotencyKey = claimed.idempotency_key || ('campaign:' + campaignId);
    throw error;
  }

  // Re-verify live canonical consent and isolated snapshot list membership immediately prior to committing send intent.
  await verifyLiveEligibilityAndSnapshotMembership({
    campaignId,
    snapshotHash: claimed.snapshot_hash,
    snapshotListId,
    apiKey: c.brevoApiKey,
    fencingToken,
    providerCampaignId,
    requireSnapshotListCheck: true
  });

  // R4-01: Commit durable irreversible send intent BEFORE initiating the external Brevo sendNow POST.
  await commitCampaignSendIntent({
    campaignId,
    providerCampaignId,
    snapshotHash: claimed.snapshot_hash,
    snapshotListId,
    fencingToken
  });

  try {
    await sendBrevoCampaignNow(providerCampaignId, c.brevoApiKey);
  } catch (err) {
    await recordCampaignDispatchStage(
      campaignId,
      providerCampaignId,
      'failed',
      'manual_reconciliation_required',
      String(snapshotListId),
      'SEND_OUTCOME_UNCERTAIN: ' + String(err.provider || err.message),
      fencingToken
    ).catch(() => {});
    err.reconciliationRequired = true;
    err.manualReviewRequired = true;
    err.sendIntentRecorded = true;
    err.providerCampaignId = providerCampaignId;
    err.idempotencyKey = claimed.idempotency_key || ('campaign:' + campaignId);
    throw err;
  }

  try {
    await recordCampaignDispatchStage(campaignId, providerCampaignId, 'sent', 'provider_accepted', String(snapshotListId), null, fencingToken);
  } catch (err) {
    if (isStaleDispatchFenceError(err) || err.staleFence) throw createStaleFenceError();
    const error = new Error('Brevo accepted dispatch but local ledger recording failed; retry with the same idempotencyKey to reconcile without resending.');
    error.status = 503;
    error.reconciliationRequired = true;
    error.providerAccepted = true;
    error.sendIntentRecorded = true;
    error.providerCampaignId = providerCampaignId;
    error.idempotencyKey = claimed.idempotency_key || ('campaign:' + campaignId);
    throw error;
  }

  return {
    campaignId,
    provider: 'brevo',
    providerCampaignId,
    snapshotListId: String(snapshotListId),
    snapshotHash: claimed.snapshot_hash || undefined,
    idempotencyKey: claimed.idempotency_key || ('campaign:' + campaignId),
    status: 'sent',
    deliveryState: 'provider-accepted',
    eligibleCount: eligibleEmails.length,
    noConsentCount: Number(claimed.no_consent_count || 0),
    suppressedCount: Number(claimed.suppressed_count || 0)
  };
}

function providerHealth() {
  const c = config();
  return {
    resend: {
      configured: Boolean(c.resendApiKey && c.resendFrom && c.resendWebhookSecret),
      senderConfigured: Boolean(c.resendFrom),
      webhookVerificationConfigured: Boolean(c.resendWebhookSecret),
      replyDomainConfigured: Boolean(c.replyDomain)
    },
    brevo: {
      configured: Boolean(c.brevoApiKey),
      senderConfigured: Boolean(c.brevoSenderEmail),
      snapshotFolderConfigured: Boolean(Number.isInteger(Number(c.brevoSnapshotFolderId)) && Number(c.brevoSnapshotFolderId) > 0),
      campaignSendConfigured: Boolean(
        c.brevoApiKey &&
        c.brevoSenderEmail &&
        Number.isInteger(Number(c.brevoSnapshotFolderId)) &&
        Number(c.brevoSnapshotFolderId) > 0
      ),
      webhookVerificationConfigured: Boolean(c.brevoWebhookToken),
      newsletterListConfigured: Boolean(c.brevoListNewsletter),
      breakingNewsListConfigured: Boolean(c.brevoListBreaking),
      marketingListConfigured: Boolean(c.brevoListMarketing)
    },
    cloudflareInbound: {
      configured: Boolean(c.inboundSecret && c.replyDomain)
    }
  };
}

async function handleInbound(req, res, raw, exact) {
  const c = config();
  if (!exact) return json(res, 400, { ok: false, error: 'Raw inbound body unavailable; request denied.' });
  if (!c.inboundSecret) return json(res, 503, { ok: false, error: 'HealthTimes staging inbound verification is not configured.' });
  if (!verifyHmac(raw, c.inboundSecret, req.headers['x-healthtimes-signature'])) {
    return json(res, 401, { ok: false, error: 'Inbound signature verification failed.' });
  }

  const payload = parseJson(raw);
  if (!payload) return json(res, 400, { ok: false, error: 'Invalid inbound payload.' });
  const eventId = String(req.headers['x-healthtimes-event-id'] || payload.eventId || '').trim();
  if (!eventId) return json(res, 400, { ok: false, error: 'Inbound provider event id required.' });

  const toValue = payload.to || payload.recipient || (payload.envelope && payload.envelope.to) || '';
  const queue = String(payload.queue || queueFromRecipient(toValue) || '').toLowerCase();
  const replyToken = payload.replyToken || extractReplyToken(toValue);
  const fromEmail = extractEmails(payload.from || payload.sender || (payload.envelope && payload.envelope.from) || '')[0] || '';
  const toEmail = extractEmails(toValue)[0] || '';

  const result = await rpc('communications_ingest_inbound', {
    p_provider: 'cloudflare',
    p_event_id: eventId,
    p_queue_key: queue,
    p_from_email: fromEmail,
    p_to_email: toEmail,
    p_subject: String(payload.subject || '(no subject)'),
    p_body_text: String(payload.text || payload.bodyText || ''),
    p_body_html: String(payload.html || payload.bodyHtml || ''),
    p_reply_token: replyToken || null,
    p_provider_message_id: String(payload.messageId || payload.message_id || '') || null,
    p_payload_hash: sha256(raw),
    p_payload: payload
  }, { service: true });

  return json(res, 200, { ok: true, data: result });
}

async function handleResendWebhook(req, res, raw, exact) {
  const c = config();
  if (!exact) return json(res, 400, { ok: false, error: 'Raw webhook body unavailable; request denied.' });
  const verified = verifyResendWebhook(raw, req, c.resendWebhookSecret);
  if (!verified.ok) {
    const status = verified.reason === 'resend_webhook_secret_unconfigured' ? 503 : 401;
    return json(res, status, { ok: false, error: 'Resend webhook verification failed.' });
  }

  const payload = parseJson(raw);
  if (!payload) return json(res, 400, { ok: false, error: 'Invalid Resend webhook payload.' });
  const recipient = extractEmails((payload.data && payload.data.to) || '')[0] || '';
  const result = await rpc('communications_ingest_provider_event', {
    p_provider: 'resend',
    p_event_id: verified.id,
    p_event_type: String(payload.type || ''),
    p_provider_message_id: String((payload.data && payload.data.email_id) || ''),
    p_recipient_email: recipient,
    p_payload_hash: sha256(raw),
    p_payload: payload
  }, { service: true });

  return json(res, 200, { ok: true, data: result });
}

function brevoEventType(payload) {
  const value = String(payload.event || payload.type || '').trim();
  const map = {
    hardBounce: 'hard_bounce',
    softBounce: 'soft_bounce',
    spam: 'spam',
    unsubscribed: 'unsubscribed',
    delivered: 'delivered',
    blocked: 'blocked',
    invalid: 'invalid',
    error: 'failed'
  };
  return map[value] || value;
}

async function handleBrevoWebhook(req, res, raw, exact) {
  const c = config();
  if (!exact) return json(res, 400, { ok: false, error: 'Raw webhook body unavailable; request denied.' });
  if (!c.brevoWebhookToken) return json(res, 503, { ok: false, error: 'HealthTimes staging Brevo webhook verification is not configured.' });
  if (!timingSafeString(req.headers['x-healthtimes-brevo-token'], c.brevoWebhookToken)) {
    return json(res, 401, { ok: false, error: 'Brevo webhook verification failed.' });
  }

  const payload = parseJson(raw);
  if (!payload) return json(res, 400, { ok: false, error: 'Invalid Brevo webhook payload.' });

  const providerEventId = String(
    payload.id || payload.eventId || payload['message-id'] || payload.messageId ||
    (brevoEventType(payload) + ':' + (payload.email || '') + ':' + (payload.date || payload.ts || sha256(raw)))
  );

  const result = await rpc('communications_ingest_provider_event', {
    p_provider: 'brevo',
    p_event_id: providerEventId,
    p_event_type: brevoEventType(payload),
    p_provider_message_id: String(payload['message-id'] || payload.messageId || ''),
    p_recipient_email: String(payload.email || ''),
    p_payload_hash: sha256(raw),
    p_payload: payload
  }, { service: true });

  return json(res, 200, { ok: true, data: result });
}

async function handle(req, res) {
  if (!['GET','POST'].includes(req.method)) return json(res, 405, { ok: false, error: 'Method not allowed.' });

  const url = new URL(req.url, 'https://' + (req.headers.host || 'localhost'));
  const queryAction = String(url.searchParams.get('action') || '');

  const isClientPreview =
    ['1', 'true', 'yes', 'on'].includes(String(process.env.EXPO_PUBLIC_HEALTHTIMES_PUBLIC_CLIENT_REVIEW || '').trim().toLowerCase()) ||
    ['1', 'true', 'yes', 'on'].includes(String(process.env.HEALTHTIMES_CLIENT_PREVIEW || '').trim().toLowerCase()) ||
    ['1', 'true', 'yes', 'on'].includes(String(process.env.HEALTHTIMES_PREVIEW_LOCK || '').trim().toLowerCase()) ||
    String(process.env.VERCEL_PROJECT_NAME || '').toLowerCase() === 'healthtimes-client-preview';

  if (isClientPreview) {
    if (req.method === 'GET' && queryAction === 'providerHealth') {
      return json(res, 200, {
        ok: true,
        previewIsolated: true,
        providers: { resend: 'disabled-in-preview', brevo: 'disabled-in-preview' }
      });
    }
    return json(res, 403, {
      ok: false,
      error: 'PREVIEW_MUTATION_BLOCKED',
      message: 'Communications operations are disabled in client review preview.',
      isolated: true
    });
  }

  const webhookAction = ['inbound','resendWebhook','brevoWebhook'].includes(queryAction);

  let rawInfo = { raw: '', exact: true };
  let body = {};
  if (req.method === 'POST') {
    rawInfo = await readRawBody(req);
    body = parseJson(rawInfo.raw) || {};
  }

  const action = queryAction || String(body.action || (req.method === 'GET' ? 'providerHealth' : ''));
  if (!rateLimit(req, action)) return json(res, 429, { ok: false, error: 'Too many requests.' });

  try {
    if (webhookAction) {
      if (action === 'inbound') return handleInbound(req, res, rawInfo.raw, rawInfo.exact);
      if (action === 'resendWebhook') return handleResendWebhook(req, res, rawInfo.raw, rawInfo.exact);
      return handleBrevoWebhook(req, res, rawInfo.raw, rawInfo.exact);
    }

    if (action === 'signup') {
      if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'POST required.' });
      if (!sameOrigin(req, { requireOriginHeader: true })) return json(res, 403, { ok: false, error: 'Origin check failed.' });

      const email = String(body.email || '').trim().toLowerCase();
      const purpose = String(body.purpose || 'NEWSLETTER').toUpperCase();
      const policyVersion = String(body.policyVersion || '').trim();
      const allowedPurpose = new Set(['NEWSLETTER','BREAKING_NEWS','MARKETING','RESEARCH_UPDATES','EVENTS','PARTNER_CONTENT']);
      if (!email.includes('@') || !allowedPurpose.has(purpose) || !policyVersion) {
        return json(res, 400, { ok: false, error: 'Valid email, purpose and policy version are required.' });
      }
      if (body.consent !== true) {
        return json(res, 400, { ok: false, error: 'Explicit marketing consent is required.' });
      }

      const consent = await rpc('communications_record_consent', {
        p_email: email,
        p_purpose: purpose,
        p_channel: 'email',
        p_granted: true,
        p_source: String(body.source || 'healthtimes-web').slice(0, 120),
        p_policy_version: policyVersion
      }, { service: true });

      const eligible = await rpc('communications_marketing_eligible', {
        p_contact_id: consent.contact_id,
        p_purpose: purpose
      }, { service: true });

      if (eligible !== true) {
        return json(res, 409, { ok: false, error: 'Contact is not eligible for marketing synchronization.', consent });
      }

      const sync = await syncBrevoContact(email, purpose, consent.contact_id);
      return json(res, sync.ok ? 200 : 503, { ok: sync.ok, consent, providerSync: sync });
    }

    const token = await requireStaffToken(req);

    if (action === 'providerHealth') {
      return json(res, 200, { ok: true, providers: providerHealth() });
    }

    if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'POST required.' });
    if (isBearerClientOptIn(req)) {
      if (!sameOrigin(req, { requireOriginHeader: true })) {
        return json(res, 403, { ok: false, error: 'Origin check failed.' });
      }
    } else if (!requireCsrf(req)) {
      return json(res, 403, { ok: false, error: 'Request integrity check failed.' });
    }

    if (action === 'reply') {
      const prepared = await rpc('communications_prepare_reply', {
        p_thread_id: body.threadId,
        p_body_text: String(body.bodyText || ''),
        p_subject: body.subject ? String(body.subject) : null
      }, { token });

      prepared.body_text = String(body.bodyText || '');
      const send = await sendResendReply(prepared);
      return json(res, 200, { ok: true, messageId: prepared.message_id, send });
    }

    if (action === 'sendCampaign') {
      const campaignId = String(body.campaignId || '').trim();
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(campaignId)) {
        return json(res, 400, { ok: false, error: 'Valid canonical campaign UUID is required.' });
      }
      const rawIdem = body.idempotencyKey !== undefined && body.idempotencyKey !== null
        ? String(body.idempotencyKey).trim()
        : '';
      if (rawIdem && (!/^[A-Za-z0-9._:-]{8,120}$/.test(rawIdem))) {
        return json(res, 400, { ok: false, error: 'Invalid campaign dispatch idempotency key format.' });
      }
      const claimed = await rpc('communications_claim_campaign_dispatch', {
        p_campaign_id: campaignId,
        p_idempotency_key: rawIdem || null
      }, { token });
      const send = await sendBrevoCampaign(claimed);
      return json(res, 200, { ok: true, ...send });
    }

    return json(res, 400, { ok: false, error: 'Unknown communications action.' });
  } catch (error) {
    const backendCode = error && error.backend && typeof error.backend === 'object' ? String(error.backend.code || '') : '';
    const status =
      backendCode === '42501' ? 403 :
      backendCode === '22023' ? 400 :
      backendCode === 'P0002' ? 404 :
      (backendCode === '55P03' || backendCode === '23505' || backendCode === '40001') ? 409 :
      Number(error && error.status) || 500;
    const safeStatus = status >= 400 && status < 600 ? status : 500;
    const defaultSafe = safeStatus === 503 && error && error.reconciliationRequired
      ? String(error.message || 'Communications reconciliation required.')
      : 'Communications request failed safely.';
    const message = safeStatus >= 500 ? defaultSafe : String((error && error.message) || 'Request denied.');
    const extra = {};
    if (error && error.reconciliationRequired) {
      extra.reconciliationRequired = true;
      if (error.manualReviewRequired) extra.manualReviewRequired = true;
      if (error.sendIntentRecorded) extra.sendIntentRecorded = true;
      if (error.outcomeUncertain) extra.outcomeUncertain = true;
      if (error.providerAccepted) extra.providerAccepted = true;
      if (error.providerCampaignId) extra.providerCampaignId = String(error.providerCampaignId);
      if (error.idempotencyKey) extra.idempotencyKey = String(error.idempotencyKey);
    }
    return json(res, safeStatus, { ok: false, error: message, ...extra });
  }
}

module.exports = handle;
module.exports._internals = {
  fetchBrevoListEmails,
  verifyLiveEligibilityAndSnapshotMembership,
  commitCampaignSendIntent
};
module.exports.config = {
  api: {
    bodyParser: false
  }
};
