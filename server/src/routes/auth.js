import express from 'express';
import { User } from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { createToken } from '../utils/token.js';
import { validateRegistrationPayload } from '../utils/studentIdentity.js';

function sanitizeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    college: user.college,
    sapId: user.sapId || '',
  };
}

export function createAuthRouter({ UserModel = User, authMiddleware = requireAuth } = {}) {
  const router = express.Router();

  router.post(
    '/register',
    asyncHandler(async (req, res) => {
      const validation = validateRegistrationPayload(req.body);

      if (!validation.ok) {
        return res.status(400).json({ message: validation.errors.join(' ') });
      }

      const { name, sapId, college, email, password } = validation.value;

      const existingSap = await UserModel.findOne({ sapId });
      if (existingSap) {
        return res.status(409).json({ message: 'SAP ID already registered' });
      }

      const existingEmail = await UserModel.findOne({ email });
      if (existingEmail) {
        return res.status(409).json({ message: 'Email already registered' });
      }

      const user = await UserModel.create({
        name,
        sapId,
        college,
        email,
        password,
      });

      const token = createToken(user._id);

      res.status(201).json({
        token,
        user: sanitizeUser(user),
      });
    })
  );

  router.post(
    '/login',
    asyncHandler(async (req, res) => {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ message: 'Email and password are required' });
      }

      const user = await UserModel.findOne({ email: String(email).toLowerCase() }).select(
        '+password'
      );

      if (!user) {
        return res.status(401).json({ message: 'Invalid email or password' });
      }

      const passwordMatches = await user.comparePassword(password);

      if (!passwordMatches) {
        return res.status(401).json({ message: 'Invalid email or password' });
      }

      const token = createToken(user._id);

      res.json({
        token,
        user: sanitizeUser(user),
      });
    })
  );

  router.get(
    '/me',
    authMiddleware,
    asyncHandler(async (req, res) => {
      res.json({ user: sanitizeUser(req.user) });
    })
  );

  return router;
}

export default createAuthRouter();
