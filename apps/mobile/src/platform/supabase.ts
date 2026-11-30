import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { Platform } from "react-native";
import type { Database } from "../generated/database.types";
import {
  hasStagingConfig,
  isValidStagingConfig,
  stagingConfig,
  validateTrustedStagingSupabaseUrl
} from "./config";
import { healthTimesAuthStorage } from "../security/auth-storage";

let client: SupabaseClient<Database> | null = null;

/**
 * Construct a staging Supabase client only after verifying exact origin pinning
 * and publishable key prefix so no untrusted origin reaches createClient.
 */
export function createValidatedStagingSupabaseClient(
  cfg: { url: string; publishableKey: string; expectedProjectRef?: string } = stagingConfig,
  clientFactory: typeof createClient = createClient
): SupabaseClient<Database> {
  const urlCheck = validateTrustedStagingSupabaseUrl(cfg.url, cfg.expectedProjectRef);
  if (!urlCheck.ok || !isValidStagingConfig(cfg)) {
    const detail = urlCheck.ok ? "Missing valid sb_publishable_ key." : urlCheck.reason;
    throw new Error(`HealthTimes staging Supabase configuration is missing or invalid: ${detail}`);
  }

  return clientFactory<Database>(urlCheck.normalizedOrigin, cfg.publishableKey.trim(), {
    auth: {
      storage: healthTimesAuthStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: Platform.OS === "web"
    },
    global: {
      headers: {
        "x-healthtimes-client": "reader-nm06"
      }
    }
  });
}

export function getStagingSupabaseClient(): SupabaseClient<Database> {
  if (!hasStagingConfig) {
    throw new Error("HealthTimes staging Supabase configuration is missing or invalid.");
  }

  if (!client) {
    client = createValidatedStagingSupabaseClient(stagingConfig);
  }

  return client;
}
