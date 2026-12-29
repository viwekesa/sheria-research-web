import type { components } from './generated/schema';

export type Problem = components['schemas']['Problem'];

/** Thrown for any non-2xx response. Carries the server's problem+json, or a synthesised one. */
export class ApiError extends Error {
  readonly problem: Problem;

  constructor(problem: Problem) {
    super(problem.title);
    this.name = 'ApiError';
    this.problem = problem;
  }

  get status(): number {
    return this.problem.status;
  }

  get type(): string {
    return this.problem.type;
  }
}

function isProblem(value: unknown): value is Problem {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v['type'] === 'string' &&
    typeof v['title'] === 'string' &&
    typeof v['status'] === 'number'
  );
}

/** Never includes request or response bodies other than the server's own problem fields. */
export function toApiError(error: unknown, response: Response): ApiError {
  if (isProblem(error)) return new ApiError(error);
  return new ApiError({
    type: 'http.error',
    title: response.statusText || 'Request failed',
    status: response.status,
  });
}
