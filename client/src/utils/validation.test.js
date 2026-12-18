import { describe, it, expect } from 'vitest';
import { validateGroup, validateLogin, validateRegister } from './validation';

describe('validateRegister', () => {
  const valid = { name: 'Asha', email: 'asha@example.com', password: 'secret123', confirmPassword: 'secret123' };

  it('accepts valid input', () => {
    expect(validateRegister(valid)).toEqual({});
  });

  it('flags each invalid field', () => {
    const errors = validateRegister({ name: ' ', email: 'nope', password: 'short', confirmPassword: 'other' });
    expect(Object.keys(errors).sort()).toEqual(['confirmPassword', 'email', 'name', 'password']);
  });
});

describe('validateLogin', () => {
  it('requires email and password', () => {
    expect(validateLogin({ email: '', password: '' })).toEqual({
      email: 'Email is required',
      password: 'Password is required',
    });
  });
});

describe('validateGroup', () => {
  it('enforces name and description lengths', () => {
    expect(validateGroup({ name: 'Trip', description: '' })).toEqual({});
    expect(validateGroup({ name: 'x'.repeat(61), description: 'y'.repeat(201) })).toEqual({
      name: 'Group name must be at most 60 characters',
      description: 'Description must be at most 200 characters',
    });
  });
});
