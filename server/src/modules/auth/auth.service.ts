import { randomUUID } from 'node:crypto';
import { AppError } from '../../utils/AppError.js';
import { ACCESS_TOKEN_EXPIRES_IN_SECONDS, signAccessToken } from '../../utils/jwt.js';
import { hashPassword, verifyPassword } from '../../utils/password.js';
import {
  generateRefreshToken,
  getRefreshTokenExpiresAt,
  hashRefreshToken,
} from '../../utils/refreshToken.js';
import {
  createAuthSession,
  createEmailConflictError,
  createUser,
  findUserByEmail,
  findUserWithPasswordByEmail,
  revokeAllUserAuthSessions,
  revokeAuthSessionByTokenHash,
  rotateAuthSession,
  type PublicUser,
  type UserWithPassword,
} from './auth.repository.js';
import { normalizeEmail, type LoginInput, type RegisterInput } from './auth.schema.js';

export interface AuthSessionResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: PublicUser;
  refreshToken: string;
}

function createInvalidCredentialsError(): AppError {
  return new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
}

function createInvalidRefreshTokenError(): AppError {
  return new AppError('Invalid or expired refresh token', 401, 'INVALID_REFRESH_TOKEN');
}

function toPublicUser(userRecord: UserWithPassword): PublicUser {
  return {
    id: userRecord.id,
    name: userRecord.name,
    email: userRecord.email,
    role: userRecord.role,
    createdAt: userRecord.createdAt,
  };
}

function buildAuthSessionResponse(user: PublicUser, refreshToken: string): AuthSessionResponse {
  const accessToken = signAccessToken({
    userId: user.id,
    role: user.role,
  });

  return {
    accessToken,
    tokenType: 'Bearer',
    expiresIn: ACCESS_TOKEN_EXPIRES_IN_SECONDS,
    user,
    refreshToken,
  };
}

export async function registerUser(input: RegisterInput): Promise<PublicUser> {
  const normalizedEmail = normalizeEmail(input.email);

  const existingUser = await findUserByEmail(normalizedEmail);
  if (existingUser) {
    throw createEmailConflictError();
  }

  const passwordHash = await hashPassword(input.password);

  return createUser({
    name: input.name,
    email: normalizedEmail,
    passwordHash,
  });
}

export async function loginUser(input: LoginInput): Promise<AuthSessionResponse> {
  const normalizedEmail = normalizeEmail(input.email);
  const userRecord = await findUserWithPasswordByEmail(normalizedEmail);

  if (!userRecord) {
    throw createInvalidCredentialsError();
  }

  const isPasswordValid = await verifyPassword(userRecord.passwordHash, input.password);
  if (!isPasswordValid) {
    throw createInvalidCredentialsError();
  }

  const user = toPublicUser(userRecord);
  const refreshToken = generateRefreshToken();
  await createAuthSession({
    userId: user.id,
    familyId: randomUUID(),
    tokenHash: hashRefreshToken(refreshToken),
    expiresAt: getRefreshTokenExpiresAt(),
  });

  return buildAuthSessionResponse(user, refreshToken);
}

function extractNonEmptyToken(rawToken: unknown): string | null {
  if (typeof rawToken !== 'string' || rawToken.trim().length === 0) {
    return null;
  }
  return rawToken;
}

export async function refreshSession(rawRefreshToken: unknown): Promise<AuthSessionResponse> {
  const token = extractNonEmptyToken(rawRefreshToken);
  if (!token) {
    throw createInvalidRefreshTokenError();
  }

  const currentTokenHash = hashRefreshToken(token);
  const nextRefreshToken = generateRefreshToken();

  const rotationResult = await rotateAuthSession({
    currentTokenHash,
    nextTokenHash: hashRefreshToken(nextRefreshToken),
    nextExpiresAt: getRefreshTokenExpiresAt(),
  });

  if (rotationResult.status !== 'rotated') {
    throw createInvalidRefreshTokenError();
  }

  return buildAuthSessionResponse(rotationResult.user, nextRefreshToken);
}

export async function logoutCurrentSession(rawRefreshToken: unknown): Promise<void> {
  const token = extractNonEmptyToken(rawRefreshToken);
  if (!token) {
    return;
  }

  await revokeAuthSessionByTokenHash(hashRefreshToken(token));
}

export async function logoutAllUserSessions(userId: string): Promise<{ revokedCount: number }> {
  const revokedCount = await revokeAllUserAuthSessions(userId);
  return { revokedCount };
}
