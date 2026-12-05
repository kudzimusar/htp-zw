import type { NewsroomCorrespondenceService } from "../domain/contracts";
import type {
  CorrespondenceChannelSummary,
  CorrespondenceMessageItem,
  CorrespondenceProviderHealth,
  CorrespondenceReplyResult,
  CorrespondenceTemplateItem,
  CorrespondenceThreadItem
} from "../domain/models";
import { getStagingSupabaseClient } from "../platform/supabase";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class NewsroomCorrespondenceError extends Error {
  readonly code: "VALIDATION_ERROR" | "FAIL_CLOSED" | "RPC_ERROR" | "MALFORMED_DATA";

  constructor(
    message: string,
    code: "VALIDATION_ERROR" | "FAIL_CLOSED" | "RPC_ERROR" | "MALFORMED_DATA" = "RPC_ERROR"
  ) {
    super(message);
    this.name = "NewsroomCorrespondenceError";
    this.code = code;
  }
}

function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

export interface CorrespondenceSupabaseClientLike {
  auth?: {
    getSession: () => Promise<{
      data?: { session?: { access_token?: string } | null };
      error?: unknown;
    }>;
  };
  from: (table: string) => any;
  rpc: (
    fn: string,
    args?: Record<string, unknown>
  ) => Promise<{ data: unknown; error: { message?: string } | null }>;
}

async function requireAccessToken(client: CorrespondenceSupabaseClientLike): Promise<string> {
  const sessionResult = await client.auth?.getSession?.();
  const token = sessionResult?.data?.session?.access_token;
  if (!token || typeof token !== "string") {
    throw new NewsroomCorrespondenceError(
      "Authenticated server-authorized staff session is required for external correspondence.",
      "FAIL_CLOSED"
    );
  }
  return token;
}

