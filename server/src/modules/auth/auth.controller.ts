import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse.js';
import type { LoginInput, RegisterInput } from './auth.schema.js';
import { loginUser, registerUser } from './auth.service.js';

export async function registerController(
  req: Request<Record<string, never>, unknown, RegisterInput>,
  res: Response,
): Promise<void> {
  const user = await registerUser(req.body);

  sendSuccess(res, 201, 'User registered successfully', { user });
}

export async function loginController(
  req: Request<Record<string, never>, unknown, LoginInput>,
  res: Response,
): Promise<void> {
  const result = await loginUser(req.body);

  sendSuccess(res, 200, 'Login successful', result);
}
