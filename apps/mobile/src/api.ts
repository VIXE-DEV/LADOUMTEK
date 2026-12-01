import { ApiError } from './api-error';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3001';

export async function apiRequest<T>(
  path: string,
  token?: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`${API_URL}/api${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
  if (!response.ok) {
    const body = await response.text();
    let message = `La requête a échoué (${response.status}).`;
    if (body) {
      try {
        const parsed: unknown = JSON.parse(body);
        if (
          typeof parsed === 'object' &&
          parsed !== null &&
          'message' in parsed
        ) {
          const parsedMessage = parsed.message;
          if (typeof parsedMessage === 'string') {
            message = parsedMessage;
          } else if (Array.isArray(parsedMessage)) {
            message = parsedMessage.join(', ');
          }
        } else {
          message = body;
        }
      } catch (error) {
        if (error instanceof SyntaxError) {
          message = body;
        } else {
          throw error;
        }
      }
    }
    throw new ApiError(message, response.status);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}
