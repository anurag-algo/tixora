import { describe, expect, it } from 'vitest';
import { loginFormSchema, registerFormSchema } from './authValidation';

describe('authValidation Zod schemas', () => {
  it('validates login credentials with trimmed email and non-empty password', () => {
    const parsed = loginFormSchema.safeParse({
      email: '  Ananya@Example.com ',
      password: 'Password@123',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.email).toBe('ananya@example.com');
    }

    const emptyPass = loginFormSchema.safeParse({
      email: 'bad-email',
      password: '',
    });
    expect(emptyPass.success).toBe(false);
  });

  it('enforces backend registration password complexity rules and excludes role field', () => {
    const valid = registerFormSchema.safeParse({
      name: 'Rohan Verma',
      email: 'rohan@example.com',
      password: 'Strong@123',
    });
    expect(valid.success).toBe(true);

    const weak = registerFormSchema.safeParse({
      name: 'Rohan Verma',
      email: 'rohan@example.com',
      password: 'weakpassword',
    });
    expect(weak.success).toBe(false);

    const withRole = registerFormSchema.parse({
      name: 'Rohan Verma',
      email: 'rohan@example.com',
      password: 'Strong@123',
      role: 'ADMIN',
    } as Record<string, unknown>);
    expect('role' in withRole).toBe(false);
  });
});
