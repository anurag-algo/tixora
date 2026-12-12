import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodType } from 'zod';

/**
 * Validate and normalize `req.body` against a Zod schema before entering the controller.
 */
export function validateBody<T>(schema: ZodType<T>): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    req.body = schema.parse(req.body ?? {});
    next();
  };
}

/**
 * Validate `req.params` against a Zod schema before entering the controller.
 */
export function validateParams<T>(schema: ZodType<T>): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    schema.parse(req.params ?? {});
    next();
  };
}

/**
 * Validate `req.query` against a Zod schema and store parsed values on `res.locals.query`.
 */
export function validateQuery<T>(schema: ZodType<T>): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    res.locals['query'] = schema.parse(req.query);
    next();
  };
}

export function getValidatedQuery<T>(res: Response): T {
  return res.locals['query'] as T;
}
