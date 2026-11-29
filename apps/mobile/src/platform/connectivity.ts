import type { PlatformConnectivityCheck, PlatformConnectivityReport } from "../domain/models";
import { getStagingSupabaseClient } from "./supabase";
import { hasStagingConfig, stagingConfig } from "./config";

function projectRefFromUrl(url: string) {
  try {
    const host = new URL(url).hostname;
    return host.split(".")[0] ?? null;
  } catch {
    return null;
  }
}

async function fetchWithTimeout(input: string, init: RequestInit, timeoutMs = 8000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

export async function checkStagingConnectivity(): Promise<PlatformConnectivityReport> {
  const checkedAt = new Date().toISOString();
  const projectRef = projectRefFromUrl(stagingConfig.url);
  const checks: PlatformConnectivityCheck[] = [];

  if (!hasStagingConfig || projectRef !== stagingConfig.expectedProjectRef) {
    checks.push({
      key: "configuration",
      label: "Staging configuration",
      status: "fail",
      detail: "Expected HealthTimes Staging URL and modern publishable key are not configured."
    });
    return { status: "misconfigured", checkedAt, projectRef, checks };
  }

  checks.push({
    key: "configuration",
    label: "Staging configuration",
    status: "pass",
    detail: "Configured for the certified HealthTimes Staging project."
  });

  const headers = {
    apikey: stagingConfig.publishableKey,
    Authorization: `Bearer ${stagingConfig.publishableKey}`
  };

  try {
    const response = await fetchWithTimeout(
      `${stagingConfig.url}/auth/v1/settings`,
      { headers }
    );
    checks.push({
      key: "auth",
      label: "Auth service",
      status: response.ok ? "pass" : "fail",
      detail: response.ok
        ? "Supabase Auth settings endpoint is reachable."
        : `Auth endpoint returned HTTP ${response.status}.`
    });
  } catch (error) {
    checks.push({
      key: "auth",
      label: "Auth service",
      status: "fail",
      detail: error instanceof Error ? error.message : String(error)
    });
  }

  const supabase = getStagingSupabaseClient();

  try {
    const { data: directData, error: directError, status: directStatus } = await supabase
      .from("stories")
      .select("id")
      .limit(1);
    const directBoundaryClosed =
      directError?.code === "42501" ||
      directStatus === 401 ||
      directStatus === 403 ||
      /permission denied/i.test(directError?.message ?? "") ||
      (!directError && (directData?.length ?? 0) === 0);

    if (!directBoundaryClosed) {
      checks.push({
        key: "database",
        label: "Database / RLS boundary",
        status: "fail",
        detail: directError
          ? directError.message
          : `Direct anonymous stories query exposed ${directData?.length ?? 0} rows.`
      });
    } else {
      const { data: pubData, error: pubError } = await (supabase as any).rpc(
        "newsroom_public_published_stories",
        { p_slug: null }
      );
      checks.push({
        key: "database",
        label: "Database / RLS boundary",
        status: pubError ? "fail" : "pass",
        detail: pubError
          ? `Public story projection failed: ${pubError.message}`
          : `PostgREST reachable; direct stories table fails closed and public projection returned ${Array.isArray(pubData) ? pubData.length : 0} rows.`
      });
    }
  } catch (error) {
    checks.push({
      key: "database",
      label: "Database / RLS boundary",
      status: "fail",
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
      detail: error
        ? error.message
        : `Storage reachable; object sample count ${data?.length ?? 0}.`
    });
  } catch (error) {
    checks.push({
      key: "storage",
      label: "Public migrated media bucket",
      status: "fail",
      detail: error instanceof Error ? error.message : String(error)
    });
  }

  try {
    const { data, error } = await supabase.auth.getSession();
    checks.push({
      key: "session",
      label: "Session persistence baseline",
      status: error ? "fail" : "pass",
      detail: error
        ? error.message
        : data.session
          ? "A persisted staging session is available."
          : "No active staging session; persistence provider initialized successfully."
    });
  } catch (error) {
    checks.push({
      key: "session",
      label: "Session persistence baseline",
      status: "fail",
      detail: error instanceof Error ? error.message : String(error)
    });
  }

  return {
    status: checks.every((check) => check.status === "pass") ? "healthy" : "degraded",
    checkedAt,
    projectRef,
    checks
  };
}
