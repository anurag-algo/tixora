import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/apiResponse.js';
import { registerSchema } from './auth.schema.js';
import { registerUser } from './auth.service.js';

export async function registerController(req: Request, res: Response): Promise<void> {
  const input = registerSchema.parse(req.body ?? {});
  const user = await registerUser(input);

  sendSuccess(res, 201, 'User registered successfully', { user });
}
