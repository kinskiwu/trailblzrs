import type { Server } from 'node:http';
import type { Express } from 'express';

/** Binds to loopback so supertest's many calls cannot land on another local service. */
export const listenOnLoopback = (app: Express): Promise<Server> =>
  // resolves once listening: supertest rebinds an unbound server to a new port per request
  new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server));
    server.once('error', reject);
  });
