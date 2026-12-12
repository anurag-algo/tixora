import type { PublicUser } from '../modules/auth/auth.repository.js';

declare module 'express-serve-static-core' {
  interface Request {
    user?: PublicUser;
  }
}
