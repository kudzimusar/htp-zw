import type {
  PlatformConnectivityCheck,
  PlatformConnectivityCode,
  PlatformConnectivityReport
} from "../domain/models";
import { getStagingSupabaseClient } from "./supabase";
import {
  hasStagingConfig,
  stagingConfig,
  validateTrustedStagingSupabaseUrl
} from "./config";

async function fetchWithTimeout(input: string, init: RequestInit, timeoutMs = 8000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

type ErrorLike = {
  code?: string | number | null;
  status?: number | null;
  message?: string | null;
  name?: string | null;
  hint?: string | null;
  details?: string | null;
};

function errorText(error: unknown): string {
  if (!error) return "";
  if (typeof error === "string") return error;
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  if (typeof error === "object") {
    const e = error as ErrorLike;
    return [e.name, e.code, e.message, e.hint, e.details].filter(Boolean).join(" ");
  }
  return String(error);
}

export function classifyConnectivityError(
  error: unknown,
  status?: number | null
): PlatformConnectivityCode {
  const text = errorText(error);
  const code =
    typeof error === "object" && error && "code" in error
      ? String((error as ErrorLike).code ?? "")
      : "";
  const effectiveStatus =
    status ??
    (typeof error === "object" && error && "status" in error
      ? Number((error as ErrorLike).status ?? 0) || null
      : null);

  if (
    effectiveStatus === 402 ||
    code === "402" ||
    /exceed_cached_egress_quota|\bhttp\s*402\b|\bstatus\s*402\b|\b402\s+payment\s+required\b/i.test(text)
  ) {
    return "provider_quota_402";
  }

  if (
    /invalid api key|invalid_api_key|no api key|bad_jwt|invalid jwt|invalid credentials|apikey/i.test(text) ||
    ((effectiveStatus === 401 || effectiveStatus === 403) &&
      !/permission denied|42501|row-level security|rls|insufficient_privilege|not authorized/i.test(text) &&
      code !== "42501")
  ) {
    return "invalid_credentials";
  }

  if (
    /AbortError|fetch failed|Failed to fetch|NetworkError|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|network|timed out/i.test(
      text
    )
  ) {
    return "network_unavailable";
  }

  if (
    code === "42501" ||
    effectiveStatus === 401 ||
    effectiveStatus === 403 ||
    /permission denied|row-level security|rls|capability|not authorized|insufficient_privilege|staff profile required/i.test(
      text
    )
  ) {
    return "rls_or_capability_error";
  }

  return "network_unavailable";
}

export type ConnectivityDependencies = {
  hasStagingConfig?: boolean;
  stagingConfig?: {
    url: string;
    publishableKey: string;
    expectedProjectRef: string;
  };
  fetchImpl?: (input: string, init: RequestInit) => Promise<Response>;
  getClient?: () => ReturnType<typeof getStagingSupabaseClient>;
};

export async function checkStagingConnectivity(
  deps: ConnectivityDependencies = {}
): Promise<PlatformConnectivityReport> {
  const checkedAt = new Date().toISOString();
  const cfg = deps.stagingConfig ?? stagingConfig;
  const configured = deps.hasStagingConfig ?? hasStagingConfig;
  const fetchFn = deps.fetchImpl ?? ((input, init) => fetchWithTimeout(input, init));
  const getClient = deps.getClient ?? getStagingSupabaseClient;
  const urlValidation = validateTrustedStagingSupabaseUrl(cfg.url, cfg.expectedProjectRef);
  const projectRef = urlValidation.projectRef;
  const hasPublishableKey =
    typeof cfg.publishableKey === "string" && cfg.publishableKey.trim().startsWith("sb_publishable_");
  const checks: PlatformConnectivityCheck[] = [];
  const authorityNote =
    "Public Data API and published-story RPC reachability verify read-only public delivery only; privileged Newsroom actions always require an active authenticated staff profile and server-verified role.";

  if (!configured || !urlValidation.ok || !hasPublishableKey) {
    checks.push({
      key: "configuration",
      label: "Staging configuration",
      status: "fail",
      code: "misconfigured",
      detail: !urlValidation.ok
        ? `Expected certified HealthTimes Staging origin rejected (${urlValidation.reason})`
        : "Expected HealthTimes Staging URL and modern publishable key are not configured."
    });
    return { status: "misconfigured", checkedAt, projectRef, authorityNote, checks };
  }

  checks.push({
    key: "configuration",
    label: "Staging configuration",
    status: "pass",
    code: "configured",
    detail: "Configured for the certified HealthTimes Staging project."
  });

  const publishableKey = cfg.publishableKey.trim();
  const headers = {
    apikey: publishableKey,
    Authorization: `Bearer ${publishableKey}`
  };

  try {
    const response = await fetchFn(`${urlValidation.normalizedOrigin}/auth/v1/settings`, { headers });
    if (response.ok) {
      checks.push({
        key: "auth",
        label: "Auth service",
        status: "pass",
        code: "auth_reachable",
        detail: "Supabase Auth settings endpoint is reachable."
      });
    } else {
      const bodyText = await response.text().catch(() => "");
      const errCode = classifyConnectivityError(bodyText || `HTTP ${response.status}`, response.status);
      checks.push({
        key: "auth",
        label: "Auth service",
        status: "fail",
        code: errCode,
        detail:
          errCode === "provider_quota_402"
            ? `Auth service blocked by HTTP 402 provider restriction (${bodyText || response.status}).`
            : errCode === "invalid_credentials"
              ? `Auth endpoint rejected credentials (HTTP ${response.status}).`
              : `Auth endpoint returned HTTP ${response.status}.`
      });
    }
  } catch (error) {
    const errCode = classifyConnectivityError(error, null);
    checks.push({
      key: "auth",
      label: "Auth service",
      status: "fail",
      code: errCode,
      detail: error instanceof Error ? error.message : String(error)
    });
  }

  const supabase = getClient();

  try {
    const { data: directData, error: directError, status: directStatus } = await supabase
      .from("stories")
      .select("id")
      .limit(1);

    const effectiveDirectStatus =
      directStatus ??
      (directError && typeof directError === "object" && "status" in directError
        ? Number((directError as ErrorLike).status ?? 0) || null
        : null);
    const directClassified = directError
      ? classifyConnectivityError(directError, effectiveDirectStatus)
      : null;

    const directQuotaOrNetOrCredFailure =
      directClassified === "provider_quota_402" ||
      directClassified === "invalid_credentials" ||
      directClassified === "network_unavailable";

    const directBoundaryClosed =
      !directQuotaOrNetOrCredFailure &&
      Boolean(directError) &&
      (directError?.code === "42501" ||
        effectiveDirectStatus === 401 ||
        effectiveDirectStatus === 403 ||
        /permission denied|row-level security|insufficient_privilege/i.test(
          directError?.message ?? ""
        ));

    if (directQuotaOrNetOrCredFailure) {
      checks.push({
        key: "database",
        label: "Database / RLS boundary",
        status: "fail",
        code: directClassified,
        detail: directError?.message || `Staging Data API check failed (${directClassified}).`
      });
    } else if (!directError && (directData?.length ?? 0) === 0) {
      checks.push({
        key: "database",
        label: "Database / RLS boundary",
        status: "fail",
        code: "direct_table_boundary_unproven",
        detail:
          "Direct anonymous stories SELECT returned HTTP 200 with 0 rows; authorization denial is unproven."
      });
    } else if (!directBoundaryClosed) {
      checks.push({
        key: "database",
        label: "Database / RLS boundary",
        status: "fail",
        code: directError ? directClassified ?? "rls_or_capability_error" : "direct_table_exposed",
        detail: directError
          ? directError.message
          : `Direct anonymous stories query exposed ${directData?.length ?? 0} rows.`
      });
    } else {
      const rpcResponse = await (supabase as any).rpc("newsroom_public_published_stories", {
        p_slug: null
      });
      const { data: pubData, error: pubError, status: pubStatus } = rpcResponse ?? {};

      if (pubError) {
        const rpcCode = classifyConnectivityError(pubError, pubStatus ?? null);
        checks.push({
          key: "database",
          label: "Database / RLS boundary",
          status: "fail",
          code: rpcCode,
          detail: `Public story projection failed: ${pubError.message}`
        });
      } else {
        checks.push({
          key: "database",
          label: "Database / RLS boundary",
          status: "pass",
          code: "data_api_and_public_rpc_reachable",
          detail: `PostgREST reachable; direct stories table fails closed and public projection returned ${Array.isArray(pubData) ? pubData.length : 0} rows (read-only public projection only; does not prove privileged Newsroom access).`
        });
      }
    }
  } catch (error) {
    const errCode = classifyConnectivityError(error, null);
    checks.push({
      key: "database",
      label: "Database / RLS boundary",
      status: "fail",
      code: errCode,
      detail: error instanceof Error ? error.message : String(error)
    });
  }

  try {
    const { data, error } = await supabase.storage
      .from("migrated-media")
      .list("", { limit: 1, offset: 0 });

    checks.push({
      key: "storage",
      label: "Public migrated media bucket",
      status: error ? "fail" : "pass",
      code: error ? classifyConnectivityError(error, null) : "storage_reachable",
      detail: error ? error.message : `Storage reachable; object sample count ${data?.length ?? 0}.`
    });
  } catch (error) {
    checks.push({
      key: "storage",
      label: "Public migrated media bucket",
      status: "fail",
      code: classifyConnectivityError(error, null),
      detail: error instanceof Error ? error.message : String(error)
    });
  }

  try {
    const { data, error } = await supabase.auth.getSession();
    checks.push({
      key: "session",
      label: "Session persistence & role boundary",
      status: error ? "fail" : "pass",
      code: error ? classifyConnectivityError(error, null) : "authenticated_role_required",
      detail: error
        ? error.message
        : data.session
          ? "A persisted staging session is present; privileged Newsroom actions still require server-verified active staff role."
          : "No active staging session; authenticated Newsroom access requires genuine staff login and server-verified role authority."
    });
  } catch (error) {
    checks.push({
      key: "session",
      label: "Session persistence & role boundary",
      status: "fail",
      code: classifyConnectivityError(error, null),
      detail: error instanceof Error ? error.message : String(error)
    });
  }

  return {
    status: checks.every((check) => check.status === "pass") ? "healthy" : "degraded",
    checkedAt,
    projectRef,
    authorityNote,
    checks
  };
}
