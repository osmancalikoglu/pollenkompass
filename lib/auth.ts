import jwt from "jsonwebtoken";
import type { User } from "./db";

function jwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not configured");
  return secret;
}

export function signAccessToken(payload: Record<string, unknown>): string {
  return jwt.sign(payload, jwtSecret(), { algorithm: "HS256" });
}

export function signUser(user: User): User & { access_token: string } {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const token = signAccessToken({
    sub: user.sub,
    id: user.id,
    roles: JSON.parse(user.roles),
    iat: nowSeconds,
    exp: nowSeconds + 12 * 60 * 60,
  });
  return { ...user, access_token: token };
}

export interface AccessTokenPayload {
  sub: string;
  id: number;
  roles: string[];
  iat: number;
  exp: number;
}

export function verifyAccessToken(token: string): AccessTokenPayload | null {
  try {
    return jwt.verify(token, jwtSecret(), { algorithms: ["HS256"] }) as AccessTokenPayload;
  } catch {
    return null;
  }
}

export function readBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return null;
  return header.slice("Bearer ".length);
}

export function requireUserId(request: Request): number | null {
  const token = readBearerToken(request);
  if (!token) return null;
  const payload = verifyAccessToken(token);
  return payload?.id ?? null;
}

export interface IdpClaims {
  sub: string;
  username: string;
  email: string | null;
  name: string | null;
  given_name: string | null;
  family_name: string | null;
}

/** IDP'nin `access_token`'ının orta (payload) kısmını base64 decode eder — imza doğrulaması yapmaz, sadece claim okur. */
export function decodeIdpAccessToken(idpAccessToken: string): IdpClaims {
  const parts = idpAccessToken.split(".");
  if (parts.length < 2) throw new Error("Geçersiz IDP access_token formatı");
  const payloadJson = Buffer.from(parts[1], "base64url").toString("utf8");
  const payload = JSON.parse(payloadJson) as Record<string, unknown>;
  return {
    sub: String(payload.sub),
    username: String(payload.preferred_username ?? payload.sub),
    email: (payload.email as string) ?? null,
    name: (payload.name as string) ?? null,
    given_name: (payload.given_name as string) ?? null,
    family_name: (payload.family_name as string) ?? null,
  };
}
