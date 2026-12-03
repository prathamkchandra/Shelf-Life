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
    householdId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Household',
      required: [true, 'Household is required'],
      index: true,
    },
    addedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Added by user is required'],
    },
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
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Supports the household-scoped pantry list and stats queries.
pantryItemSchema.index({ householdId: 1, status: 1, expiryDate: 1 });

pantryItemSchema.virtual('daysUntilExpiry').get(function getDaysUntilExpiry() {
  if (!this.expiryDate) return null;
  return daysBetween(new Date(), this.expiryDate);
});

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
