/**
 * Common utility functions
 */

import type { Response } from "express";
import type { ApiResponse } from "../types/common.types.js";

/**
 * Send a standardized success response
 */
export const sendSuccessResponse = <T = any>(
  res: Response,
  statusCode: number,
  message: string,
  data?: T,
  token?: string
): Response => {
  const response: ApiResponse<T> = {
    success: true,
    message,
    ...(data && { data }),
    ...(token && { token }),
  };

  return res.status(statusCode).json(response);
};

/**
 * Send a standardized error response
 */
export const sendErrorResponse = (
  res: Response,
  statusCode: number,
  message: string
): Response => {
  return res.status(statusCode).json({
    success: false,
    message,
  });
};

/**
 * Calculate pagination parameters
 */
export const calculatePagination = (page: number = 1, limit: number = 10) => {
  const pageNumber = Math.max(1, page);
  const limitNumber = Math.max(1, Math.min(limit, 100)); // Max 100 items per page
  const skip = (pageNumber - 1) * limitNumber;

  return {
    page: pageNumber,
    limit: limitNumber,
    skip,
  };
};

/**
 * Generate pagination metadata
 */
export const generatePaginationMetadata = (
  page: number,
  limit: number,
  total: number
) => {
  const pages = Math.ceil(total / limit);

  return {
    page,
    limit,
    total,
    pages,
  };
};

/**
 * Hash a string (you might want to use bcrypt for passwords)
 */
export const hashString = (str: string): string => {
  return Buffer.from(str).toString("base64");
};

/**
 * Compare hashed strings
 */
export const compareHashedString = (str: string, hash: string): boolean => {
  return hash === Buffer.from(str).toString("base64");
};
