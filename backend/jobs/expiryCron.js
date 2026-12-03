import cron from 'node-cron';
import { sendExpiryReminders } from '../services/reminderService.js';

let task;

export function startExpiryCron() {
  if (task || process.env.NODE_ENV === 'test') return task;

  task = cron.schedule('0 8 * * *', async () => {
    try {
      const summary = await sendExpiryReminders();
      console.log(`[ShelfLife cron] reminders sent: ${summary.emailsSent}`);
    } catch (error) {
      console.error('[ShelfLife cron] reminder job failed:', error.message);
    }
  });

  console.log('[ShelfLife cron] daily expiry reminder scheduled for 08:00');
  return task;
}

export function stopExpiryCron() {
  if (task) {
    task.stop();
    task = null;
  }
}
