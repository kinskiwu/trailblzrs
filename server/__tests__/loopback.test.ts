import express from 'express';
import { listenOnLoopback } from './support/loopback.js';

test('listenOnLoopback resolves to a server that is already listening', async () => {
  const server = await listenOnLoopback(express());

  try {
    expect(server.address()).not.toBeNull();
  } finally {
    server.close();
  }
});
