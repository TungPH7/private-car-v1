import { describe, expect, it } from 'vitest';

import { ApiError } from '@/lib/api/api-error';

import { LOGIN_ERROR, loginErrorKey } from './use-login-form';

// Which message a failed sign-in shows (ADM-AUTH01.5), for the answers the form test does not get through MSW.
describe('loginErrorKey', () => {
  it('says the server cannot be reached for an error that is not of the api', () => {
    expect(loginErrorKey(new Error('boom'))).toBe(LOGIN_ERROR.serverUnreachable);
  });

  it('says the server cannot be reached for an answer the client could not read', () => {
    expect(loginErrorKey(new ApiError({ kind: 'validation', message: 'bad body' }))).toBe(
      LOGIN_ERROR.serverUnreachable,
    );
  });

  it('says the server cannot be reached for a status that is no refusal, such as a redirect', () => {
    expect(loginErrorKey(new ApiError({ kind: 'http', status: 302, message: 'Found' }))).toBe(
      LOGIN_ERROR.serverUnreachable,
    );
  });

  it('says the email or password is wrong for a 403', () => {
    expect(loginErrorKey(new ApiError({ kind: 'http', status: 403, message: 'Forbidden' }))).toBe(
      LOGIN_ERROR.invalidCredentials,
    );
  });
});
