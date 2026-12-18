import { describe, it, expect } from 'vitest';
import { getErrorMessage, getFieldErrors } from './errors';

const apiError = (status, error) => ({ isAxiosError: true, response: { status, data: { error } } });

describe('getErrorMessage', () => {
  it('uses the server message', () => {
    expect(getErrorMessage(apiError(409, { message: 'Email already registered' }))).toBe('Email already registered');
  });

  it('joins validation detail messages', () => {
    const err = apiError(400, {
      message: 'Validation failed',
      details: [
        { path: 'body.name', message: 'Name is required' },
        { path: 'body.email', message: 'Enter a valid email address' },
      ],
    });
    expect(getErrorMessage(err)).toBe('Name is required. Enter a valid email address');
  });

  it('reports network failures', () => {
    expect(getErrorMessage({ isAxiosError: true, message: 'Network Error' })).toMatch(/Cannot reach server/);
  });

  it('falls back when nothing useful is available', () => {
    expect(getErrorMessage(apiError(500, undefined), 'Fallback')).toBe('Fallback');
    expect(getErrorMessage(null, 'Fallback')).toBe('Fallback');
  });
});

describe('getFieldErrors', () => {
  it('maps detail paths to field names without the body prefix', () => {
    const err = apiError(400, {
      message: 'Validation failed',
      details: [
        { path: 'body.email', message: 'Enter a valid email address' },
        { path: 'body.email', message: 'Second message is ignored' },
        { path: 'body.splits', message: 'Splits must add up' },
      ],
    });
    expect(getFieldErrors(err)).toEqual({ email: 'Enter a valid email address', splits: 'Splits must add up' });
  });

  it('returns an empty object when there are no details', () => {
    expect(getFieldErrors(apiError(401, { message: 'Invalid credentials' }))).toEqual({});
  });
});
