/**
 * Custom Error Classes
 * 
 * Provides a hierarchy of error classes for consistent error handling
 * across the application. Each error class has a specific HTTP status code.
 */

/**
 * Base custom error class
 * 
 * Extends native Error to add HTTP status code and operational flag
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly errors?: any[] | undefined;

  constructor(
    message: string,
    statusCode: number = 500,
    isOperational: boolean = true,
    errors?: any[]
  ) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.errors = errors;

    // Capture stack trace (excluding constructor call)
    Error.captureStackTrace(this, this.constructor);

    // Set prototype explicitly for instanceof checks
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

/**
 * 400 - Bad Request
 * Use when the request is malformed or missing required fields
 */
export class BadRequestError extends AppError {
  constructor(message: string = 'Bad Request', errors?: any[]) {
    super(message, 400, true, errors);
    Object.setPrototypeOf(this, BadRequestError.prototype);
  }
}

/**
 * 401 - Unauthorized
 * Use when authentication is required but not provided or invalid
 */
export class UnauthorizedError extends AppError {
  constructor(message: string = 'Authentication required', errors?: any[]) {
    super(message, 401, true, errors);
    Object.setPrototypeOf(this, UnauthorizedError.prototype);
  }
}

/**
 * 403 - Forbidden
 * Use when user is authenticated but doesn't have permission
 */
export class ForbiddenError extends AppError {
  constructor(message: string = 'Access forbidden', errors?: any[]) {
    super(message, 403, true, errors);
    Object.setPrototypeOf(this, ForbiddenError.prototype);
  }
}

/**
 * 404 - Not Found
 * Use when the requested resource doesn't exist
 */
export class NotFoundError extends AppError {
  constructor(message: string = 'Resource not found', errors?: any[]) {
    super(message, 404, true, errors);
    Object.setPrototypeOf(this, NotFoundError.prototype);
  }
}

/**
 * 409 - Conflict
 * Use when there's a conflict with existing data (e.g., duplicate email)
 */
export class ConflictError extends AppError {
  constructor(message: string = 'Resource conflict', errors?: any[]) {
    super(message, 409, true, errors);
    Object.setPrototypeOf(this, ConflictError.prototype);
  }
}

/**
 * 422 - Validation Error
 * Use when input validation fails
 */
export class ValidationError extends AppError {
  constructor(message: string = 'Validation failed', errors?: any[]) {
    super(message, 422, true, errors);
    Object.setPrototypeOf(this, ValidationError.prototype);
  }
}

/**
 * 429 - Too Many Requests
 * Use when rate limit is exceeded
 */
export class RateLimitError extends AppError {
  constructor(message: string = 'Too many requests', errors?: any[]) {
    super(message, 429, true, errors);
    Object.setPrototypeOf(this, RateLimitError.prototype);
  }
}

/**
 * 500 - Internal Server Error
 * Use for unexpected errors (programming errors, not user errors)
 * isOperational is set to false because this shouldn't happen
 */
export class InternalServerError extends AppError {
  constructor(message: string = 'Internal server error', errors?: any[]) {
    super(message, 500, false, errors);
    Object.setPrototypeOf(this, InternalServerError.prototype);
  }
}   