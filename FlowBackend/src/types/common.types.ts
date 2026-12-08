/**
 * Common types used across the application
 */

export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  token?: string;
}

export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
}

export interface ErrorResponse {
  success: false;
  message: string;
  statusCode: number;
  stack?: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}
