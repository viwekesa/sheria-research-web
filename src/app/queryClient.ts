import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api/problem';

/** In-memory only. Do not add a persister: the cache may hold questions, judgments and notes. */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
      },
    },
  });
}
