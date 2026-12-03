import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Household from '../models/Household.js';
import User from '../models/User.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function signToken(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    const err = new Error('JWT_SECRET is not configured');
    err.statusCode = 500;
    throw err;
  }

  return jwt.sign(
    { userId: user._id.toString(), householdId: user.householdId.toString() },
    secret,
    { expiresIn: '7d' }
  );
}

async function generateInviteCode() {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    let code = '';
    for (let i = 0; i < 6; i += 1) {
      code += INVITE_ALPHABET[Math.floor(Math.random() * INVITE_ALPHABET.length)];
    }
    // eslint-disable-next-line no-await-in-loop
    const exists = await Household.exists({ inviteCode: code });
    if (!exists) return code;
  }
  throw new Error('Could not generate a unique invite code');
}

function sanitizeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    householdId: user.householdId.toString(),
    notificationPreferences: {
      emailEnabled: user.notificationPreferences?.emailEnabled ?? true,
      reminderDaysBefore: user.notificationPreferences?.reminderDaysBefore ?? 2,
    },
    createdAt: user.createdAt,
  };
}

function sanitizeHousehold(household) {
  return {
    id: household._id.toString(),
    name: household.name,
    inviteCode: household.inviteCode,
    createdBy: household.createdBy?.toString?.() ?? household.createdBy,
  };
}

function validateRegister(body) {
  const errors = [];
  const name = String(body?.name ?? '').trim();
  const email = String(body?.email ?? '').trim().toLowerCase();
  const password = String(body?.password ?? '');
  const householdName = String(body?.householdName ?? '').trim();
  const inviteCode = String(body?.inviteCode ?? '').trim().toUpperCase();

  if (!name) errors.push({ field: 'name', message: 'Name is required' });
  if (!email || !EMAIL_RE.test(email)) errors.push({ field: 'email', message: 'Valid email is required' });
  if (password.length < 8) errors.push({ field: 'password', message: 'Password must be at least 8 characters' });
  if (!householdName && !inviteCode) {
    errors.push({ field: 'householdName', message: 'Provide a household name or an invite code' });
  }
  if (householdName && inviteCode) {
    errors.push({ field: 'inviteCode', message: 'Use either a household name or an invite code, not both' });
  }

  return { errors, name, email, password, householdName, inviteCode };
}

export async function register(req, res) {
  const { errors, name, email, password, householdName, inviteCode } = validateRegister(req.body);
  if (errors.length > 0) {
    return res.status(400).json({ message: 'Validation failed', details: errors });
  }

  const existing = await User.findOne({ email });
  if (existing) {
    return res.status(409).json({ message: 'An account with this email already exists' });
  }

  let household;
  let createdHousehold = false;

  if (inviteCode) {
    household = await Household.findOne({ inviteCode });
    if (!household) {
      return res.status(404).json({ message: 'Invite code not found' });
    }
  } else {
    household = await Household.create({
      name: householdName,
      inviteCode: await generateInviteCode(),
    });
    createdHousehold = true;
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name,
      email,
      password: passwordHash,
      householdId: household._id,
    });

    if (createdHousehold && !household.createdBy) {
      household.createdBy = user._id;
      await household.save();
    }

    const token = signToken(user);
    return res.status(201).json({
      token,
      user: sanitizeUser(user),
      household: sanitizeHousehold(household),
    });
  } catch (error) {
    // Avoid orphaning a newly created household if user creation fails.
    if (createdHousehold) {
      await Household.deleteOne({ _id: household._id, createdBy: { $exists: false } });
    }
    throw error;
  }
}

export async function login(req, res) {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');

  if (!email || !password) {
    return res.status(400).json({
      message: 'Validation failed',
      details: [
        ...(!email ? [{ field: 'email', message: 'Email is required' }] : []),
        ...(!password ? [{ field: 'password', message: 'Password is required' }] : []),
      ],
    });
  }

  const user = await User.findOne({ email }).select('+password');
  if (!user) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  const ok = await bcrypt.compare(password, user.password);
  if (!ok) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  const household = await Household.findById(user.householdId);
  if (!household) {
    return res.status(404).json({ message: 'Household not found' });
  }

  const token = signToken(user);
  return res.json({
    token,
    user: sanitizeUser(user),
    household: sanitizeHousehold(household),
  });
}

export async function getMe(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  const household = await Household.findById(user.householdId);
  if (!household) {
    return res.status(404).json({ message: 'Household not found' });
  }

  return res.json({
    user: sanitizeUser(user),
    household: sanitizeHousehold(household),
  });
}

export async function updatePreferences(req, res) {
  const updates = {};
  const prefs = req.body?.notificationPreferences ?? req.body ?? {};

  if (prefs.emailEnabled !== undefined) {
    if (typeof prefs.emailEnabled !== 'boolean') {
      return res.status(400).json({
        message: 'Validation failed',
        details: [{ field: 'emailEnabled', message: 'emailEnabled must be a boolean' }],
      });
    }
    updates['notificationPreferences.emailEnabled'] = prefs.emailEnabled;
  }

  if (prefs.reminderDaysBefore !== undefined) {
    const days = Number(prefs.reminderDaysBefore);
    if (!Number.isInteger(days) || days < 0 || days > 14) {
      return res.status(400).json({
        message: 'Validation failed',
        details: [{ field: 'reminderDaysBefore', message: 'reminderDaysBefore must be an integer between 0 and 14' }],
      });
    }
    updates['notificationPreferences.reminderDaysBefore'] = days;
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ message: 'No valid preferences provided' });
  }

  const user = await User.findByIdAndUpdate(req.user.id, { $set: updates }, { new: true, runValidators: true });
  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  return res.json({ user: sanitizeUser(user) });
}
