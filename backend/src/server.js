const app = require('./app');
const env = require('./config/env');
const { testConnection } = require('./config/db');

async function startServer() {
  try {
    const dbStatus = await testConnection();
    console.log(`[WorkFlowX] MySQL connected (${dbStatus.database})`);
  } catch (error) {
    console.warn(`[WorkFlowX] MySQL connection not available on startup: ${error.message}`);
    console.warn('[WorkFlowX] Check backend/.env and ensure workflowx_db is initialized.');
  }

  app.listen(env.port, () => {
    console.log(`[WorkFlowX] Backend server listening on http://localhost:${env.port}`);
  });
}

startServer();

