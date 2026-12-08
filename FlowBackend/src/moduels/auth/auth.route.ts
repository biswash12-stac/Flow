import {Router} from "express"
import { rateLimit } from "express-rate-limit"
import { loginController, meController, registerController, updateMeController } from "./auth.controller.js"
import { authMiddleware } from "../../middleware/authMiddleware.js"

  const router = Router()

// NFR-1: slow down brute-force attempts on credential endpoints.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  handler: (_req, res) => {
    res.status(429).json({ error: { message: "Too many attempts, try again in 15 minutes", code: 429 } })
  },
})

 router.post("/login" , authLimiter, loginController)
 router.post('/register' , authLimiter, registerController)
 router.get("/me", authMiddleware, meController)
 router.patch("/me", authMiddleware, updateMeController)

export default router
