import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import {
  generateAccessToken,
  createRefreshSession,
  rotateRefreshSession,
  revokeRefreshSession,
} from '../services/token.service.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import {
  BadRequestError,
  ConflictError,
  UnauthorizedError,
} from '../utils/errors.js';
import { AuthenticatedRequest } from '../types/index.js';
import { ENV } from '../config/env.js';

const REFRESH_COOKIE_NAME = 'devcollab_refresh_token';

const getCookieOptions = () => ({
  httpOnly: true,
  secure: ENV.NODE_ENV === 'production',
  sameSite: (ENV.NODE_ENV === 'production' ? 'none' : 'lax') as 'none' | 'lax',
  maxAge: ENV.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
  path: '/',
});

export const register = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { name, email, password } = req.body;

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      throw new ConflictError('An account with this email address already exists');
    }

    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(password, salt);

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      platformRole: 'USER', // Always default to USER
      isActive: true,
    });

    const accessToken = generateAccessToken({
      userId: user._id.toString(),
      email: user.email,
      platformRole: user.platformRole,
    });

    const refreshToken = await createRefreshSession(user._id);

    res.cookie(REFRESH_COOKIE_NAME, refreshToken, getCookieOptions());

    sendSuccess(
      res,
      'Registration successful',
      {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          platformRole: user.platformRole,
          avatar: user.avatar,
        },
        accessToken,
      },
      201
    );
  } catch (error) {
    next(error);
  }
};

export const login = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    if (!user.isActive) {
      throw new UnauthorizedError('This account is deactivated. Contact an administrator.');
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const accessToken = generateAccessToken({
      userId: user._id.toString(),
      email: user.email,
      platformRole: user.platformRole,
    });

    const refreshToken = await createRefreshSession(user._id);

    res.cookie(REFRESH_COOKIE_NAME, refreshToken, getCookieOptions());

    sendSuccess(res, 'Login successful', {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        platformRole: user.platformRole,
        avatar: user.avatar,
        bio: user.bio,
        skills: user.skills,
      },
      accessToken,
    });
  } catch (error) {
    next(error);
  }
};

export const refresh = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const rawRefreshToken = req.cookies[REFRESH_COOKIE_NAME];
    if (!rawRefreshToken) {
      throw new UnauthorizedError('No refresh token provided');
    }

    const rotationResult = await rotateRefreshSession(rawRefreshToken);
    if (!rotationResult) {
      res.clearCookie(REFRESH_COOKIE_NAME, getCookieOptions());
      throw new UnauthorizedError('Invalid or expired refresh token session');
    }

    const user = await User.findById(rotationResult.userId);
    if (!user || !user.isActive) {
      res.clearCookie(REFRESH_COOKIE_NAME, getCookieOptions());
      throw new UnauthorizedError('User account not found or deactivated');
    }

    const newAccessToken = generateAccessToken({
      userId: user._id.toString(),
      email: user.email,
      platformRole: user.platformRole,
    });

    res.cookie(REFRESH_COOKIE_NAME, rotationResult.newRefreshToken, getCookieOptions());

    sendSuccess(res, 'Token refreshed successfully', {
      accessToken: newAccessToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        platformRole: user.platformRole,
        avatar: user.avatar,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const logout = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const rawRefreshToken = req.cookies[REFRESH_COOKIE_NAME];
    if (rawRefreshToken) {
      await revokeRefreshSession(rawRefreshToken);
    }

    res.clearCookie(REFRESH_COOKIE_NAME, getCookieOptions());
    sendSuccess(res, 'Logged out successfully');
  } catch (error) {
    next(error);
  }
};

export const getMe = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await User.findById(req.user!._id);
    if (!user) {
      throw new UnauthorizedError('User not found');
    }

    sendSuccess(res, 'Profile retrieved', { user });
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user!._id).select('+passwordHash');
    if (!user) {
      throw new UnauthorizedError('User not found');
    }

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      throw new BadRequestError('Current password is incorrect');
    }

    const salt = await bcrypt.genSalt(12);
    user.passwordHash = await bcrypt.hash(newPassword, salt);
    await user.save();

    sendSuccess(res, 'Password changed successfully');
  } catch (error) {
    next(error);
  }
};
