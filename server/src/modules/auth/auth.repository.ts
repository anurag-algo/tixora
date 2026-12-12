import { Role } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../utils/AppError.js';
import { withPrismaErrorMapping } from '../../utils/prismaErrors.js';

export const EMAIL_CONFLICT_MESSAGE = 'An account with this email already exists';
export const EMAIL_CONFLICT_CODE = 'EMAIL_ALREADY_EXISTS';

export function createEmailConflictError(): AppError {
  return new AppError(EMAIL_CONFLICT_MESSAGE, 409, EMAIL_CONFLICT_CODE);
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: Date;
}

export interface UserWithPassword extends PublicUser {
  passwordHash: string;
}

export interface CreateUserRecordInput {
  name: string;
  email: string;
  passwordHash: string;
}

export interface CreateAuthSessionInput {
  userId: string;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
}

export interface RotateAuthSessionInput {
  currentTokenHash: string;
  nextTokenHash: string;
  nextExpiresAt: Date;
}

export type RotateAuthSessionResult =
  | { status: 'not_found' }
  | { status: 'replayed' }
  | { status: 'expired' }
  | { status: 'rotated'; user: PublicUser };

interface LockedSessionRow {
  id: string;
  userId: string;
  familyId: string;
  expiresAt: Date;
  usedAt: Date | null;
  revokedAt: Date | null;
  userName: string;
  userEmail: string;
  userRole: Role;
  userCreatedAt: Date;
}

const PUBLIC_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
} as const;

export async function findUserByEmail(email: string): Promise<{ id: string } | null> {
  return withPrismaErrorMapping(() =>
    prisma.user.findUnique({
      where: { email },
      select: { id: true },
    }),
  );
}

export async function findUserById(id: string): Promise<PublicUser | null> {
  return withPrismaErrorMapping(() =>
    prisma.user.findUnique({
      where: { id },
      select: PUBLIC_USER_SELECT,
    }),
  );
}

export async function findUserWithPasswordByEmail(email: string): Promise<UserWithPassword | null> {
  return withPrismaErrorMapping(() =>
    prisma.user.findUnique({
      where: { email },
      select: {
        ...PUBLIC_USER_SELECT,
        passwordHash: true,
      },
    }),
  );
}

export async function createUser(data: CreateUserRecordInput): Promise<PublicUser> {
  return withPrismaErrorMapping(
    () =>
      prisma.user.create({
        data: {
          name: data.name,
          email: data.email,
          passwordHash: data.passwordHash,
          // Always enforce default USER role server-side regardless of request payload.
          role: Role.USER,
        },
        select: PUBLIC_USER_SELECT,
      }),
    {
      uniqueConflictMessage: EMAIL_CONFLICT_MESSAGE,
      uniqueConflictCode: EMAIL_CONFLICT_CODE,
    },
  );
}

export async function createAuthSession(data: CreateAuthSessionInput): Promise<{ id: string }> {
  return withPrismaErrorMapping(() =>
    prisma.authSession.create({
      data: {
        userId: data.userId,
        familyId: data.familyId,
        tokenHash: data.tokenHash,
        expiresAt: data.expiresAt,
      },
      select: { id: true },
    }),
  );
}

export async function rotateAuthSession(
  input: RotateAuthSessionInput,
): Promise<RotateAuthSessionResult> {
  return withPrismaErrorMapping(() =>
    prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<LockedSessionRow[]>`
        SELECT
          s.id,
          s.user_id AS "userId",
          s.family_id AS "familyId",
          s.expires_at AS "expiresAt",
          s.used_at AS "usedAt",
          s.revoked_at AS "revokedAt",
          u.name AS "userName",
          u.email AS "userEmail",
          u.role AS "userRole",
          u.created_at AS "userCreatedAt"
        FROM auth_sessions s
        INNER JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ${input.currentTokenHash}
        FOR UPDATE OF s
      `;

      const session = rows[0];
      if (!session) {
        return { status: 'not_found' };
      }

      const now = new Date();

      if (session.usedAt !== null || session.revokedAt !== null) {
        await tx.authSession.updateMany({
          where: { familyId: session.familyId, revokedAt: null },
          data: { revokedAt: now },
        });
        return { status: 'replayed' };
      }

      if (session.expiresAt <= now) {
        await tx.authSession.update({
          where: { id: session.id },
          data: { revokedAt: now },
        });
        return { status: 'expired' };
      }

      await tx.authSession.update({
        where: { id: session.id },
        data: { usedAt: now },
      });

      await tx.authSession.create({
        data: {
          userId: session.userId,
          familyId: session.familyId,
          tokenHash: input.nextTokenHash,
          expiresAt: input.nextExpiresAt,
        },
      });

      return {
        status: 'rotated',
        user: {
          id: session.userId,
          name: session.userName,
          email: session.userEmail,
          role: session.userRole,
          createdAt: session.userCreatedAt,
        },
      };
    }),
  );
}

export async function revokeAuthSessionByTokenHash(tokenHash: string): Promise<number> {
  return withPrismaErrorMapping(async () => {
    const result = await prisma.authSession.updateMany({
      where: {
        tokenHash,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
    return result.count;
  });
}

export async function revokeAllUserAuthSessions(userId: string): Promise<number> {
  return withPrismaErrorMapping(async () => {
    const result = await prisma.authSession.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
    return result.count;
  });
}
