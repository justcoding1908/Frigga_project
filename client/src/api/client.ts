import axios, { AxiosError } from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api',
  // Send and receive the httpOnly auth cookie.
  withCredentials: true,
});

/** Pulls the server's `{ error }` message out of a failed request. */
export function errorMessage(err: unknown): string {
  if (err instanceof AxiosError) {
    // Axios's own wording ("Network Error", "status code 500") means nothing to a visitor.
    if (!err.response) return "We couldn't reach NearBuzz. Check your connection and try again.";
    const data = err.response.data as { error?: string } | undefined;
    if (data?.error) return data.error;
    return err.response.status >= 500 ? 'Something went wrong on our side. Please try again in a moment.' : err.message;
  }
  return err instanceof Error ? err.message : 'Something went wrong';
}
