import PantryItem, { CATEGORIES, STATUSES } from '../models/PantryItem.js';
import { addDays } from '../utils/dates.js';

const ALLOWED_STATUS_FILTERS = [...STATUSES, 'all'];
const UPDATABLE_FIELDS = ['name', 'category', 'quantity', 'unit', 'expiryDate', 'status'];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * GET /api/items
 * Query params: status (active | consumed | wasted | all, default active),
 * category, search (case-insensitive name match).
 * Results are always sorted by soonest expiry.
 */
export async function getItems(req, res) {
  const { status = 'active', category, search } = req.query;

  if (!ALLOWED_STATUS_FILTERS.includes(status)) {
    return res.status(400).json({
      message: `Invalid status "${status}". Expected one of: ${ALLOWED_STATUS_FILTERS.join(', ')}`,
    });
  }

  if (category && !CATEGORIES.includes(category)) {
    return res.status(400).json({
      message: `Invalid category "${category}". Expected one of: ${CATEGORIES.join(', ')}`,
    });
  }

  const filter = {};
  if (status !== 'all') filter.status = status;
  if (category) filter.category = category;

  if (typeof search === 'string' && search.trim()) {
    const term = search.trim().slice(0, 100);
    filter.name = { $regex: escapeRegex(term), $options: 'i' };
  }

  const items = await PantryItem.find(filter).sort({ expiryDate: 1 });
  return res.json(items);
}

/**
 * GET /api/items/stats
 * One aggregation pass groups every item and counts the dashboard buckets.
 */
export async function getStats(req, res) {
  // Exclusive boundary: everything before the start of "today + 4" is
  // already expired or expires within the next 3 calendar days.
  const expiringThreshold = addDays(new Date(), 4);

  const [result] = await PantryItem.aggregate([
    {
      $group: {
        _id: null,
        activeCount: {
          $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] },
        },
        consumedCount: {
          $sum: { $cond: [{ $eq: ['$status', 'consumed'] }, 1, 0] },
        },
        wastedCount: {
          $sum: { $cond: [{ $eq: ['$status', 'wasted'] }, 1, 0] },
        },
        expiringSoonCount: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ['$status', 'active'] },
                  { $lt: ['$expiryDate', expiringThreshold] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
    { $project: { _id: 0 } },
  ]);

  const counts = result ?? {
    activeCount: 0,
    consumedCount: 0,
    wastedCount: 0,
    expiringSoonCount: 0,
  };

  const resolvedCount = counts.consumedCount + counts.wastedCount;
  const rawSaveRate = resolvedCount === 0 ? 100 : (counts.consumedCount / resolvedCount) * 100;

  return res.json({
    ...counts,
    saveRate: Math.round(rawSaveRate * 10) / 10,
  });
}

/** POST /api/items */
export async function createItem(req, res) {
  // An empty request body should fail model validation (400), not throw a 500.
  const item = await PantryItem.create(req.body ?? {});
  return res.status(201).json(item);
}

/** PATCH /api/items/:id */
export async function updateItem(req, res) {
  const updates = {};
  for (const field of UPDATABLE_FIELDS) {
    if (req.body?.[field] !== undefined) updates[field] = req.body[field];
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({
      message: 'No valid fields provided for update',
      details: UPDATABLE_FIELDS.map((field) => ({
        field,
        message: `${field} can be updated`,
      })),
    });
  }

  const item = await PantryItem.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });

  if (!item) {
    return res.status(404).json({ message: 'Item not found' });
  }

  return res.json(item);
}

/** DELETE /api/items/:id */
export async function deleteItem(req, res) {
  const item = await PantryItem.findByIdAndDelete(req.params.id);

  if (!item) {
    return res.status(404).json({ message: 'Item not found' });
  }

  return res.json({ message: 'Item deleted', item });
}
