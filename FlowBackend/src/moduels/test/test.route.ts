import { Router } from "express";
import {
  NotFoundError,
  ValidationError,
  UnauthorizedError,
  ConflictError,
  BadRequestError,
  ForbiddenError,
} from "../../utils/error.js";

const router = Router();

/**
 * Test: NotFoundError (404)
 */
router.get("/not-found", (req, res, next) => {
  next(new NotFoundError("Test resource not found"));
});

/**
 * Test: ValidationError (422)
 */
router.get("/validation", (req, res, next) => {
  next(new ValidationError("Test validation failed", ["Email is required", "Password too short"]));
});

/**
 * Test: UnauthorizedError (401)
 */
router.get("/unauthorized", (req, res, next) => {
  next(new UnauthorizedError("Test unauthorized access"));
});

/**
 * Test: ConflictError (409)
 */
router.get("/conflict", (req, res, next) => {
  next(new ConflictError("Test duplicate email"));
});

/**
 * Test: BadRequestError (400)
 */
router.get("/bad-request", (req, res, next) => {
  next(new BadRequestError("Test bad request"));
});

/**
 * Test: ForbiddenError (403)
 */
router.get("/forbidden", (req, res, next) => {
  next(new ForbiddenError("Test forbidden access"));
});

/**
 * Test: Unknown error (500)
 */
router.get("/unknown", (req, res, next) => {
  next(new Error("Something went wrong unexpectedly"));
});

export default router;