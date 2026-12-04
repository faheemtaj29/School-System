/**
 * Environment configuration.
 * All process.env reads for the backend should go through here.
 */
export const env = {
  get publicBaseUrl() {
    return process.env.PUBLIC_BASE_URL || "";
  },
  get mongodbUri() {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
      throw new Error("Missing MONGODB_URI in .env.local");
    }
    return uri;
  },

  get jwtSecret() {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error("Missing JWT_SECRET in .env.local");
    }
    // A guessable signing secret lets anyone forge an admin session.
    if (
      process.env.NODE_ENV === "production" &&
      (secret.length < 32 || secret.startsWith("change-me"))
    ) {
      throw new Error("JWT_SECRET is too weak for production (use 32+ random characters)");
    }
    return secret;
  },

  get isProd() {
    return process.env.NODE_ENV === "production";
  },

  get setupKey() {
    return process.env.SCHOOL_SETUP_KEY;
  },

  /** Only trust X-Forwarded-For / X-Real-IP when deployed behind a known reverse proxy. */
  get trustProxy() {
    return process.env.TRUST_PROXY === "1" || process.env.TRUST_PROXY?.toLowerCase() === "true";
  },

  /**
   * Windows LAN installs serve plain HTTP on the private network. Secure cookies are
   * correct for HTTPS, but they break login on trusted plain-HTTP LAN deployments.
   */
  get trustedLanHttp() {
    const value = process.env.SCHOOL_TRUSTED_LAN_HTTP;
    return value === "1" || value?.toLowerCase() === "true";
  },

  /** Optional school-controlled OCR gateway for image-only scanned books. */
  get ocrServiceUrl() {
    return process.env.OCR_SERVICE_URL || "";
  },
  get ocrServiceToken() {
    return process.env.OCR_SERVICE_TOKEN || "";
  },

  /** Session cookie lifetime in seconds (7 days). */
  sessionMaxAge: 60 * 60 * 24 * 7,
} as const;
