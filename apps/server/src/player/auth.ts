import jwt from 'jsonwebtoken';
import { randomUUID, randomBytes, scrypt } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-do-not-use-in-production';

export interface AuthResult {
  success: boolean;
  playerId?: string;
  error?: string;
}

/** Generate a JWT token for a player. */
export function generateToken(playerId: string, isGuest: boolean = false): string {
  return jwt.sign({ playerId, isGuest, iat: Math.floor(Date.now() / 1000) }, JWT_SECRET, {
    expiresIn: '7d',
  });
}

/** Verify a JWT token and extract player ID. */
export function verifyToken(token: string): AuthResult {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { playerId: string };
    return { success: true, playerId: decoded.playerId };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Invalid token' };
  }
}

/** Generate a guest player ID. */
export function generateGuestId(): string {
  return `guest-${randomUUID().slice(0, 8)}`;
}

/** Verify authentication - handles both JWT and guest mode. */
export async function verifyAuth(token: string, _channel: string): Promise<AuthResult> {
  if (!token) {
    const guestId = generateGuestId();
    return { success: true, playerId: guestId };
  }

  if (token.startsWith('guest:')) {
    const guestId = token.slice('guest:'.length);
    return { success: true, playerId: guestId };
  }

  return verifyToken(token);
}

/** Hash a password using crypto.scrypt. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const hash = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${salt}:${hash.toString('hex')}`;
}

/** Verify a password against a hash. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(':');
  const hashBuffer = Buffer.from(hash, 'hex');
  const derivedKey = (await scryptAsync(password, salt, 64)) as Buffer;
  return hashBuffer.length === derivedKey.length && derivedKey.equals(hashBuffer);
}
