/**
 * Dashboard Module
 * 
 * Handles dashboard-related operations including:
 * - Getting user dashboard data
 * - Fetching summary statistics
 * - Getting charts data
 */

import { Router } from "express";
import { authMiddleware } from "../../middleware/authMiddleware.js";

const router = Router();

// Protect all routes with authentication
router.use(authMiddleware);

// Routes will be implemented here
router.get("/summary", (req, res) => {
  res.json({ message: "Get dashboard summary endpoint" });
});

router.get("/stats", (req, res) => {
  res.json({ message: "Get dashboard statistics endpoint" });
});

router.get("/charts", (req, res) => {
  res.json({ message: "Get dashboard charts data endpoint" });
});

export default router;
