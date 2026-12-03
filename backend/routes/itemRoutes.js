import { Router } from 'express';
import {
  createItem,
  deleteItem,
  getItems,
  getStats,
  updateItem,
} from '../controllers/itemController.js';
import asyncHandler from '../middleware/asyncHandler.js';

const router = Router();

// /stats must be declared before any "/:id" route.
router.get('/stats', asyncHandler(getStats));
router.get('/', asyncHandler(getItems));
router.post('/', asyncHandler(createItem));
router.patch('/:id', asyncHandler(updateItem));
router.delete('/:id', asyncHandler(deleteItem));

export default router;
