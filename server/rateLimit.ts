import type { NextFunction, Request, Response } from 'express';

interface Bucket {
  count: number;
  resetAt: number;
}

export interface RateLimiterHandle {
  middleware: (req: Request, res: Response, next: NextFunction) => void;
  purgeExpired: () => number;
}

export function createRateLimiter(windowMs: number, maxRequests: number): RateLimiterHandle {
  const hits = new Map<string, Bucket>();

  const purgeExpired = () => {
    const now = Date.now();
    let purged = 0;
    for (const [key, bucket] of hits) {
      if (bucket.resetAt <= now) {
        hits.delete(key);
        purged += 1;
      }
    }
    return purged;
  };

  const middleware = (req: Request, res: Response, next: NextFunction): void => {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    let bucket = hits.get(key);

    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      hits.set(key, bucket);
      if (hits.size > 5000) {
        purgeExpired();
      }
    }

    bucket.count += 1;
    const remaining = Math.max(0, maxRequests - bucket.count);
    const resetSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));

    res.setHeader('RateLimit-Limit', String(maxRequests));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(resetSeconds));

    if (bucket.count > maxRequests) {
      res.setHeader('Retry-After', String(resetSeconds));
      res.status(429).json({
        error: 'Rate limit exceeded. Please retry shortly.',
        code: 'RATE_LIMIT_EXCEEDED',
        retryAfterSeconds: resetSeconds,
      });
      return;
    }

    next();
  };

  return { middleware, purgeExpired };
}
