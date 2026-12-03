import { Router } from 'express';
import asyncHandler from '../middleware/asyncHandler.js';
import auth from '../middleware/auth.js';
import { getMe, login, register, updatePreferences } from '../controllers/authController.js';

const router = Router();

router.post('/register', asyncHandler(register));
router.post('/login', asyncHandler(login));
router.get('/me', auth, asyncHandler(getMe));
router.patch('/preferences', auth, asyncHandler(updatePreferences));

export default router;
