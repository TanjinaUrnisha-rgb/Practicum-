import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { AccessTokenConfig } from "../../config/auth-config.js";
import { accountRoles, normalizeAccountId } from "../users/user.rules.js";
import { type AccountRole } from "../users/user.types.js";
export class InvalidAccessTokenError extends Error {
  constructor() {
    super("Invalid access token");
  }
}
export interface AccessClaims {
  iss: string;
  aud: string;
  sub: string;
  role: AccountRole;
  jti: string;
  sid: string;
  token_use: "access";
  ver: 2;
  iat: number;
  nbf: number;
  exp: number;
}
const encode = (v: unknown) =>
  Buffer.from(JSON.stringify(v)).toString("base64url");
const header = encode({ alg: "HS256", typ: "JWT" });
const claimKeys = [
  "iss",
  "aud",
  "sub",
  "role",
  "jti",
  "sid",
  "token_use",
  "ver",
  "iat",
  "nbf",
  "exp",
]
  .sort()
  .join(",");
function decode(segment: string): unknown {
  const b = Buffer.from(segment, "base64url");
  if (b.toString("base64url") !== segment) throw new InvalidAccessTokenError();
  return JSON.parse(b.toString("utf8")) as unknown;
}
// Narrow internal HS256 format. Version 2 requires a persisted session identifier.
export const sessionIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export function createAccessTokens(config: AccessTokenConfig, now = Date.now) {
  if (
    config.key.length !== 32 ||
    !Number.isSafeInteger(config.ttlSeconds) ||
    config.ttlSeconds < 60 ||
    config.ttlSeconds > 900 ||
    !config.issuer ||
    !config.audience
  )
    throw new Error("Invalid access token configuration");
  const key = Buffer.from(config.key),
    { issuer, audience, ttlSeconds } = config;
  const sign = (input: string) =>
    createHmac("sha256", key).update(input, "ascii").digest();
  const time = () => Math.floor(now() / 1000);
  return {
    issue(id: string, role: AccountRole, sid: string) {
      const sub = normalizeAccountId(id),
        iat = time();
      if (
        !sessionIdPattern.test(sid) ||
        !accountRoles.includes(role) ||
        !Number.isSafeInteger(iat) ||
        iat < 0
      )
        throw new InvalidAccessTokenError();
      const claims: AccessClaims = {
        iss: issuer,
        aud: audience,
        sub,
        role,
        jti: randomUUID(),
        sid,
        token_use: "access",
        ver: 2,
        iat,
        nbf: iat,
        exp: iat + ttlSeconds,
      };
      const input = `${header}.${encode(claims)}`;
      return {
        accessToken: `${input}.${sign(input).toString("base64url")}`,
        tokenType: "Bearer" as const,
        expiresIn: ttlSeconds,
      };
    },
    verify(token: unknown): AccessClaims {
      try {
        if (
          typeof token !== "string" ||
          token.length > 4096 ||
          !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)
        )
          throw new InvalidAccessTokenError();
        const [h, p, s] = token.split(".");
        if (h !== header || !p || !s) throw new InvalidAccessTokenError();
        const signature = Buffer.from(s, "base64url"),
          expected = sign(`${h}.${p}`);
        if (
          signature.length !== expected.length ||
          signature.toString("base64url") !== s ||
          !timingSafeEqual(signature, expected)
        )
          throw new InvalidAccessTokenError();
        const decoded = decode(p);
        if (
          !decoded ||
          typeof decoded !== "object" ||
          Array.isArray(decoded) ||
          Object.keys(decoded).sort().join(",") !== claimKeys
        )
          throw new InvalidAccessTokenError();
        const c = decoded as AccessClaims,
          t = time();
        if (
          c.iss !== issuer ||
          c.aud !== audience ||
          normalizeAccountId(c.sub) !== c.sub ||
          !accountRoles.includes(c.role) ||
          typeof c.jti !== "string" ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
            c.jti,
          ) ||
          typeof c.sid !== "string" ||
          !sessionIdPattern.test(c.sid) ||
          c.token_use !== "access" ||
          c.ver !== 2 ||
          ![c.iat, c.nbf, c.exp, t].every(Number.isSafeInteger) ||
          c.iat < 0 ||
          c.iat !== c.nbf ||
          c.iat > t ||
          c.exp <= t ||
          c.exp - c.iat !== ttlSeconds
        )
          throw new InvalidAccessTokenError();
        return c;
      } catch {
        throw new InvalidAccessTokenError();
      }
    },
  };
}
