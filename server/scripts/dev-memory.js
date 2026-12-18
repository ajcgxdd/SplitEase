/**
 * Runs the API against a throwaway in-memory MongoDB, for trying the app
 * without installing MongoDB. Data is lost when the process stops.
 *   npm run dev:memory
 */
const { MongoMemoryServer } = require('mongodb-memory-server');

(async () => {
  const mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri('splitease');
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'dev-only-secret-do-not-use-in-production';
  process.env.NODE_ENV = process.env.NODE_ENV || 'development';
  console.log('Started in-memory MongoDB (data is NOT persisted)');

  const stop = async () => {
    await mongo.stop();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);

  require('../src/server');
})();
