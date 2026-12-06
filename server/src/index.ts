import { createApp } from './app.js';
import { connectDB } from './config/dbConfig.js';
import { errorMessage } from './utils/errorResponses.js';

const PORT = process.env.PORT || 3000;

/**
 * Starts server after connecting to database
 * @returns {http.Server} HTTP server instance
 */
const startServer = async () => {
  try {
    await connectDB();

    const server = createApp().listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });

    server.on('error', (err) => {
      console.error('Server error:', err.message);
      process.exit(1);
    });

    return server;
  } catch (err) {
    console.error('Failed to start:', errorMessage(err));
    process.exit(1);
  }
};

// Initialize app
startServer();
