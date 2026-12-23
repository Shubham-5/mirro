import { tokenPayloadSchema } from '@mirro/contracts';
import { jwtVerify, SignJWT } from 'jose';

const ALGORITHM = 'HS256';

export type TokenService = ReturnType<typeof createTokenService>;

export function createTokenService(secret: string) {
  const key = new TextEncoder().encode(secret);
  return {
    sign: (userId: string, expiresIn = '7d') =>
      new SignJWT()
        .setProtectedHeader({ alg: ALGORITHM })
        .setSubject(userId)
        .setIssuedAt()
        .setExpirationTime(expiresIn)
        .sign(key),

    /** Returns the user id, or null when the token is invalid or expired. */
    async verify(token: string): Promise<string | null> {
      try {
        const { payload } = await jwtVerify(token, key, { algorithms: [ALGORITHM] });
        return tokenPayloadSchema.parse(payload).sub;
      } catch {
        return null;
      }
    },
  };
}
