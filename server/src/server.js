
const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4']);

require('dotenv').config();

const connectDB = require('./config/db');
const app = require('./app');
const startMonitoringJob = require('./jobs/monitorJob');

const PORT = process.env.PORT || 5000;

async function startServer() {
  if (!process.env.JWT_SECRET) {
    console.error('Missing JWT_SECRET in server/.env. Refusing to start.');
    process.exit(1);
  }

  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`OpsPilot API running on http://localhost:${PORT}`);

      if (process.env.NODE_ENV !== 'production') {
        console.log(`Demo target enabled (dev only): http://localhost:${PORT}/api/demo-target`);
      }

      startMonitoringJob();
    });
  } catch (err) {
    console.error('Failed to start OpsPilot server:', err.message);
    process.exit(1);
  }
}

startServer();
