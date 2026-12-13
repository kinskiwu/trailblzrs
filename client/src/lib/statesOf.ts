import type { Park } from '../types';

export const statesOf = (park: Pick<Park, 'state' | 'states'>) =>
  park.states?.join(', ') || park.state;