export function createNewsroomCorrespondenceService(
  getClient: () => CorrespondenceSupabaseClientLike = () =>
    getStagingSupabaseClient() as unknown as CorrespondenceSupabaseClientLike,
  fetchOverride?: typeof fetch
): NewsroomCorrespondenceService {
  return {
    async listChannels(): Promise<CorrespondenceChannelSummary[]> {
      const client = getClient();
      await requireAccessToken(client);
      const { data, error } = await client
        .from("communication_channels")
        .select(
          "id,key,display_name,queue_scope,channel_type,inbound_identity,outbound_identity,provider,environment,status"
        )
        .order("key", { ascending: true });

      if (error) {
        throw new NewsroomCorrespondenceError(
          error.message || "Failed to load communication channels.",
          "RPC_ERROR"
        );
      }

      return (Array.isArray(data) ? data : [])
        .filter((row: any) => row && isValidUuid(row.id))
        .map(
          (row: any): CorrespondenceChannelSummary => ({
            id: String(row.id),
            key: String(row.key || ""),
            displayName: String(row.display_name || row.key || ""),
            queueScope: String(row.queue_scope || "newsroom"),
            channelType: String(row.channel_type || "email"),
            inboundIdentity: row.inbound_identity ? String(row.inbound_identity) : null,
            outboundIdentity: row.outbound_identity ? String(row.outbound_identity) : null,
            provider: row.provider ? String(row.provider) : null,
            environment: String(row.environment || "staging"),
            status: String(row.status || "active")
          })
        );
    },

    async listThreads(options?: {
      queueKey?: string | null;
      status?: string | null;
      limit?: number;
    }): Promise<CorrespondenceThreadItem[]> {
      const client = getClient();
      await requireAccessToken(client);

      const rpcRes = await client.rpc("communications_list_authorized_threads", {
        p_queue_key: options?.queueKey && options.queueKey !== "all" ? options.queueKey : null,
        p_status: options?.status && options.status !== "all" ? options.status : null,
        p_limit: options?.limit ?? 50
      });

      if (!rpcRes.error && Array.isArray(rpcRes.data)) {
        return rpcRes.data
          .filter((row: any) => row && isValidUuid(row.id))
          .map((row: any): CorrespondenceThreadItem => ({
            id: String(row.id),
            channelId: row.channel_id ? String(row.channel_id) : null,
            queueKey: String(row.queue_key || "newsroom"),
            contactId: String(row.contact_id || ""),
            contactEmail: row.contact_email ? String(row.contact_email) : null,
            contactName: row.contact_name ? String(row.contact_name) : null,
            subject: String(row.subject || "(no subject)"),
            status: String(row.status || "open"),
            priority: String(row.priority || "normal"),
            assignedStaffId: row.assigned_staff_id ? String(row.assigned_staff_id) : null,
            linkedStoryId: row.linked_story_id ? String(row.linked_story_id) : null,
            lastMessageAt: row.last_message_at ? String(row.last_message_at) : null,
            closedAt: row.closed_at ? String(row.closed_at) : null,
            createdAt: String(row.created_at || ""),
            updatedAt: String(row.updated_at || "")
          }));
      }

      const rpcMsg = String(rpcRes.error?.message || "");
      const missingRpc =
        rpcRes.error &&
        (rpcMsg.includes("Could not find the function") ||
          rpcMsg.includes("does not exist") ||
          rpcMsg.includes("42883"));
      if (rpcRes.error && !missingRpc) {
        throw new NewsroomCorrespondenceError(
          rpcMsg || "Failed to load authorized correspondence threads.",
          "RPC_ERROR"
        );
      }

      let query = client
        .from("communication_threads")
        .select(
          "id,channel_id,queue_key,contact_id,subject,status,priority,assigned_staff_id,linked_story_id,last_message_at,closed_at,created_at,updated_at,contact_profiles(email,display_name)"
        )
        .order("last_message_at", { ascending: false })
        .limit(options?.limit ?? 50);

      if (options?.queueKey && options.queueKey !== "all") {
        query = query.eq("queue_key", options.queueKey);
      }
      if (options?.status && options.status !== "all") {
        query = query.eq("status", options.status);
      }

      const { data, error } = await query;
      if (error) {
        throw new NewsroomCorrespondenceError(
          error.message || "Failed to load correspondence threads.",
          "RPC_ERROR"
        );
      }

      return (Array.isArray(data) ? data : [])
        .filter((row: any) => row && isValidUuid(row.id))
        .map((row: any): CorrespondenceThreadItem => {
          const contact = Array.isArray(row.contact_profiles)
            ? row.contact_profiles[0]
            : row.contact_profiles;
          return {
            id: String(row.id),
            channelId: row.channel_id ? String(row.channel_id) : null,
            queueKey: String(row.queue_key || "newsroom"),
            contactId: String(row.contact_id || ""),
            contactEmail: contact?.email ? String(contact.email) : null,
            contactName: contact?.display_name ? String(contact.display_name) : null,
            subject: String(row.subject || "(no subject)"),
            status: String(row.status || "open"),
            priority: String(row.priority || "normal"),
            assignedStaffId: row.assigned_staff_id ? String(row.assigned_staff_id) : null,
            linkedStoryId: row.linked_story_id ? String(row.linked_story_id) : null,
            lastMessageAt: row.last_message_at ? String(row.last_message_at) : null,
            closedAt: row.closed_at ? String(row.closed_at) : null,
            createdAt: String(row.created_at || ""),
            updatedAt: String(row.updated_at || "")
          };
        });
    },

    async listMessages(threadId: string): Promise<CorrespondenceMessageItem[]> {
      if (!isValidUuid(threadId)) {
        throw new NewsroomCorrespondenceError(
          "Valid correspondence thread UUID is required.",
          "VALIDATION_ERROR"
        );
      }
      const client = getClient();
      await requireAccessToken(client);
      const { data, error } = await client
        .from("communication_messages")
        .select(
          "id,thread_id,direction,message_kind,provider,provider_message_id,sender_email,recipient_emails,subject,body_text,status,created_by_staff_id,sent_at,created_at"
        )
        .eq("thread_id", threadId.trim())
        .order("created_at", { ascending: true });

      if (error) {
        throw new NewsroomCorrespondenceError(
          error.message || "Failed to load correspondence thread messages.",
          "RPC_ERROR"
        );
      }

      return (Array.isArray(data) ? data : [])
        .filter((row: any) => row && isValidUuid(row.id))
        .map(
          (row: any): CorrespondenceMessageItem => ({
            id: String(row.id),
            threadId: String(row.thread_id || threadId),
            direction: String(row.direction || "inbound"),
            messageKind: String(row.message_kind || "reply"),
            provider: row.provider ? String(row.provider) : null,
            providerMessageId: row.provider_message_id ? String(row.provider_message_id) : null,
            senderEmail: row.sender_email ? String(row.sender_email) : null,
            recipientEmails: Array.isArray(row.recipient_emails)
              ? row.recipient_emails.map((item: unknown) => String(item))
              : [],
            subject: row.subject ? String(row.subject) : null,
            bodyText: row.body_text ? String(row.body_text) : null,
            status: String(row.status || "received"),
            createdByStaffId: row.created_by_staff_id ? String(row.created_by_staff_id) : null,
            sentAt: row.sent_at ? String(row.sent_at) : null,
            createdAt: String(row.created_at || "")
          })
        );
    },

    async listTemplates(): Promise<CorrespondenceTemplateItem[]> {
      const client = getClient();
      await requireAccessToken(client);
      const { data, error } = await client
        .from("communication_templates")
        .select("id,key,name,purpose,subject_template,body_text_template,active")
        .eq("active", true)
        .order("key", { ascending: true });

      if (error) {
        throw new NewsroomCorrespondenceError(
          error.message || "Failed to load correspondence templates.",
          "RPC_ERROR"
        );
      }

      return (Array.isArray(data) ? data : [])
        .filter((row: any) => row && isValidUuid(row.id))
        .map(
          (row: any): CorrespondenceTemplateItem => ({
            id: String(row.id),
            key: String(row.key || ""),
            name: String(row.name || ""),
            purpose: String(row.purpose || "general"),
            subjectTemplate: String(row.subject_template || ""),
            bodyTextTemplate: String(row.body_text_template || ""),
            active: Boolean(row.active)
          })
        );
    },

    async assignThread(threadId: string, staffProfileId: string): Promise<string> {
      if (!isValidUuid(threadId) || !isValidUuid(staffProfileId)) {
        throw new NewsroomCorrespondenceError(
          "Valid thread UUID and staff profile UUID are required to assign a thread.",
          "VALIDATION_ERROR"
        );
      }
      const client = getClient();
      await requireAccessToken(client);
      const { data, error } = await client.rpc("communications_assign_thread", {
        p_thread_id: threadId.trim(),
        p_staff_profile_id: staffProfileId.trim()
      });
      if (error) {
        throw new NewsroomCorrespondenceError(
          error.message || "Failed to assign correspondence thread.",
          "RPC_ERROR"
        );
      }
      return String(data || threadId);
    },

    async closeThread(threadId: string): Promise<void> {
      if (!isValidUuid(threadId)) {
        throw new NewsroomCorrespondenceError(
          "Valid correspondence thread UUID is required to close a thread.",
          "VALIDATION_ERROR"
        );
      }
      const client = getClient();
      await requireAccessToken(client);
      const { error } = await client.rpc("communications_close_thread", {
        p_thread_id: threadId.trim()
      });
      if (error) {
        throw new NewsroomCorrespondenceError(
          error.message || "Failed to close correspondence thread.",
          "RPC_ERROR"
        );
      }
    },

    async getProviderHealth(): Promise<CorrespondenceProviderHealth> {
      const client = getClient();
      const accessToken = await requireAccessToken(client);
      const fetchFn = fetchOverride ?? fetch;
      const response = await fetchFn("/api/communications?action=providerHealth", {
        method: "GET",
        credentials: "same-origin",
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      });

      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (!response.ok || !payload?.ok || !payload?.providers) {
        throw new NewsroomCorrespondenceError(
          (payload && typeof payload.error === "string" && payload.error) ||
            `Failed to load communications provider health (HTTP ${response.status}).`,
          response.status === 401 || response.status === 403 ? "FAIL_CLOSED" : "RPC_ERROR"
        );
      }

      const providers = payload.providers;
      return {
        resend: {
          configured: Boolean(providers.resend?.configured),
          senderConfigured: Boolean(providers.resend?.senderConfigured),
          webhookVerificationConfigured: Boolean(providers.resend?.webhookVerificationConfigured),
          replyDomainConfigured: Boolean(providers.resend?.replyDomainConfigured)
        },
        brevo: {
          configured: Boolean(providers.brevo?.configured),
          senderConfigured: Boolean(providers.brevo?.senderConfigured),
          snapshotFolderConfigured: Boolean(providers.brevo?.snapshotFolderConfigured),
          campaignSendConfigured: Boolean(providers.brevo?.campaignSendConfigured),
          webhookVerificationConfigured: Boolean(providers.brevo?.webhookVerificationConfigured),
          newsletterListConfigured: Boolean(providers.brevo?.newsletterListConfigured),
          breakingNewsListConfigured: Boolean(providers.brevo?.breakingNewsListConfigured),
          marketingListConfigured: Boolean(providers.brevo?.marketingListConfigured)
        },
        cloudflareInbound: {
          configured: Boolean(providers.cloudflareInbound?.configured)
        }
      };
    },

    async sendReply(input: {
      threadId: string;
      bodyText: string;
      subject?: string | null;
    }): Promise<CorrespondenceReplyResult> {
      if (!isValidUuid(input.threadId)) {
        throw new NewsroomCorrespondenceError(
          "Valid correspondence thread UUID is required for Resend reply.",
          "VALIDATION_ERROR"
        );
      }
      const trimmedBody = String(input.bodyText || "").trim();
      if (!trimmedBody) {
        throw new NewsroomCorrespondenceError(
          "Reply message body is required.",
          "VALIDATION_ERROR"
        );
      }

      const client = getClient();
      const accessToken = await requireAccessToken(client);
      const fetchFn = fetchOverride ?? fetch;
      const response = await fetchFn("/api/communications?action=reply", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "x-htp-client": "newsroom-bearer-v1",
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          threadId: input.threadId.trim(),
          bodyText: trimmedBody,
          subject: input.subject ? input.subject.trim() : null
        })
      });

      let payload: any = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (!response.ok || !payload?.ok) {
        throw new NewsroomCorrespondenceError(
          (payload && typeof payload.error === "string" && payload.error) ||
            `Correspondence reply failed (HTTP ${response.status}).`,
          response.status === 401 || response.status === 403 || response.status === 503
            ? "FAIL_CLOSED"
            : "RPC_ERROR"
        );
      }

      const messageId = String(payload.messageId || "").trim();
      const providerMessageId = String(payload.send?.providerMessageId || "").trim();
      if (!messageId || !providerMessageId) {
        throw new NewsroomCorrespondenceError(
          "Server reply response omitted messageId or providerMessageId.",
          "MALFORMED_DATA"
        );
      }

      return {
        messageId,
        provider: "resend",
        providerMessageId
      };
    }
  };
}

export const stagingNewsroomCorrespondenceService: NewsroomCorrespondenceService =
  createNewsroomCorrespondenceService();
