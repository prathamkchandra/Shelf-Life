import mongoose from 'mongoose';
import PantryItem, { CATEGORIES, STATUSES } from '../models/PantryItem.js';
import { addDays, startOfUtcDay } from '../utils/dates.js';

const ALLOWED_STATUS_FILTERS = [...STATUSES, 'all'];
const ALLOWED_EXPIRY_WINDOWS = ['all', 'expired', 'today', 'tomorrow', 'expiring_soon'];
const UPDATABLE_FIELDS = ['name', 'category', 'quantity', 'unit', 'expiryDate', 'status'];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parsePagination(query) {
  const pageRaw = Number(query.page ?? 1);
  const limitRaw = Number(query.limit ?? 10);

  const page = Number.isInteger(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const limitBase = Number.isInteger(limitRaw) && limitRaw > 0 ? limitRaw : 10;
  const limit = Math.min(limitBase, 50);
  return { page, limit, skip: (page - 1) * limit };
}

function buildExpiryWindowFilter(window) {
  const today = startOfUtcDay();
  const tomorrow = addDays(today, 1);
  const dayAfterTomorrow = addDays(today, 2);
  const inFourDays = addDays(today, 4);

  switch (window) {
    case 'expired':
      return { expiryDate: { $lt: today } };
    case 'today':
      return { expiryDate: { $gte: today, $lt: tomorrow } };
    case 'tomorrow':
      return { expiryDate: { $gte: tomorrow, $lt: dayAfterTomorrow } };
    case 'expiring_soon':
      // Strict "next 3 days": today through +3 days, excluding already-expired items.
      return { expiryDate: { $gte: today, $lt: inFourDays } };
    case 'all':
    default:
      return {};
  }
}

export async function getItems(req, res) {
  const { status = 'active', category, search, expiryWindow = 'all' } = req.query;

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

  if (!ALLOWED_EXPIRY_WINDOWS.includes(expiryWindow)) {
    return res.status(400).json({
      message: `Invalid expiryWindow "${expiryWindow}". Expected one of: ${ALLOWED_EXPIRY_WINDOWS.join(', ')}`,
    });
  }

  const { page, limit, skip } = parsePagination(req.query);
  const filter = { householdId: req.user.householdId };

  if (status !== 'all') filter.status = status;
  if (category) filter.category = category;
  Object.assign(filter, buildExpiryWindowFilter(expiryWindow));

  if (typeof search === 'string' && search.trim()) {
    const term = search.trim().slice(0, 100);
    filter.name = { $regex: escapeRegex(term), $options: 'i' };
  }

  const [total, items] = await Promise.all([
    PantryItem.countDocuments(filter),
    PantryItem.find(filter).sort({ expiryDate: 1, createdAt: 1 }).skip(skip).limit(limit),
  ]);

  return res.json({
    data: items,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
}

export async function getStats(req, res) {
  const today = startOfUtcDay();
  const tomorrow = addDays(today, 1);
  const dayAfterTomorrow = addDays(today, 2);
  const expiringThreshold = addDays(today, 4);

  const [result] = await PantryItem.aggregate([
    { $match: { householdId: new mongoose.Types.ObjectId(req.user.householdId) } },
    {
      $group: {
        _id: null,
        activeCount: { $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] } },
        consumedCount: { $sum: { $cond: [{ $eq: ['$status', 'consumed'] }, 1, 0] } },
        wastedCount: { $sum: { $cond: [{ $eq: ['$status', 'wasted'] }, 1, 0] } },
        expiredCount: {
          $sum: {
            $cond: [{ $and: [{ $eq: ['$status', 'active'] }, { $lt: ['$expiryDate', today] }] }, 1, 0],
          },
        },
        expiringTodayCount: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ['$status', 'active'] }, { $gte: ['$expiryDate', today] }, { $lt: ['$expiryDate', tomorrow] }] },
              1,
              0,
            ],
          },
        },
        expiringTomorrowCount: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ['$status', 'active'] },
                  { $gte: ['$expiryDate', tomorrow] },
                  { $lt: ['$expiryDate', dayAfterTomorrow] },
                ],
              },
              1,
              0,
            ],
          },
        },
        expiringSoonCount: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ['$status', 'active'] },
                  { $gte: ['$expiryDate', today] },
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
    expiredCount: 0,
    expiringTodayCount: 0,
    expiringTomorrowCount: 0,
    expiringSoonCount: 0,
  };

  const resolvedCount = counts.consumedCount + counts.wastedCount;
  const rawSaveRate = resolvedCount === 0 ? 100 : (counts.consumedCount / resolvedCount) * 100;

  return res.json({
    ...counts,
    saveRate: Math.round(rawSaveRate * 10) / 10,
  });
}

export async function getStatsHistory(req, res) {
  const householdId = new mongoose.Types.ObjectId(req.user.householdId);
  const since = addDays(startOfUtcDay(), -29);
  const until = addDays(startOfUtcDay(), 1);

  const rows = await PantryItem.aggregate([
    {
      $match: {
        householdId,
        status: { $in: ['consumed', 'wasted'] },
        resolvedAt: { $gte: since, $lt: until },
      },
    },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$resolvedAt' } },
        consumed: { $sum: { $cond: [{ $eq: ['$status', 'consumed'] }, 1, 0] } },
        wasted: { $sum: { $cond: [{ $eq: ['$status', 'wasted'] }, 1, 0] } },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const byDate = new Map(rows.map((row) => [row._id, row]));
  const data = [];

  for (let i = 0; i < 30; i += 1) {
    const date = addDays(since, i).toISOString().slice(0, 10);
    const row = byDate.get(date);
    const consumed = row?.consumed ?? 0;
    const wasted = row?.wasted ?? 0;
    const resolved = consumed + wasted;
    const saveRate = resolved === 0 ? 100 : Math.round((consumed / resolved) * 1000) / 10;
    data.push({ date, consumed, wasted, saveRate });
  }

  return res.json(data);
}

export async function createItem(req, res) {
  const payload = {
    ...(req.body ?? {}),
    householdId: req.user.householdId,
    addedBy: req.user.id,
  };

  if (payload.status === 'consumed' || payload.status === 'wasted') {
    payload.resolvedAt = payload.resolvedAt ? new Date(payload.resolvedAt) : new Date();
  }

  const item = await PantryItem.create(payload);
  return res.status(201).json(item);
}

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

  if (updates.status === 'consumed' || updates.status === 'wasted') {
    updates.resolvedAt = new Date();
  } else if (updates.status === 'active') {
    updates.resolvedAt = null;
  }

  const item = await PantryItem.findOneAndUpdate(
    { _id: req.params.id, householdId: req.user.householdId },
    updates,
    { new: true, runValidators: true }
  );

  if (!item) {
    return res.status(404).json({ message: 'Item not found' });
  }

  return res.json(item);
}

export async function deleteItem(req, res) {
  const item = await PantryItem.findOneAndDelete({
    _id: req.params.id,
    householdId: req.user.householdId,
  });

  if (!item) {
    return res.status(404).json({ message: 'Item not found' });
  }

  return res.json({ message: 'Item deleted', item });
}
