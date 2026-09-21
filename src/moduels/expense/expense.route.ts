/**
 * Expense Module
 * 
 * Handles all expense-related operations including:
 * - Creating expenses
 * - Listing expenses
 * - Updating expenses
 * - Deleting expenses
 * - Getting expense summaries
 */

import { Router } from "express";
import { authMiddleware } from "../../middleware/authMiddleware.js";

const router = Router();

// Protect all routes with authentication
router.use(authMiddleware);

// Routes will be implemented here
router.post("/", (req, res) => {
  res.json({ message: "Create expense endpoint" });
});

router.get("/", (req, res) => {
  res.json({ message: "Get all expenses endpoint" });
});

router.get("/:id", (req, res) => {
  res.json({ message: "Get single expense endpoint" });
});

router.put("/:id", (req, res) => {
  res.json({ message: "Update expense endpoint" });
});

router.delete("/:id", (req, res) => {
  res.json({ message: "Delete expense endpoint" });
});

export default router;
