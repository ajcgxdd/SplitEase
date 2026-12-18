const { port, mongoUri } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const createApp = require('./app');

async function start() {
  try {
    await connectDB(mongoUri);
  } catch (err) {
    console.error(`Could not connect to MongoDB at ${mongoUri}: ${err.message}`);
    process.exit(1);
  }

  const server = createApp().listen(port, () => {
    console.log(`SplitEase API listening on http://localhost:${port}`);
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
