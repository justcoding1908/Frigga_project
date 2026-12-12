import { QueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // Don't retry client errors (404, 403...): they won't change.
        retry: (count, err) =>
          !(err instanceof AxiosError && err.response && err.response.status < 500) && count < 2,
      },
    },
  });
}
