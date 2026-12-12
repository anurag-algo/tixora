import argon2 from 'argon2';
import {
  createEmailConflictError,
  createUser,
  findUserByEmail,
  type PublicUser,
} from './auth.repository.js';
import type { RegisterInput } from './auth.schema.js';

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
