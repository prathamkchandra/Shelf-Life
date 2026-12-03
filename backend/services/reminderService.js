import nodemailer from 'nodemailer';
import Household from '../models/Household.js';
import PantryItem from '../models/PantryItem.js';
import User from '../models/User.js';
import { addDays, startOfUtcDay } from '../utils/dates.js';

let transporterPromise;

function formatDate(date) {
  return new Date(date).toISOString().slice(0, 10);
}

async function getTransporter() {
  if (transporterPromise) return transporterPromise;

  transporterPromise = (async () => {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SECURE } = process.env;

    if (SMTP_HOST) {
      return nodemailer.createTransport({
        host: SMTP_HOST,
        port: Number(SMTP_PORT) || 587,
        secure: String(SMTP_SECURE).toLowerCase() === 'true',
        auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
      });
    }

    // Safe local fallback: never crash demo environments without SMTP.
    return nodemailer.createTransport({
      streamTransport: true,
      newline: 'unix',
      buffer: true,
    });
  })();

  return transporterPromise;
}

function buildEmail({ user, household, items }) {
  const lines = items.map((item) => {
    const days = item.daysUntilExpiry;
    const label = days < 0 ? `expired ${Math.abs(days)}d ago` : days === 0 ? 'expires today' : `expires in ${days}d`;
    return `- ${item.name} (${item.quantity} ${item.unit}) — ${formatDate(item.expiryDate)} (${label})`;
  });

  const text = [
    `Hi ${user.name},`,
    '',
    `ShelfLife reminder for ${household.name}: ${items.length} item(s) need attention.`,
    '',
    ...lines,
    '',
    'Open ShelfLife to mark items as consumed before they go to waste.',
  ].join('\n');

  const html = `
    <div style="font-family:Arial,sans-serif;line-height:1.5;color:#1c1917">
      <h2 style="margin:0 0 8px">ShelfLife expiry reminder</h2>
      <p style="margin:0 0 12px">Hi ${user.name}, ${household.name} has <strong>${items.length}</strong> item(s) expiring soon.</p>
      <ul>${items
        .map((item) => {
          const days = item.daysUntilExpiry;
          const label = days < 0 ? `expired ${Math.abs(days)}d ago` : days === 0 ? 'expires today' : `expires in ${days}d`;
          return `<li><strong>${item.name}</strong> (${item.quantity} ${item.unit}) — ${formatDate(item.expiryDate)} <em>${label}</em></li>`;
        })
        .join('')}</ul>
    </div>
  `;

  return { text, html };
}

export async function sendExpiryReminders({ householdId } = {}) {
  const transporter = await getTransporter();
  const userFilter = {
    'notificationPreferences.emailEnabled': true,
    ...(householdId ? { householdId } : {}),
  };

  const users = await User.find(userFilter);
  const today = startOfUtcDay();
  const summary = {
    checkedUsers: users.length,
    emailsSent: 0,
    itemsMatched: 0,
    previews: [],
  };

  for (const user of users) {
    const daysBefore = Math.max(0, Number(user.notificationPreferences?.reminderDaysBefore ?? 2));
    const threshold = addDays(today, daysBefore + 1);

    // eslint-disable-next-line no-await-in-loop
    const items = await PantryItem.find({
      householdId: user.householdId,
      status: 'active',
      expiryDate: { $lt: threshold },
    }).sort({ expiryDate: 1 });

    if (items.length === 0) continue;

    // eslint-disable-next-line no-await-in-loop
    const household = await Household.findById(user.householdId);
    if (!household) continue;

    const { text, html } = buildEmail({ user, household, items });
    const message = {
      from: process.env.SMTP_FROM || 'ShelfLife <no-reply@shelflife.local>',
      to: user.email,
      subject: `ShelfLife: ${items.length} item(s) need attention`,
      text,
      html,
    };

    // eslint-disable-next-line no-await-in-loop
    const info = await transporter.sendMail(message);

    summary.emailsSent += 1;
    summary.itemsMatched += items.length;

    const preview = {
      to: user.email,
      household: household.name,
      itemCount: items.length,
      items: items.map((item) => ({ name: item.name, expiryDate: formatDate(item.expiryDate) })),
    };

    if (info?.message) {
      preview.message = info.message.toString();
    }
    if (nodemailer.getTestMessageUrl?.(info)) {
      preview.previewUrl = nodemailer.getTestMessageUrl(info);
    }
    if (!process.env.SMTP_HOST) {
      console.log('[ShelfLife reminder preview]', JSON.stringify(preview));
    }
    summary.previews.push(preview);
  }

  return summary;
}
