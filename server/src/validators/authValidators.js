const { z } = require('./common');

const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(254);

const register = z.object({
  name: z.string().trim().min(1, 'Name is required').max(50, 'Name must be at most 50 characters'),
  email,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be at most 72 characters'),
});

const login = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});

module.exports = { register, login };
