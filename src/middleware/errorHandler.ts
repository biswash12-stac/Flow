import type { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/error.js";

/**
 * Global Error Handler Middleware
 *
 * Catches all errors from routes and returns a consistent response.
 * Handles:
 * - Custom AppError classes (NotFound, Validation, etc.)
 * - MongoDB errors (duplicate key, validation, cast)
 * - JWT errors (invalid token, expired token)
 * - Unknown errors (defaults to 500)
 */

/**
 * MongoDB duplicate key error
 */
interface MongoDuplicateKeyError extends Error {
  code: number;
  keyValue?: Record<string, any>;
}

/**
 * MongoDB validation error
 */
interface MongoValidationError extends Error {
  name: "ValidationError";
  errors: Record<string, { message: string }>;
}

/**
 * MongoDB cast error (invalid ObjectId)
 */
interface MongoCastError extends Error {
  name: "CastError";
  path: string;
  value: any;
}

/**
 * JWT error
 */
interface JwtError extends Error {
  name: "JsonWebTokenError" | "TokenExpiredError";
}

/**
 * Type guard: Check if error is a MongoDB duplicate key error
 */
const isMongoDuplicateKeyError = (err: any): err is MongoDuplicateKeyError => {
  return err?.code === 11000;
};

/**
 * Type guard: Check if error is a MongoDB validation error
 */
const isMongoValidationError = (err: any): err is MongoValidationError => {
  return err?.name === "ValidationError";
};

/**
 * Type guard: Check if error is a MongoDB cast error
 */
const isMongoCastError = (err: any): err is MongoCastError => {
  return err?.name === "CastError";
};

/**
 * Type guard: Check if error is a JWT error
 */
const isJwtError = (err: any): err is JwtError => {
  return err?.name === "JsonWebTokenError" || err?.name === "TokenExpiredError";
};

/**
 * Global error handler
 */
export const globalErrorHandler = (
  err: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // Default values
  let statusCode = 500;
  let message = "Internal Server Error";
  let errors: any[] | undefined = undefined;
  let isOperational = false;

  // ============================================
  // 1. Check if it's our custom AppError
  // ============================================
  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    errors = err.errors;
    isOperational = err.isOperational;
  }

  // 2. Check MongoDB duplicate key error
  else if (isMongoDuplicateKeyError(err)) {
    statusCode = 409;
    message = "Duplicate field value";
    const field = err.keyValue ? Object.keys(err.keyValue)[0] : "field";
    errors = [`${field} already exists`];
    isOperational = true;
  }

  // 3. Check MongoDB validation error
  else if (isMongoValidationError(err)) {
    statusCode = 422;
    message = "Validation failed";
    errors = Object.values(err.errors).map((e) => e.message);
    isOperational = true;
  }

  // 4. Check MongoDB cast error (invalid ObjectId)
  else if (isMongoCastError(err)) {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
    isOperational = true;
  }

  // 5. Check JWT errors
  else if (isJwtError(err)) {
    statusCode = 401;
    message =
      err.name === "TokenExpiredError"
        ? "Token has expired"
        : "Invalid token";
    isOperational = true;
  }

  // 6. Log the error
  if (isOperational) {
    // User error - log minimal
    console.warn("Operational Error:", {
      message,
      statusCode,
      path: req.path,
      method: req.method,
    });
  } else {
    // Programming error - log full details
    console.error("Programming Error:", {
      message: err.message,
      statusCode,
      stack: err.stack,
      path: req.path,
      method: req.method,
    });
  }

  // 7. Build response
  const response: any = {
    error: {
      message,
      code: statusCode,
    },
  };

  // Add detailed errors if any
  if (errors && errors.length > 0) {
    response.error.details = errors;
  }

  // Add stack trace in development only
  if (process.env.NODE_ENV === "development") {
    response.error.stack = err.stack;
  }

  // 8. response lai send garxa with status code

  res.status(statusCode).json(response);
};