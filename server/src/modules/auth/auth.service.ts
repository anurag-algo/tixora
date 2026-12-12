import argon2 from 'argon2';
import { AppError } from '../../utils/AppError.js';
import { ACCESS_TOKEN_EXPIRES_IN_SECONDS, signAccessToken } from '../../utils/jwt.js';
import {
  createEmailConflictError,
  createUser,
  findUserByEmail,
  findUserWithPasswordByEmail,
  type PublicUser,
} from './auth.repository.js';
import type { LoginInput, RegisterInput } from './auth.schema.js';

export interface LoginResult {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: PublicUser;
}

function createInvalidCredentialsError(): AppError {
  return new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
}

export async function registerUser(input: RegisterInput): Promise<PublicUser> {
  const normalizedEmail = input.email.trim().toLowerCase();

  const existingUser = await findUserByEmail(normalizedEmail);
  if (existingUser) {
    throw createEmailConflictError();
  }

  const passwordHash = await argon2.hash(input.password, {
    type: argon2.argon2id,
  });

  return createUser({
    name: input.name,
    email: normalizedEmail,
    passwordHash,
  });
}

export async function loginUser(input: LoginInput): Promise<LoginResult> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const userRecord = await findUserWithPasswordByEmail(normalizedEmail);

  if (!userRecord) {
    throw createInvalidCredentialsError();
  }

  let isPasswordValid = false;
  try {
    isPasswordValid = await argon2.verify(userRecord.passwordHash, input.password);
  } catch {
    isPasswordValid = false;
  }

  if (!isPasswordValid) {
    throw createInvalidCredentialsError();
  }

  const user: PublicUser = {
    id: userRecord.id,
    name: userRecord.name,
    email: userRecord.email,
    role: userRecord.role,
    createdAt: userRecord.createdAt,
  };

  const accessToken = signAccessToken({
    userId: user.id,
    role: user.role,
  });

  return {
    accessToken,
    tokenType: 'Bearer',
    expiresIn: ACCESS_TOKEN_EXPIRES_IN_SECONDS,
    user,
  };
}
