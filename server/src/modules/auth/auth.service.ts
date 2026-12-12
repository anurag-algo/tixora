import { AppError } from '../../utils/AppError.js';
import { ACCESS_TOKEN_EXPIRES_IN_SECONDS, signAccessToken } from '../../utils/jwt.js';
import { hashPassword, verifyPassword } from '../../utils/password.js';
import {
  createEmailConflictError,
  createUser,
  findUserByEmail,
  findUserWithPasswordByEmail,
  type PublicUser,
  type UserWithPassword,
} from './auth.repository.js';
import { normalizeEmail, type LoginInput, type RegisterInput } from './auth.schema.js';

export interface LoginResult {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: PublicUser;
}

function createInvalidCredentialsError(): AppError {
  return new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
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

export async function loginUser(input: LoginInput): Promise<LoginResult> {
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
