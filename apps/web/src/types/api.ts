export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** What the API sends when something goes wrong. */
export type ApiErrorBody = { error: string };
