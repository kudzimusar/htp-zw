import type { SupabaseClient } from "@supabase/supabase-js";
import * as Linking from "expo-linking";
import type { NewsroomStaffService } from "../domain/contracts";
import type { OwnerActivationResult } from "../domain/models";
import type {
  NewsroomStaffMember,
  NewsroomStaffInvitation,
  NewsroomRole,
  NewsroomCapability,
  NewsroomAuditRecord,
  NewsroomStaffOperationsDirectory,
  NewsroomStaffInviteInput
} from "../domain/models";

export function mapStaffMember(raw: Record<string, unknown>): NewsroomStaffMember {
  return {
    id: String(raw.id ?? ""),
    displayName: String(raw.display_name ?? "Unknown Staff"),
    email: String(raw.email ?? ""),
    handle: String(raw.handle ?? ""),
    roleId: raw.role_id ? String(raw.role_id) : null,
    roleName: String(raw.role_name ?? "Unassigned"),
    desk: raw.desk ? String(raw.desk) : null,
    beat: raw.beat ? String(raw.beat) : null,
    country: raw.country ? String(raw.country) : null,
    region: raw.region ? String(raw.region) : null,
    status: String(raw.status ?? "invited"),
    mfaRequired: Boolean(raw.mfa_required ?? true),
    lastLoginAt: raw.last_login_at ? String(raw.last_login_at) : null,
    createdAt: String(raw.created_at ?? new Date().toISOString()),
    activeSessionsCount: Number(raw.active_sessions_count ?? 0),
    capabilities: Array.isArray(raw.capabilities) ? raw.capabilities.map(String) : [],
    publicAuthorId: raw.public_author_id ? String(raw.public_author_id) : null
  };
}

export function mapStaffInvitation(raw: Record<string, unknown>): NewsroomStaffInvitation {
  return {
    id: String(raw.id ?? ""),
    invitedEmail: String(raw.invited_email ?? ""),
    displayName: String(raw.display_name ?? ""),
    roleName: String(raw.role_name ?? "Reporter / Journalist"),
    desk: raw.desk ? String(raw.desk) : null,
    country: raw.country ? String(raw.country) : null,
    status: String(raw.status ?? "pending"),
    createdAt: String(raw.created_at ?? new Date().toISOString()),
    expiresAt: String(raw.expires_at ?? "")
  };
}

export function mapRole(raw: Record<string, unknown>): NewsroomRole {
  return {
    id: String(raw.id ?? ""),
    name: String(raw.name ?? ""),
    description: raw.description ? String(raw.description) : null,
    capabilities: Array.isArray(raw.capabilities) ? raw.capabilities.map(String) : []
  };
}

export function inferCapabilityCategory(key: string): NewsroomCapability["category"] {
  const prefix = key.split(".")[0]?.toLowerCase() ?? "";
  if (prefix === "finance") return "finance";
  if (prefix === "ads" || prefix === "commercial" || prefix === "subscriber" || prefix === "premium") return "commercial";
  if (prefix === "social" || prefix === "marketing" || prefix === "distribution") return "audience";
  if (prefix === "staff" || prefix === "security" || prefix === "settings" || prefix === "analytics") return "executive_admin";
  return "editorial";
}

export function mapCapability(raw: Record<string, unknown>): NewsroomCapability {
  const key = String(raw.key ?? "");
  const categoryRaw = String(raw.category ?? "");
  const category: NewsroomCapability["category"] =
    categoryRaw === "editorial" ||
    categoryRaw === "distribution" ||
    categoryRaw === "commercial" ||
    categoryRaw === "audit" ||
    categoryRaw === "staff_admin" ||
    categoryRaw === "finance" ||
    categoryRaw === "audience" ||
    categoryRaw === "executive_admin"
      ? (categoryRaw as NewsroomCapability["category"])
      : inferCapabilityCategory(key);

  return {
    key,
    description: String(raw.description ?? ""),
    category
  };
}

