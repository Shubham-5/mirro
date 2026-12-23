/** Stored for accounts that cannot log in with a password. It never matches anything. */
export const NO_PASSWORD = '!';

/** Slows down password guessing. Counted per visitor address. */
export const LOGIN_RATE_LIMIT = { max: 20, timeWindow: '1 minute' };

/** Tokens for the automated tests must outlive the evaluation period. */
export const EVAL_TOKEN_LIFETIME = '60d';
