import { Router } from 'express';
import { createLoginRateLimiter } from '../../middleware/rateLimiter.js';
import { validateBody } from '../../middleware/validateRequest.js';
import { loginController, refreshController, registerController } from './auth.controller.js';
import { loginSchema, registerSchema } from './auth.schema.js';

export const authRouter = Router();

authRouter.post('/register', validateBody(registerSchema), registerController);
authRouter.post('/login', createLoginRateLimiter(), validateBody(loginSchema), loginController);
authRouter.post('/refresh', refreshController);
