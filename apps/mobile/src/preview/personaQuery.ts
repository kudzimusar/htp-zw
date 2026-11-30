import { OWNER_PREVIEW_PERSONAS } from "./newsroomPreviewData";

/**
 * Resolves a requested `?persona=` query parameter to a valid supported
 * Owner Preview persona ID, failing safely to `"owner"` for absent or
 * unrecognized values.
 */
export function resolveOwnerPreviewPersonaId(
  raw: string | string[] | null | undefined
): string {
  const candidate = Array.isArray(raw) ? raw[0] : raw;
  if (
    typeof candidate === "string" &&
    OWNER_PREVIEW_PERSONAS.some((persona) => persona.id === candidate)
  ) {
    return candidate;
  }
  return "owner";
}

/**
 * Extracts the `persona` query parameter from a URL search string.
 */
export function readPersonaFromSearch(
  search: string | null | undefined
): string | null {
  if (!search || typeof search !== "string") return null;
  try {
    const params = new URLSearchParams(search);
    return params.get("persona");
  } catch {
    return null;
  }
}
