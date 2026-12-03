import mongoose from 'mongoose';
import { daysBetween } from '../utils/dates.js';

const CATEGORIES = [
  'Produce',
  'Dairy',
  'Grains',
  'Proteins',
  'Beverages',
  'Other',
];

const STATUSES = ['active', 'consumed', 'wasted'];

const pantryItemSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
      maxlength: [80, 'Item name cannot exceed 80 characters'],
    },
    category: {
      type: String,
      enum: {
        values: CATEGORIES,
        message: '{VALUE} is not a supported category',
      },
      default: 'Other',
    },
    quantity: {
      type: Number,
      min: [1, 'Quantity must be at least 1'],
      default: 1,
    },
    unit: {
      type: String,
      default: 'pcs',
      trim: true,
    },
    expiryDate: {
      type: Date,
      required: [true, 'Expiry date is required'],
    },
    status: {
      type: String,
      enum: {
        values: STATUSES,
        message: '{VALUE} is not a valid status',
      },
      default: 'active',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Supports the two hottest queries: active pantry sorted by expiry, and stats.
pantryItemSchema.index({ status: 1, expiryDate: 1 });

/**
 * Whole calendar days from today until expiry (negative when expired).
 * Both dates are normalized to UTC midnight so the value is timezone-stable.
 */
pantryItemSchema.virtual('daysUntilExpiry').get(function getDaysUntilExpiry() {
  if (!this.expiryDate) return null;
  return daysBetween(new Date(), this.expiryDate);
});

/**
 * Derived urgency bucket used by the UI. Derived values stay out of the
 * database so they can never drift out of sync with status/expiryDate.
 */
pantryItemSchema.virtual('urgency').get(function getUrgency() {
  if (this.status !== 'active') return 'archived';

  const days = this.daysUntilExpiry;
  if (days === null) return 'fresh';
  if (days < 0) return 'expired';
  if (days <= 3) return 'expiring_soon';
  return 'fresh';
});

export { CATEGORIES, STATUSES };
export default mongoose.model('PantryItem', pantryItemSchema);
