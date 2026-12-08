import type { RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { SessionUser } from '../auth.js';

const WINDOW_MS = 60_000;
const GEOCODE_LIMIT = 60;
const PLAN_LIMIT = 20;
const TRIP_ROUTE_LIMIT = 20;
const TRIP_WRITES_LIMIT = 30;
const FAVORITE_WRITES_LIMIT = 30;

const perUserPerMinute = (limit: number): RequestHandler =>
  rateLimit({
    windowMs: WINDOW_MS,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (_req, res) => (res.locals.user as SessionUser).userId,
    message: { success: false, message: 'Too many requests', details: null },
  });

export const createRateLimits = () => ({
  geocode: perUserPerMinute(GEOCODE_LIMIT),
  plan: perUserPerMinute(PLAN_LIMIT),
  tripRoute: perUserPerMinute(TRIP_ROUTE_LIMIT),
  tripWrites: perUserPerMinute(TRIP_WRITES_LIMIT),
  favoriteWrites: perUserPerMinute(FAVORITE_WRITES_LIMIT),
});
