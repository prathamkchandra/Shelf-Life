import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import Household from './models/Household.js';
import PantryItem from './models/PantryItem.js';
import User from './models/User.js';
import { addDays, startOfUtcDay } from './utils/dates.js';

const DEMO_EMAIL = 'demo@shelflife.app';
const DEMO_PASSWORD = 'Password123!';
const DEMO_INVITE = 'DEMO01';

function daysFromToday(days) {
  return addDays(new Date(), days);
}

function resolvedDaysAgo(daysAgo) {
  return addDays(new Date(), -daysAgo);
}

function buildSeedItems({ householdId, userId }) {
  const items = [
    // Expired / urgent active items
    { name: 'Baby Spinach', category: 'Produce', quantity: 1, unit: 'bag', expiryDate: daysFromToday(-2), status: 'active' },
    { name: 'Strawberry Yogurt', category: 'Dairy', quantity: 4, unit: 'cups', expiryDate: daysFromToday(-1), status: 'active' },
    { name: 'Whole Milk', category: 'Dairy', quantity: 1, unit: 'L', expiryDate: daysFromToday(0), status: 'active' }, // today
    { name: 'Fresh Paneer', category: 'Dairy', quantity: 200, unit: 'g', expiryDate: daysFromToday(0), status: 'active' }, // today
    { name: 'Sourdough Bread', category: 'Grains', quantity: 1, unit: 'loaf', expiryDate: daysFromToday(1), status: 'active' }, // tomorrow
    { name: 'Chicken Breast', category: 'Proteins', quantity: 2, unit: 'packs', expiryDate: daysFromToday(1), status: 'active' }, // tomorrow
    { name: 'Hummus', category: 'Other', quantity: 1, unit: 'tub', expiryDate: daysFromToday(2), status: 'active' },
    { name: 'Cut Watermelon', category: 'Produce', quantity: 1, unit: 'box', expiryDate: daysFromToday(3), status: 'active' },

    // Fresh active items
    { name: 'Orange Juice', category: 'Beverages', quantity: 1, unit: 'bottle', expiryDate: daysFromToday(6), status: 'active' },
    { name: 'Cheddar Cheese', category: 'Dairy', quantity: 1, unit: 'pack', expiryDate: daysFromToday(10), status: 'active' },
    { name: 'Brown Eggs', category: 'Proteins', quantity: 12, unit: 'pcs', expiryDate: daysFromToday(14), status: 'active' },
    { name: 'Rolled Oats', category: 'Grains', quantity: 1, unit: 'kg', expiryDate: daysFromToday(45), status: 'active' },
    { name: 'Basmati Rice', category: 'Grains', quantity: 2, unit: 'kg', expiryDate: daysFromToday(120), status: 'active' },
    { name: 'Canned Beans', category: 'Other', quantity: 4, unit: 'can', expiryDate: daysFromToday(200), status: 'active' },
    { name: 'Green Tea', category: 'Beverages', quantity: 1, unit: 'box', expiryDate: daysFromToday(300), status: 'active' },

    // Resolved history (last 3 weeks) for chart
    { name: 'Bananas', category: 'Produce', quantity: 6, unit: 'pcs', expiryDate: daysFromToday(-1), status: 'consumed', resolvedAt: resolvedDaysAgo(1) },
    { name: 'Leftover Pasta', category: 'Other', quantity: 1, unit: 'box', expiryDate: daysFromToday(-1), status: 'wasted', resolvedAt: resolvedDaysAgo(2) },
    { name: 'Blueberries', category: 'Produce', quantity: 1, unit: 'pack', expiryDate: daysFromToday(-3), status: 'consumed', resolvedAt: resolvedDaysAgo(3) },
    { name: 'Tomato Soup', category: 'Other', quantity: 1, unit: 'can', expiryDate: daysFromToday(-2), status: 'consumed', resolvedAt: resolvedDaysAgo(5) },
    { name: 'Cream', category: 'Dairy', quantity: 1, unit: 'carton', expiryDate: daysFromToday(-4), status: 'wasted', resolvedAt: resolvedDaysAgo(6) },
    { name: 'Apples', category: 'Produce', quantity: 4, unit: 'pcs', expiryDate: daysFromToday(-5), status: 'consumed', resolvedAt: resolvedDaysAgo(8) },
    { name: 'Cooked Rice', category: 'Grains', quantity: 1, unit: 'box', expiryDate: daysFromToday(-6), status: 'wasted', resolvedAt: resolvedDaysAgo(9) },
    { name: 'Tofu', category: 'Proteins', quantity: 1, unit: 'pack', expiryDate: daysFromToday(-7), status: 'consumed', resolvedAt: resolvedDaysAgo(11) },
    { name: 'Salad Mix', category: 'Produce', quantity: 1, unit: 'bag', expiryDate: daysFromToday(-8), status: 'wasted', resolvedAt: resolvedDaysAgo(13) },
    { name: 'Milk Carton', category: 'Dairy', quantity: 1, unit: 'carton', expiryDate: daysFromToday(-10), status: 'consumed', resolvedAt: resolvedDaysAgo(15) },
    { name: 'Avocados', category: 'Produce', quantity: 2, unit: 'pcs', expiryDate: daysFromToday(-11), status: 'consumed', resolvedAt: resolvedDaysAgo(18) },
    { name: 'Yogurt Tub', category: 'Dairy', quantity: 1, unit: 'tub', expiryDate: daysFromToday(-12), status: 'wasted', resolvedAt: resolvedDaysAgo(20) },
  ];

  return items.map((item) => ({
    ...item,
    householdId,
    addedBy: userId,
  }));
}

async function seed() {
  try {
    await connectDB();

    const existingDemo = await User.findOne({ email: DEMO_EMAIL }).select('_id householdId');
    if (existingDemo) {
      await PantryItem.deleteMany({ householdId: existingDemo.householdId });
      await User.deleteMany({ householdId: existingDemo.householdId });
      await Household.deleteOne({ _id: existingDemo.householdId });
    } else {
      await Household.deleteOne({ inviteCode: DEMO_INVITE });
    }

    const household = await Household.create({
      name: 'ShelfLife Demo Household',
      inviteCode: DEMO_INVITE,
    });

    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
    const user = await User.create({
      name: 'Demo User',
      email: DEMO_EMAIL,
      password: passwordHash,
      householdId: household._id,
      notificationPreferences: { emailEnabled: true, reminderDaysBefore: 2 },
    });

    household.createdBy = user._id;
    await household.save();

    const items = buildSeedItems({ householdId: household._id, userId: user._id });
    await PantryItem.insertMany(items);

    console.log(`Seeded household "${household.name}" (${household.inviteCode})`);
    console.log(`Demo login: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
    console.log(`Inserted ${items.length} pantry items.`);
  } catch (error) {
    console.error('Seeding failed:', error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
