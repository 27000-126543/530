import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'marketing-platform-secret-key-2026';
const JWT_EXPIRES_IN = '24h';

export interface JwtPayload {
  userId: string;
  username: string;
  roleId: string;
  organizationId: string;
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

export function verifyToken(token: string): JwtPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as JwtPayload;
  } catch {
    return null;
  }
}
