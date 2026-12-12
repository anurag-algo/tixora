import { Router } from 'express';
import { validateBody } from '../../middleware/validateRequest.js';
import { registerController } from './auth.controller.js';
import { registerSchema } from './auth.schema.js';

export const authRouter = Router();

authRouter.post('/register', validateBody(registerSchema), registerController);
