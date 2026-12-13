import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { createLoginRateLimiter } from '../../middleware/rateLimiter.js';
import { requireTrustedCookieOrigin } from '../../middleware/requireTrustedCookieOrigin.js';
import { validateBody } from '../../middleware/validateRequest.js';
import {
  loginController,
  logoutAllController,
  logoutController,
  refreshController,
  registerController,
} from './auth.controller.js';
import { loginSchema, registerSchema } from './auth.schema.js';

export const authRouter = Router();

authRouter.post('/register', validateBody(registerSchema), registerController);
authRouter.post('/login', createLoginRateLimiter(), validateBody(loginSchema), loginController);
authRouter.post('/refresh', requireTrustedCookieOrigin, refreshController);
authRouter.post('/logout', requireTrustedCookieOrigin, logoutController);
authRouter.post('/logout-all', authenticate, logoutAllController);
