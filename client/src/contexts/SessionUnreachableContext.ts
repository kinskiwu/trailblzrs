import { createContext, useContext } from 'react';

// AuthGate sets it when the session check could not reach the server, so page errors say nothing is saved instead of blaming one endpoint.
export const SessionUnreachableContext = createContext(false);

export const useSessionUnreachable = () =>
  useContext(SessionUnreachableContext);
