import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { User } from "../moduels/auth/auth.model.js";
import { ForbiddenError, UnauthorizedError } from "../utils/error.js";

export interface AuthRequest extends Request {
  userId?: string;
  role?: "user" | "admin";
}

/**
 * Verifies the token, then loads the account on every request so a deleted or suspended
 * user loses access immediately instead of when the token expires.
 */
export const authMiddleware = async (req: AuthRequest, _res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) throw new UnauthorizedError("Authentication token is required");
  let userId: string;
  try {
    userId = (jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] }) as { userId: string }).userId;
  } catch {
    throw new UnauthorizedError("Invalid or expired token");
  }
  const user = await User.findById(userId).select("role status");
  if (!user) throw new UnauthorizedError("Invalid or expired token");
  if (user.status === "suspended") throw new ForbiddenError("This account is suspended. Contact the administrator.");
  req.userId = userId;
  req.role = user.role;
  next();
};

// Role comes from the DB lookup above, not the token, so a demoted admin loses access immediately.
export const requireAdmin = (req: AuthRequest, _res: Response, next: NextFunction) => {
  if (req.role !== "admin") throw new ForbiddenError("Admin access required");
  next();
};
