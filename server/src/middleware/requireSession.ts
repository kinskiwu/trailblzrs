import type { RequestHandler } from 'express';
import { fromNodeHeaders } from 'better-auth/node';
import type { AuthPort, SessionUser } from '../auth.js';

export const requireSession =
  (auth: Pick<AuthPort, 'api'>): RequestHandler =>
  async (req, res, next) => {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });
    if (!session) {
      res.status(401).json({
        success: false,
        message: 'Sign in required',
        details: null,
      });
      return;
    }
    const user: SessionUser = {
      userId: session.user.id,
      name: session.user.name,
    };
    res.locals.user = user;
    next();
  };
