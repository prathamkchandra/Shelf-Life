import { Router } from 'express';
import {
  createItem,
  deleteItem,
  getItems,
  getStats,
  getStatsHistory,
  updateItem,
} from '../controllers/itemController.js';
import asyncHandler from '../middleware/asyncHandler.js';
import auth from '../middleware/auth.js';

const router = Router();

router.use(auth);

// /stats routes must be declared before any "/:id" route.
router.get('/stats/history', asyncHandler(getStatsHistory));
router.get('/stats', asyncHandler(getStats));
router.get('/', asyncHandler(getItems));
router.post('/', asyncHandler(createItem));
router.patch('/:id', asyncHandler(updateItem));
router.delete('/:id', asyncHandler(deleteItem));

export default router;
