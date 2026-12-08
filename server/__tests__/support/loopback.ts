import type { Server } from 'node:http';
import type { Express } from 'express';

/**
 * Binds to loopback so supertest's many calls cannot land on another local service.
 * Resolves once listening: supertest rebinds a server with no address to a new port for every request.
 */
export const listenOnLoopback = (app: Express): Promise<Server> =>
  new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server));
    server.once('error', reject);
  });
