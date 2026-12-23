import type { AuthResponse, LoginInput, RegisterInput, UserProfile } from '@mirro/contracts';
import { apiCall } from '@/utils/apiCall';

export const register = (input: RegisterInput) =>
  apiCall<AuthResponse>('POST', '/auth/register', input);

export const login = (input: LoginInput) => apiCall<AuthResponse>('POST', '/auth/login', input);

export const getProfile = () => apiCall<UserProfile>('GET', '/auth/me');
