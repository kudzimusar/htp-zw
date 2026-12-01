import Constants from "expo-constants";

export type AppEnvironment = "development" | "staging" | "production";
export type EditorialDataMode = "fixture" | "source-parity" | "staging" | "production";

type Extra = {
  environment?: AppEnvironment;
  product?: string;
  stagingSupabaseUrl?: string;
  stagingSupabasePublishableKey?: string;
};

const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

export const appEnvironment: AppEnvironment =
  extra.environment === "staging" || extra.environment === "production"
    ? extra.environment
    : "development";

const requestedMode = process.env.EXPO_PUBLIC_HEALTHTIMES_SERVICE_MODE;
export const editorialDataMode: EditorialDataMode =
  requestedMode === "fixture"
    ? "fixture"
    : requestedMode === "staging"
      ? "staging"
      : requestedMode === "production"
        ? "production"
        : "source-parity";

export const TRUSTED_STAGING_PROJECT_REF = "bzuvntbkevvuhfhqhkua" as const;
export const RETIRED_STAGING_PROJECT_REF = "gcdohgbmqhqwydgaxrcr" as const;
export const TRUSTED_STAGING_SUPABASE_ORIGIN =
  `https://${TRUSTED_STAGING_PROJECT_REF}.supabase.co` as const;

export type StagingUrlValidationResult =
  | { ok: true; normalizedOrigin: string; projectRef: string }
  | { ok: false; reason: string; projectRef: string | null };

/**
 * Pin staging access exclusively to the exact certified Supabase origin so
 * deceptive subdomain prefixes, userinfo, non-HTTPS, custom ports, or paths
 * fail closed before creating any client or issuing network requests.
 */
export function validateTrustedStagingSupabaseUrl(
  rawUrl: string,
  expectedProjectRef: string = TRUSTED_STAGING_PROJECT_REF
): StagingUrlValidationResult {
  if (typeof rawUrl !== "string") {
    return { ok: false, reason: "Missing Supabase URL.", projectRef: null };
  }
  const trimmed = rawUrl.trim();
  if (!trimmed || /\s/.test(trimmed)) {
    return { ok: false, reason: "Missing or whitespace-contaminated Supabase URL.", projectRef: null };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: "Malformed Supabase URL.", projectRef: null };
  }

  const schemeSep = trimmed.indexOf("://");
  const afterScheme = schemeSep >= 0 ? trimmed.slice(schemeSep + 3) : "";
  const rawAuthority = afterScheme.match(/^([^/?#]*)/)?.[1] ?? "";

  if (parsed.protocol !== "https:") {
    return { ok: false, reason: "Staging Supabase URL must use HTTPS.", projectRef: null };
  }
  if (parsed.username !== "" || parsed.password !== "" || rawAuthority.includes("@")) {
    return { ok: false, reason: "Staging Supabase URL must not contain userinfo.", projectRef: null };
  }
  if (parsed.port !== "" || rawAuthority.includes(":")) {
    return { ok: false, reason: "Staging Supabase URL must not specify a port.", projectRef: null };
  }
  if (parsed.pathname !== "/" && parsed.pathname !== "") {
    return { ok: false, reason: "Staging Supabase URL must not contain a path.", projectRef: null };
  }
  if (parsed.search !== "" || parsed.hash !== "" || trimmed.includes("?") || trimmed.includes("#")) {
    return {
      ok: false,
      reason: "Staging Supabase URL must not contain query parameters or fragments.",
      projectRef: null
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  const expectedRefNormalized = expectedProjectRef.trim().toLowerCase();
  const singleLabelSupabaseHost = hostname.match(/^([a-z0-9-]+)\.supabase\.co$/);
  const diagnosticRef = singleLabelSupabaseHost?.[1] ?? null;

  if (
    hostname === `${RETIRED_STAGING_PROJECT_REF}.supabase.co` ||
    hostname.startsWith(`${RETIRED_STAGING_PROJECT_REF}.`)
  ) {
    return {
      ok: false,
      reason: `Retired staging project '${RETIRED_STAGING_PROJECT_REF}' is forbidden.`,
      projectRef: diagnosticRef
    };
  }

  const trustedHost = `${TRUSTED_STAGING_PROJECT_REF}.supabase.co`;
  if (expectedRefNormalized !== TRUSTED_STAGING_PROJECT_REF || hostname !== trustedHost) {
    return {
      ok: false,
      reason: `Untrusted Supabase origin '${hostname}'; expected exact host '${trustedHost}'.`,
      projectRef: diagnosticRef
    };
  }

  return {
    ok: true,
    normalizedOrigin: TRUSTED_STAGING_SUPABASE_ORIGIN,
    projectRef: TRUSTED_STAGING_PROJECT_REF
  };
}

export function isValidStagingConfig(cfg: {
  url: string;
  publishableKey: string;
  expectedProjectRef?: string;
}): boolean {
  const urlCheck = validateTrustedStagingSupabaseUrl(
    cfg.url,
    cfg.expectedProjectRef ?? TRUSTED_STAGING_PROJECT_REF
  );
  return urlCheck.ok && cfg.publishableKey.trim().startsWith("sb_publishable_");
}

const rawStagingSupabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() || extra.stagingSupabaseUrl?.trim() || "";
const initialStagingUrlCheck = validateTrustedStagingSupabaseUrl(
  rawStagingSupabaseUrl,
  TRUSTED_STAGING_PROJECT_REF
);
const stagingSupabasePublishableKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  extra.stagingSupabasePublishableKey?.trim() || "";

export const stagingConfig = {
  url: initialStagingUrlCheck.ok ? initialStagingUrlCheck.normalizedOrigin : rawStagingSupabaseUrl,
  publishableKey: stagingSupabasePublishableKey,
  expectedProjectRef: TRUSTED_STAGING_PROJECT_REF
} as const;

export const hasStagingConfig = isValidStagingConfig(stagingConfig);

export function environmentSummary() {
  if (appEnvironment === "staging" && editorialDataMode === "staging") {
    return "STAGING APP • ACCEPTED MIGRATED CORPUS • LIVE STAGING PLATFORM";
  }
  if (appEnvironment === "staging" && editorialDataMode === "fixture") {
    return "STAGING APP • FIXTURE EDITORIAL DATA • LIVE STAGING PLATFORM";
  }
  if (editorialDataMode === "source-parity") {
    return appEnvironment === "staging"
      ? "STAGING APP • READ-ONLY PUBLIC SOURCE PARITY • LIVE STAGING PLATFORM"
      : "DEVELOPMENT • READ-ONLY PUBLIC SOURCE PARITY • NOT MIGRATION COMPLETE";
  }
  if (appEnvironment === "production") {
    return "PRODUCTION";
  }
  return "DEVELOPMENT • FIXTURE DATA • NOT PRODUCTION";
}
