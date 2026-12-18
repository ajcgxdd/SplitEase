// Loaded by Vitest before any test file. The real URI is set by tests/helpers/db.js.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.MONGODB_URI = process.env.MONGODB_URI || 'mongodb://placeholder';
