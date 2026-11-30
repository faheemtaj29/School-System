/**
 * Signed links to one document — a fee challan, a student's result card or a class date
 * sheet — for parents who open it from WhatsApp/SMS without logging in. The token carries
 * the ids, an expiry and an HMAC of them, so a link can't be changed to reach another
 * document and old links stop working after a fixed period.
 */
import { createHmac, timingSafeEqual } from "crypto";
import { env } from "@/backend/config/env";

const DEFAULT_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days

/**
 * Tokens issued before expiry was added have no `exp` segment. They are accepted only
 * until this date so that teachers can re-send links, after which all links must expire.
 */
const LEGACY_TOKEN_ACCEPT_UNTIL = Date.parse("2027-01-01T00:00:00Z") / 1000;

function safeEqual(a: string, b: string) {
  const want = Buffer.from(a);
  const got = Buffer.from(b);
  return want.length === got.length && timingSafeEqual(want, got);
}

function challanSig(feeId: string, exp?: number) {
  const payload = exp === undefined ? `challan:${feeId}` : `challan:${feeId}:${exp}`;
  return createHmac("sha256", env.jwtSecret).update(payload).digest("base64url").slice(0, 22);
}

export function challanToken(feeId: string, ttlSeconds = DEFAULT_TTL_SECONDS) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  return `${feeId}.${exp}.${challanSig(feeId, exp)}`;
}

/** The fee id inside a valid, unexpired token, or null. */
export function verifyChallanToken(token: string) {
  const parts = String(token || "").split(".");
  const now = Math.floor(Date.now() / 1000);

  // New three-part format: <id>.<expiry unix seconds>.<signature>
  if (parts.length === 3) {
    const [feeId, expText, given] = parts;
    if (!/^[a-f0-9]{24}$/i.test(feeId || "") || !/^\d+$/.test(expText || "")) return null;
    if (Number(expText) <= now) return null;
    return safeEqual(challanSig(feeId, Number(expText)), given) ? feeId : null;
  }

  // Legacy two-part tokens, accepted temporarily during rollout only.
  if (parts.length === 2 && now < LEGACY_TOKEN_ACCEPT_UNTIL) {
    const [feeId, given] = parts;
    if (!/^[a-f0-9]{24}$/i.test(feeId || "") || !given) return null;
    return safeEqual(challanSig(feeId), given) ? feeId : null;
  }
  return null;
}

/** Full public URL of a challan, e.g. https://school.example.com/challan/<token>. */
export function challanUrl(baseUrl: string, feeId: string) {
  return `${baseUrl.replace(/\/$/, "")}/challan/${challanToken(feeId)}`;
}

/** Documents shared by link besides challans: r = result card (term, class, student), d = date sheet (term, class). */
export type ShareKind = "r" | "d";

function shareSig(kind: ShareKind, ids: string[], exp?: number) {
  const payload = exp === undefined ? `share:${kind}:${ids.join(":")}` : `share:${kind}:${ids.join(":")}:${exp}`;
  return createHmac("sha256", env.jwtSecret).update(payload).digest("base64url").slice(0, 22);
}

export function shareToken(kind: ShareKind, ids: string[], ttlSeconds = DEFAULT_TTL_SECONDS) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  return `${kind}-${ids.join("-")}.${exp}.${shareSig(kind, ids, exp)}`;
}

/** { kind, ids } for a valid, unexpired share token, or null. */
export function verifyShareToken(token: string) {
  const parts = String(token || "").split(".");
  const now = Math.floor(Date.now() / 1000);

  if (parts.length === 3) {
    const [head, expText, given] = parts;
    const [kind, ...ids] = String(head || "").split("-");
    if ((kind !== "r" && kind !== "d") || !ids.length || ids.some((x) => !/^[a-f0-9]{24}$/i.test(x))) return null;
    if (!/^\d+$/.test(expText || "") || Number(expText) <= now) return null;
    return safeEqual(shareSig(kind, ids, Number(expText)), given) ? { kind: kind as ShareKind, ids } : null;
  }

  if (parts.length === 2 && now < LEGACY_TOKEN_ACCEPT_UNTIL) {
    const [head, given] = parts;
    const [kind, ...ids] = String(head || "").split("-");
    if ((kind !== "r" && kind !== "d") || !given || !ids.length || ids.some((x) => !/^[a-f0-9]{24}$/i.test(x))) return null;
    return safeEqual(shareSig(kind, ids), given) ? { kind: kind as ShareKind, ids } : null;
  }
  return null;
}

export function shareUrl(baseUrl: string, kind: ShareKind, ids: string[]) {
  return `${baseUrl.replace(/\/$/, "")}/share/${shareToken(kind, ids)}`;
}
