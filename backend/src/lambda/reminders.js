import { sendDueReminders } from '../services/reminders.js';

/** Invoked every 30 minutes by EventBridge Scheduler. */
export async function handler() {
  const result = await sendDueReminders();
  console.log(`Reminders sent to ${result.users} user(s), ${result.messages} message(s)`);
  return result;
}
