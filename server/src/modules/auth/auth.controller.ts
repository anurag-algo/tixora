import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse.js';
import type { RegisterInput } from './auth.schema.js';
import { registerUser } from './auth.service.js';

export async function registerController(
  req: Request<Record<string, never>, unknown, RegisterInput>,
  res: Response,
): Promise<void> {
  const user = await registerUser(req.body);

  sendSuccess(res, 201, 'User registered successfully', { user });
}
