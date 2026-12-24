export type AiErrorCode =
  /** The GEMINI_API_KEY secret is missing. */
  | 'not_configured'
  /** The user already used what she has for today. */
  | 'daily_limit'
  /** The limit of the Gemini plan, which all users share. */
  | 'rate_limited'
  | 'timeout'
  /** Gemini failed, or rejected the request or the key. */
  | 'unavailable'
  /** It answered something we can't use. */
  | 'invalid_response'
  /** It answered well, but has nothing to offer for what was asked. */
  | 'no_result';

export class AiError extends Error {
  readonly code: AiErrorCode;

  constructor(code: AiErrorCode, detail: string) {
    super(detail);
    this.name = 'AiError';
    this.code = code;
  }
}

/** The body of the request is wrong: a bug in the app, not a problem of the AI. */
export class BadRequestError extends Error {}
