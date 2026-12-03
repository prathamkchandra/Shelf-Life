import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import PantryItem from './models/PantryItem.js';
import { addDays } from './utils/dates.js';

const daysFromToday = (days) => addDays(new Date(), days);

/**
 * A realistic demo pantry:
 * - 4 active items need attention (expired / within 3 days)
 * - 4 active items are comfortably fresh
 * - 1 consumed + 1 wasted so the Food Saved score is meaningful (50%)
 */
const seedItems = [
  {
    name: 'Baby Spinach',
    category: 'Produce',
    quantity: 1,
    unit: 'bag',
    expiryDate: daysFromToday(-1),
    status: 'active',
  },
  {
    name: 'Greek Yogurt',
    category: 'Dairy',
    quantity: 2,
    unit: 'tubs',
    expiryDate: daysFromToday(2),
    status: 'active',
  },
  {
    name: 'Whole Milk',
    category: 'Dairy',
    quantity: 1,
    unit: 'L',
    expiryDate: daysFromToday(0),
    status: 'active',
  },
  {
    name: 'Sourdough Bread',
    category: 'Grains',
    quantity: 1,
    unit: 'loaf',
    expiryDate: daysFromToday(3),
    status: 'active',
  },
  {
    name: 'Chicken Breast',
    category: 'Proteins',
    quantity: 2,
    unit: 'packs',
    expiryDate: daysFromToday(5),
    status: 'active',
  },
  {
    name: 'Orange Juice',
    category: 'Beverages',
    quantity: 1,
    unit: 'bottle',
    expiryDate: daysFromToday(9),
    status: 'active',
  },
  {
    name: 'Almond Milk',
    category: 'Beverages',
    quantity: 1,
    unit: 'carton',
    expiryDate: daysFromToday(21),
    status: 'active',
  },
  {
    name: 'Basmati Rice',
    category: 'Grains',
    quantity: 2,
    unit: 'kg',
    expiryDate: daysFromToday(240),
    status: 'active',
  },
  {
    name: 'Free-Range Eggs',
    category: 'Dairy',
    quantity: 12,
    unit: 'pcs',
    expiryDate: daysFromToday(14),
    status: 'consumed',
  },
  {
    name: 'Leftover Pasta',
    category: 'Other',
    quantity: 1,
    unit: 'box',
    expiryDate: daysFromToday(1),
    status: 'wasted',
  },
];

async function seed() {
  try {
    await connectDB();

    await PantryItem.deleteMany({});
    const created = await PantryItem.insertMany(seedItems);

    const attention = created.filter((item) => item.urgency !== 'fresh').length;
    console.log(`Seeded ${created.length} pantry items (${attention} archived or expiring soon).`);
    console.log('Demo data is ready — start the API with: npm run dev');
  } catch (error) {
    console.error('Seeding failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
