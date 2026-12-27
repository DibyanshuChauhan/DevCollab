import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { Types } from 'mongoose';
import { ENV } from '../config/env.js';
import { RefreshSession } from '../models/RefreshSession.js';
import { PlatformRole, TokenPayload } from '../types/index.js';

export const hashToken = (token: string): string => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

export const generateAccessToken = (payload: TokenPayload): string => {
  return jwt.sign(payload, ENV.JWT_ACCESS_SECRET, {
    expiresIn: ENV.JWT_ACCESS_EXPIRES_IN as any,
  });
};

export const generateRefreshToken = (): string => {
  return crypto.randomBytes(40).toString('hex');
};

export const verifyAccessToken = (token: string): TokenPayload => {
  return jwt.verify(token, ENV.JWT_ACCESS_SECRET) as TokenPayload;
};

export const createRefreshSession = async (
  userId: Types.ObjectId | string
): Promise<string> => {
  const rawToken = generateRefreshToken();
  const tokenHash = hashToken(rawToken);

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + ENV.JWT_REFRESH_EXPIRES_DAYS);

  await RefreshSession.create({
    userId,
    tokenHash,
    expiresAt,
  });

  return rawToken;
};

export const rotateRefreshSession = async (
  rawToken: string
): Promise<{ newRefreshToken: string; userId: Types.ObjectId } | null> => {
  const currentHash = hashToken(rawToken);

  const session = await RefreshSession.findOne({
    tokenHash: currentHash,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  });

  if (!session) {
    return null;
  }

  // Revoke the old session
  session.revokedAt = new Date();
  await session.save();

  // Issue new refresh session
  const newRawToken = await createRefreshSession(session.userId);

  return {
    newRefreshToken: newRawToken,
    userId: session.userId,
  };
};

export const revokeRefreshSession = async (rawToken: string): Promise<boolean> => {
  const currentHash = hashToken(rawToken);
  const result = await RefreshSession.updateOne(
    { tokenHash: currentHash, revokedAt: null },
    { revokedAt: new Date() }
  );
  return result.modifiedCount > 0;
};

export const revokeAllUserSessions = async (userId: Types.ObjectId | string): Promise<void> => {
  await RefreshSession.updateMany(
    { userId, revokedAt: null },
    { revokedAt: new Date() }
  );
};
