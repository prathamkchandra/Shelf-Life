import { Router } from 'express';
import asyncHandler from '../middleware/asyncHandler.js';
import auth from '../middleware/auth.js';
import { sendExpiryReminders } from '../services/reminderService.js';

const router = Router();

router.use(auth);

router.post(
  '/trigger',
  asyncHandler(async (req, res) => {
    const summary = await sendExpiryReminders({ householdId: req.user.householdId });
    res.json({ message: 'Reminder check completed', ...summary });
  })
);

export default router;