export function mapAuditRecord(raw: Record<string, unknown>): NewsroomAuditRecord {
  return {
    id: String(raw.id ?? ""),
    action: String(raw.action ?? ""),
    actorStaffId: raw.actor_staff_id ? String(raw.actor_staff_id) : null,
    actorName: raw.actor_name ? String(raw.actor_name) : null,
    targetTable: String(raw.target_table ?? ""),
    targetId: raw.target_id ? String(raw.target_id) : null,
    metadata: (raw.metadata && typeof raw.metadata === "object")
      ? (raw.metadata as Record<string, unknown>)
      : {},
    createdAt: String(raw.created_at ?? new Date().toISOString())
  };
}

export function mapStaffOperationsDirectory(
  raw: Record<string, unknown>
): NewsroomStaffOperationsDirectory {
  const staff = Array.isArray(raw.staff)
    ? raw.staff.map((s) => mapStaffMember(s as Record<string, unknown>))
    : [];

  const invitations = Array.isArray(raw.invitations)
    ? raw.invitations.map((i) => mapStaffInvitation(i as Record<string, unknown>))
    : [];

  const roles = Array.isArray(raw.roles)
    ? raw.roles.map((r) => mapRole(r as Record<string, unknown>))
    : [];

  const capabilities = Array.isArray(raw.capabilities)
    ? raw.capabilities.map((c) => mapCapability(c as Record<string, unknown>))
    : [];

  const auditHistory = Array.isArray(raw.audit_history)
    ? raw.audit_history.map((a) => mapAuditRecord(a as Record<string, unknown>))
    : [];

  return {
    staff,
    invitations,
    roles,
    capabilities,
    auditHistory,
    canManageStaff: Boolean(raw.can_manage_staff ?? false)
  };
}

import { getStagingSupabaseClient } from "../platform/supabase";


type AuthFailure = { code?: string; message?: string } | null;

export function getOwnerActivationRedirectUrl(): string {
  const runtimeLocation =
    typeof globalThis !== "undefined"
      ? (globalThis as typeof globalThis & { location?: { origin?: string } }).location
      : undefined;
  const runtimeOrigin = runtimeLocation?.origin?.trim();

  if (
    runtimeOrigin &&
    (runtimeOrigin.startsWith("https://") || runtimeOrigin.startsWith("http://"))
  ) {
    return `${runtimeOrigin.replace(/\/$/, "")}/account-access?mode=owner-activation`;
  }

  return Linking.createURL("account-access", {
    queryParams: { mode: "owner-activation" }
  });
}

export function isEmailRateLimitError(error: AuthFailure): boolean {
  const code = error?.code?.toLowerCase() ?? "";
  const message = error?.message?.toLowerCase() ?? "";
  return code === "over_email_send_rate_limit" || message.includes("email rate limit");
}

function isEmailConfirmationRequired(error: AuthFailure): boolean {
  const code = error?.code?.toLowerCase() ?? "";
  const message = error?.message?.toLowerCase() ?? "";
  return code === "email_not_confirmed" || message.includes("email not confirmed");
}

async function bootstrapConfirmedOwner(client: SupabaseClient): Promise<OwnerActivationResult> {
  const { data: sessionData, error: sessionError } = await client.auth.getSession();
  const user = sessionData.session?.user;
  const confirmedAt = (user as unknown as Record<string, unknown> | undefined)?.email_confirmed_at;

  if (sessionError || !user || !confirmedAt) {
    return {
      status: "verification-required",
      success: false,
      error: "A confirmed Owner email session is required before Publisher / Owner activation."
    };
  }

  const { data, error } = await client.rpc("newsroom_bootstrap_owner");
  if (error) {
    return { status: "error", success: false, error: error.message };
  }

  const result = data as Record<string, unknown> | null;
  return {
    status: "activated",
    success: Boolean(result?.success),
    staffId: result?.staff_id ? String(result.staff_id) : undefined,
    role: result?.role ? String(result.role) : "Publisher / Owner",
    error: result?.error ? String(result.error) : undefined
  };
}

