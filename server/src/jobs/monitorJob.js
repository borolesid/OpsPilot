const cron = require('node-cron');
const { runDueChecks } = require('../services/monitorService');

let isRunning = false;

function startMonitoringJob() {
  const schedule = process.env.MONITOR_CRON || '*/30 * * * * *';

  if (!cron.validate(schedule)) {
    console.error(`[MonitorJob] Invalid cron expression "${schedule}". Falling back to every 30s.`);
  }

  const effectiveSchedule = cron.validate(schedule) ? schedule : '*/30 * * * * *';

  cron.schedule(effectiveSchedule, async () => {
    if (isRunning) return;
    isRunning = true;
    try {
      await runDueChecks();
    } catch (err) {
      console.error('[MonitorJob] Error during scheduled check:', err.message);
    } finally {
      isRunning = false;
    }
  });

  console.log(`[MonitorJob] Scheduled health monitoring active (${effectiveSchedule})`);
}

module.exports = startMonitoringJob;
