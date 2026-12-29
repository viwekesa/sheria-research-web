import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';
import { seedRuns } from './seed';

seedRuns();

export const worker = setupWorker(...handlers);
