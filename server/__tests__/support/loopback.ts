import type { Server } from 'node:http';
import type { Express } from 'express';

/** Binds to loopback so supertest's many calls cannot land on another local service. */
export const listenOnLoopback = (app: Express): Server =>
  app.listen(0, '127.0.0.1');
