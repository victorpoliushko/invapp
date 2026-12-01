import { UnauthorizedException } from '@nestjs/common';
import { createPublicKey, JsonWebKey, KeyObject } from 'crypto';
import * as jwt from 'jsonwebtoken';

const APPLE_ISSUER = 'https://appleid.apple.com';
const APPLE_KEYS_URL = `${APPLE_ISSUER}/auth/keys`;
const KEYS_TTL_MS = 24 * 60 * 60 * 1000;

// Bundle IDs allowed as the token audience. Expo Go signs in as host.exp.Exponent.
const audiences = () =>
  (process.env.APPLE_AUDIENCES ?? 'com.poliushko.invapp,host.exp.Exponent')
    .split(',')
    .map((a) => a.trim())
    .filter(Boolean);

let keys: { byKid: Map<string, KeyObject>; fetchedAt: number } | null = null;

async function appleKey(kid: string): Promise<KeyObject> {
  if (!keys || Date.now() - keys.fetchedAt > KEYS_TTL_MS || !keys.byKid.has(kid)) {
    const res = await fetch(APPLE_KEYS_URL);
    if (!res.ok) throw new UnauthorizedException('Could not verify Apple sign-in');
    const { keys: jwks } = (await res.json()) as { keys: (JsonWebKey & { kid: string })[] };
    keys = { byKid: new Map(jwks.map((k) => [k.kid, createPublicKey({ key: k, format: 'jwk' })])), fetchedAt: Date.now() };
  }
  const key = keys.byKid.get(kid);
  if (!key) throw new UnauthorizedException('Invalid Apple sign-in');
  return key;
}

export type AppleIdentity = { sub: string; email: string };

// Verifies the identity token from Sign in with Apple (signature, issuer,
// audience, expiry) and returns the user's Apple ID and email.
export async function verifyAppleIdentityToken(token: string): Promise<AppleIdentity> {
  const decoded = jwt.decode(token, { complete: true });
  const kid = decoded && typeof decoded === 'object' ? decoded.header.kid : undefined;
  if (!kid) throw new UnauthorizedException('Invalid Apple sign-in');

  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(token, await appleKey(kid), {
      algorithms: ['RS256'],
      issuer: APPLE_ISSUER,
      audience: audiences() as [string, ...string[]],
    }) as jwt.JwtPayload;
  } catch {
    throw new UnauthorizedException('Invalid Apple sign-in');
  }

  const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
  if (!payload.sub || !email) throw new UnauthorizedException('Apple did not share an email address');
  return { sub: payload.sub, email };
}
