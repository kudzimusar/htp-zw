/**
 * HealthTimes COM-01 Cloudflare Email Routing Worker
 *
 * Parses inbound RFC-5322 MIME mail routed from an isolated subdomain
 * (e.g. `reply.healthtimes.co.zw`) or controlled host forward without disturbing
 * apex `healthtimes.co.zw` MX records, signs the normalized JSON payload with
 * HMAC-SHA256 (`sha256=<hex>`), enforces size/body bounds, handles duplicates
 * idempotently, and fails closed with safe non-leaking rejections/dead-letter metadata.
 */

export const DEFAULT_MAX_RAW_EMAIL_BYTES = 2 * 1024 * 1024;
export const MAX_SUBJECT_CHARS = 500;
export const MAX_TEXT_CHARS = 200_000;

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(String(text || ""));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return toHex(digest);
}

export async function signInboundPayload(secret, rawBody) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(String(secret || "")),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(String(rawBody || ""))
  );
  return `sha256=${toHex(sig)}`;
}

function parseAddressHeader(value) {
  const raw = String(value || "").trim();
  if (!raw) return { name: "", email: "" };
  const angleMatch = raw.match(/^(.*?)\s*<([^>]+)>/);
  if (angleMatch) {
    return {
      name: angleMatch[1].replace(/^["']|["']$/g, "").trim(),
      email: angleMatch[2].trim().toLowerCase()
    };
  }
  const emailMatch = raw.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return {
    name: "",
    email: emailMatch ? emailMatch[0].toLowerCase() : raw.toLowerCase()
  };
}

function unfoldHeaders(headerBlock) {
  const headers = new Map();
  const lines = String(headerBlock || "").replace(/\r\n/g, "\n").split("\n");
  let currentName = "";
  let currentValue = "";
  for (const line of lines) {
    if (/^[ \t]+/.test(line) && currentName) {
      currentValue += " " + line.trim();
    } else {
      if (currentName) {
        headers.set(currentName, currentValue.trim());
      }
      const colonIdx = line.indexOf(":");
      if (colonIdx > 0) {
        currentName = line.slice(0, colonIdx).trim().toLowerCase();
        currentValue = line.slice(colonIdx + 1).trim();
      } else {
        currentName = "";
        currentValue = "";
      }
    }
  }
  if (currentName) {
    headers.set(currentName, currentValue.trim());
  }
  return headers;
}

function decodeQuotedPrintable(input) {
  return String(input || "")
    .replace(/=\r?\n/g, "")
    .replace(/=([0-9A-F]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function decodeBase64Text(input) {
  try {
    const clean = String(input || "").replace(/\s+/g, "");
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  } catch {
    return String(input || "");
  }
}

function extractBodyPart(bodyText, contentTypeHeader, transferEncodingHeader) {
  const contentType = String(contentTypeHeader || "");
  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^\s;]+))/i);
  if (!boundaryMatch) {
    const enc = String(transferEncodingHeader || "").toLowerCase();
    if (enc.includes("base64")) return decodeBase64Text(bodyText).trim();
    if (enc.includes("quoted-printable")) return decodeQuotedPrintable(bodyText).trim();
    return String(bodyText || "").trim();
  }

  const boundary = boundaryMatch[1] || boundaryMatch[2];
  const segments = String(bodyText || "").split(`--${boundary}`);
  let htmlFallback = "";
  for (const segment of segments) {
    const trimmed = segment.trim();
    if (!trimmed || trimmed === "--") continue;
    const sepMatch = segment.match(/\r?\n\r?\n/);
    if (!sepMatch || typeof sepMatch.index !== "number") continue;
    const partHeaders = unfoldHeaders(segment.slice(0, sepMatch.index));
    const partBody = segment.slice(sepMatch.index + sepMatch[0].length);
    const partType = String(partHeaders.get("content-type") || "text/plain").toLowerCase();
    const partEnc = String(partHeaders.get("content-transfer-encoding") || "").toLowerCase();

    if (partType.includes("multipart/")) {
      const nested = extractBodyPart(partBody, partHeaders.get("content-type"), partEnc);
      if (nested) return nested;
    } else if (partType.includes("text/plain")) {
      return extractBodyPart(partBody, partType, partEnc);
    } else if (partType.includes("text/html") && !htmlFallback) {
      const decodedHtml = extractBodyPart(partBody, partType, partEnc);
      htmlFallback = decodedHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    }
  }
  return htmlFallback;
}

function selectRecipientAddress(message, headers, parsedToEmail) {
  const candidates = [
    message?.to,
    headers.get("x-original-to"),
    headers.get("delivered-to"),
    parsedToEmail
  ]
    .map((v) => parseAddressHeader(v).email)
    .filter((email) => email && email.includes("@"));

  const replyMatch = candidates.find((email) =>
    /^reply\+[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}@/i.test(email)
  );
  return replyMatch || candidates[0] || "";
}

export function parseRawEmail(rawText, message = {}) {
  const raw = String(rawText || "");
  const sepMatch = raw.match(/\r?\n\r?\n/);
  const headerRaw = sepMatch && typeof sepMatch.index === "number" ? raw.slice(0, sepMatch.index) : raw;
  const bodyRaw = sepMatch && typeof sepMatch.index === "number"
    ? raw.slice(sepMatch.index + sepMatch[0].length)
    : "";

  const headers = unfoldHeaders(headerRaw);
  const parsedFrom = parseAddressHeader(headers.get("from") || "");
  const parsedTo = parseAddressHeader(headers.get("to") || "");

  return {
    subject: String(headers.get("subject") || "(no subject)").slice(0, MAX_SUBJECT_CHARS),
    messageId: String(headers.get("message-id") || "").trim().slice(0, 320),
    inReplyTo: String(headers.get("in-reply-to") || "").trim().slice(0, 320),
    fromName: parsedFrom.name.slice(0, 200),
    fromEmail: parsedFrom.email.slice(0, 320),
    toEmail: selectRecipientAddress(message, headers, parsedTo.email).slice(0, 320),
    text: extractBodyPart(
      bodyRaw,
      headers.get("content-type") || "text/plain",
      headers.get("content-transfer-encoding") || ""
    ).slice(0, MAX_TEXT_CHARS)
  };
}

export async function buildInboundEnvelope(message, parsed, rawEmailText) {
  const fromAddress = String(message?.from || parsed.fromEmail || "").trim().toLowerCase();
  const toAddress = String(parsed.toEmail || message?.to || "").trim().toLowerCase();
  const messageId = String(parsed.messageId || "").trim();
  const eventId = messageId || `cf:${await sha256Hex(rawEmailText)}`;

  return {
    from: fromAddress,
    fromName: parsed.fromName || fromAddress,
    to: toAddress,
    subject: String(parsed.subject || "(no subject)").slice(0, MAX_SUBJECT_CHARS),
    text: String(parsed.text || "").slice(0, MAX_TEXT_CHARS),
    messageId,
    inReplyTo: parsed.inReplyTo || "",
    eventId
  };
}

async function recordDeadLetterMetadata(env, record) {
  if (!env?.DEAD_LETTER_KV || typeof env.DEAD_LETTER_KV.put !== "function") return;
  try {
    const key = `dlq:${Date.now()}:${record.eventId || "unknown"}`;
    await env.DEAD_LETTER_KV.put(key, JSON.stringify(record), { expirationTtl: 604800 });
  } catch {
    // Non-fatal metadata logging failure must never override safe mail rejection.
  }
}

export default {
  async email(message, env) {
    const secret = String(env?.COM01_INBOUND_WEBHOOK_SECRET || "").trim();
    const targetUrl = String(env?.HEALTHTIMES_INBOUND_URL || "").trim();
    if (!secret || !targetUrl) {
      message.setReject("Inbound mail routing is not configured.");
      return { ok: false, rejected: true, reason: "MISSING_CONFIG" };
    }

    const maxBytes = Number(env?.MAX_RAW_EMAIL_BYTES) > 0
      ? Number(env.MAX_RAW_EMAIL_BYTES)
      : DEFAULT_MAX_RAW_EMAIL_BYTES;

    try {
      const rawBuffer = await new Response(message.raw).arrayBuffer();
      if (rawBuffer.byteLength > maxBytes) {
        message.setReject("Inbound email exceeds maximum allowed size.");
        return {
          ok: false,
          rejected: true,
          reason: "MESSAGE_TOO_LARGE",
          byteLength: rawBuffer.byteLength
        };
      }

      const rawText = new TextDecoder("utf-8", { fatal: false }).decode(rawBuffer);
      const parsed = parseRawEmail(rawText, message);
      const envelope = await buildInboundEnvelope(message, parsed, rawText);

      if (!envelope.from || !envelope.to) {
        message.setReject("Missing required sender or recipient address.");
        return { ok: false, rejected: true, reason: "INVALID_ADDRESS" };
      }

      const rawBody = JSON.stringify(envelope);
      const signature = await signInboundPayload(secret, rawBody);

      const response = await fetch(targetUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-healthtimes-signature": signature,
          "x-healthtimes-event-id": envelope.eventId
        },
        body: rawBody
      });

      if (!response.ok) {
        const isTransient = response.status >= 500 || response.status === 429;
        await recordDeadLetterMetadata(env, {
          eventId: envelope.eventId,
          to: envelope.to,
          status: response.status,
          transient: isTransient,
          recordedAt: new Date().toISOString()
        });
        message.setReject(
          isTransient
            ? "Temporary inbound processing failure; please retry shortly."
            : "Inbound email could not be accepted by destination."
        );
        return {
          ok: false,
          rejected: true,
          transient: isTransient,
          status: response.status,
          eventId: envelope.eventId
        };
      }

      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      return {
        ok: true,
        status: response.status,
        duplicate: Boolean(payload?.data?.duplicate),
        eventId: envelope.eventId
      };
    } catch {
      await recordDeadLetterMetadata(env, {
        eventId: null,
        transient: true,
        reason: "FORWARD_EXCEPTION",
        recordedAt: new Date().toISOString()
      });
      message.setReject("Temporary inbound mail forwarding failure.");
      return {
        ok: false,
        rejected: true,
        transient: true,
        reason: "FORWARD_EXCEPTION"
      };
    }
  }
};