export function createNewsroomStaffService(
  clientOrFactory: SupabaseClient | (() => SupabaseClient) = getStagingSupabaseClient
): NewsroomStaffService {
  const getClient = () =>
    typeof clientOrFactory === "function" ? clientOrFactory() : clientOrFactory;

  return {
    async getStaffOperationsDirectory(): Promise<NewsroomStaffOperationsDirectory> {
      const client = getClient();
      const { data, error } = await client.rpc(
        "newsroom_get_staff_operations_directory"
      );
      if (error) {
        throw new Error(
          `Failed to load newsroom staff directory: ${error.message} (code ${error.code})`
        );
      }
      return mapStaffOperationsDirectory((data as Record<string, unknown>) ?? {});
    },

    async changeStaffRole(staffId: string, roleName: string): Promise<void> {
      const client = getClient();
      const { error } = await client.rpc("newsroom_change_staff_role", {
        p_staff_id: staffId,
        p_role_name: roleName
      });
      if (error) {
        throw new Error(
          `Failed to change staff role: ${error.message} (code ${error.code})`
        );
      }
    },

    async updateStaffStatus(
      staffId: string,
      status: "active" | "suspended" | "revoked" | "deactivated"
    ): Promise<void> {
      const client = getClient();
      const { error } = await client.rpc("newsroom_update_staff_status", {
        p_staff_id: staffId,
        p_status: status
      });
      if (error) {
        throw new Error(
          `Failed to update staff status: ${error.message} (code ${error.code})`
        );
      }
    },

    async revokeStaffSession(
      staffId: string,
      providerSessionId?: string | null
    ): Promise<number> {
      const client = getClient();
      const { data, error } = await client.rpc("newsroom_revoke_session", {
        p_staff_id: staffId,
        p_provider_session_id: providerSessionId ?? null
      });
      if (error) {
        throw new Error(
          `Failed to revoke staff session: ${error.message} (code ${error.code})`
        );
      }
      return Number(data ?? 0);
    },

    async createInvitation(
      input: NewsroomStaffInviteInput
    ): Promise<{ id: string; email: string; displayName: string; role: string }> {
      const client = getClient();
      const sessionResult = await client.auth.getSession();
      const token = sessionResult.data.session?.access_token;
      if (sessionResult.error || !token) {
        throw new Error("Sign in with an active Newsroom staff account before inviting anyone.");
      }
      // Server-only Auth invitations are supported from the protected web Studio.
      // Never expose a service-role key or insert a misleading RPC-only invitation.
      const runtimeOrigin =
        typeof globalThis !== "undefined"
          ? (globalThis as typeof globalThis & { location?: { origin?: string } }).location?.origin
          : undefined;
      if (!runtimeOrigin || (
        !runtimeOrigin.startsWith("https://") &&
        !runtimeOrigin.startsWith("http://localhost:") &&
        runtimeOrigin !== "http://localhost"
      )) {
        throw new Error("Staff invitations require the protected Newsroom web Studio.");
      }
      // Same-origin credentials allow Vercel Deployment Protection (_vercel_jwt) on protected staging,
      // while the server's bearerInvite path still authenticates exclusively via the explicit Bearer header.
      const response = await fetch(`${runtimeOrigin}/api/newsroom`, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
          "X-HTP-Client": "staff-desk-bearer-v1"
        },
        body: JSON.stringify({
          action: "invite",
          email: input.email,
          displayName: input.displayName,
          role: input.roleName,
          desk: input.desk ?? null,
          country: input.country ?? null
        })
      });
      const payload = await response.json().catch(() => null) as
        | {
            ok?: boolean;
            delivery?: string;
            error?: string | { message?: unknown };
            message?: unknown;
            invitation?: Record<string, unknown>;
          }
        | null;
      if (!response.ok || !payload?.ok || payload.delivery !== "provider_accepted") {
        const rawError = payload?.error;
        const errorMessage =
          typeof rawError === "string" && rawError.trim()
            ? rawError
            : rawError && typeof rawError === "object" && typeof (rawError as { message?: unknown }).message === "string"
              ? String((rawError as { message: string }).message)
              : typeof payload?.message === "string" && payload.message.trim()
                ? payload.message
                : "Supabase Auth did not accept the invitation request. No delivery is confirmed.";
        throw new Error(errorMessage);
      }
      const res = payload.invitation ?? {};
      return {
        id: String(res.id ?? ""),
        email: String(res.email ?? input.email),
        displayName: String(res.display_name ?? input.displayName),
        role: String(res.role ?? input.roleName)
      };
    },

    async cancelInvitation(invitationId: string): Promise<void> {
      const client = getClient();
      const { error } = await client.rpc("newsroom_cancel_invitation", {
        p_invitation_id: invitationId
      });
      if (error) {
        throw new Error(
          `Failed to cancel staff invitation: ${error.message} (code ${error.code})`
        );
      }
    },

    async bindStaffPublicAuthor(
      staffId: string,
      authorId: string | null
    ): Promise<{ staffProfileId: string; publicAuthorId: string | null; previousAuthorId: string | null }> {
      const client = getClient();
      const { data, error } = await client.rpc("newsroom_bind_staff_public_author", {
        p_staff_id: staffId,
        p_author_id: authorId
      });
      if (error) {
        throw new Error(
          `Failed to bind staff public author: ${error.message} (code ${error.code})`
        );
      }
      const res = (data as Record<string, unknown>) ?? {};
      return {
        staffProfileId: String(res.staff_profile_id ?? staffId),
        publicAuthorId: res.public_author_id ? String(res.public_author_id) : null,
        previousAuthorId: res.previous_author_id ? String(res.previous_author_id) : null
      };
    },

    async bootstrapOwner(): Promise<{ success: boolean; staffId?: string; role?: string; error?: string }> {
      const result = await bootstrapConfirmedOwner(getClient());
      return {
        success: result.status === "activated" && result.success,
        staffId: result.staffId,
        role: result.role,
        error: result.error
      };
    },

    async activateOwner(input: { email: string; password: string }): Promise<OwnerActivationResult> {
      const client = getClient();
      const ownerEmail = input.email.trim().toLowerCase();

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail)) {
        return { status: "error", success: false, error: "Enter a valid Owner email address." };
      }

      const currentSession = await client.auth.getSession();
      if (currentSession.error) {
        return { status: "error", success: false, error: currentSession.error.message };
      }

      const currentUser = currentSession.data.session?.user;
      if (currentUser) {
        const sessionEmail = currentUser.email?.trim().toLowerCase();
        if (!sessionEmail || sessionEmail !== ownerEmail) {
          return {
            status: "error",
            success: false,
            error: "Another authenticated account is active. Sign out before continuing Owner activation."
          };
        }
        return bootstrapConfirmedOwner(client);
      }

      const signInResult = await client.auth.signInWithPassword({
        email: ownerEmail,
        password: input.password
      });
      if (!signInResult.error) {
        return bootstrapConfirmedOwner(client);
      }
      if (isEmailConfirmationRequired(signInResult.error)) {
        return {
          status: "verification-required",
          success: false,
          error: "Check your email to continue Owner activation."
        };
      }

      const signUpResult = await client.auth.signUp({
        email: ownerEmail,
        password: input.password,
        options: {
          emailRedirectTo: getOwnerActivationRedirectUrl()
        }
      });

      if (signUpResult.error) {
        if (isEmailRateLimitError(signUpResult.error)) {
          return {
            status: "email-rate-limited",
            success: false,
            error: "Email delivery is temporarily rate limited. No Owner account was activated. Wait for the staging quota to recover before one controlled retry."
          };
        }
        return { status: "error", success: false, error: signUpResult.error.message };
      }

      if (signUpResult.data.session) {
        return bootstrapConfirmedOwner(client);
      }

      return {
        status: "verification-required",
        success: false,
        error: "Check your email to continue Owner activation."
      };
    },

    async resendOwnerVerification(email: string): Promise<OwnerActivationResult> {
      const client = getClient();
      const ownerEmail = email.trim().toLowerCase();

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail)) {
        return { status: "error", success: false, error: "Enter a valid Owner email address." };
      }

      const { error } = await client.auth.resend({
        type: "signup",
        email: ownerEmail,
        options: { emailRedirectTo: getOwnerActivationRedirectUrl() }
      });

      if (error) {
        if (isEmailRateLimitError(error)) {
          return {
            status: "email-rate-limited",
            success: false,
            error: "Email delivery is temporarily rate limited. The confirmation email was not sent."
          };
        }
        return { status: "error", success: false, error: error.message };
      }

      return {
        status: "verification-required",
        success: false,
        error: "Check your email to continue Owner activation."
      };
    }
  };
}

export const stagingNewsroomStaffService = createNewsroomStaffService(getStagingSupabaseClient);

