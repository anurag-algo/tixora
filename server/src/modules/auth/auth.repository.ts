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
