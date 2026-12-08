import type { Request, Response } from "express";
import { registerUser , loginUser, getMe, updateMe } from "./auth.service.js";
import { loginSchema, profileSchema, registerSchema } from "./auth.validation.js";
import { parse } from "../../utils/validate.js";
import type { AuthRequest } from "../../middleware/authMiddleware.js";
// an umwritten rule biswwash u must remember when u open controller 
// controller must never deal with database thats service works
// Express 5 forwards rejected promises to the global error handler, so no try/catch here.

export const registerController = async (req: Request, res: Response) => {
    const result = await registerUser(parse(registerSchema, req.body))
    res.status(201).json({ data: result })
}

export const loginController = async (req: Request, res: Response) => {
    const result = await loginUser(parse(loginSchema, req.body))
    res.status(200).json({ data: result })
}

export const meController = async (req: AuthRequest, res: Response) => {
    res.json({ data: await getMe(req.userId!) })
}

export const updateMeController = async (req: AuthRequest, res: Response) => {
    res.json({ data: await updateMe(req.userId!, parse(profileSchema, req.body)) })
}
