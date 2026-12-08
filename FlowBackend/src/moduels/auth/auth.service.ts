import type { registerPayload , JwtPayload, loginPayload } from "./auth.types.js";
import { User, type IUser } from "./auth.model.js";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js"
import { effectivePlan } from "../../utils/entitlements.js";
import { ConflictError, ForbiddenError, NotFoundError, UnauthorizedError } from "../../utils/error.js";

const signToken = (userId: string) => {
  const jwtPayload: JwtPayload = { userId };
  return jwt.sign(jwtPayload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN, algorithm: "HS256" });
};

// Never send the password hash; this is the only user shape the API returns.
export const publicUser = (u: IUser) => {
  const plan = effectivePlan(u);
  return { id: String(u._id), name: u.name, email: u.email, role: u.role, status: u.status ?? "active", plan, planExpiresAt: plan === "pro" ? u.planExpiresAt : null, heightCm: u.heightCm ?? null };
};

export const registerUser = async(payload:registerPayload )=>{
    if (await User.exists({ email: payload.email })) {
        throw new ConflictError("An account with this email already exists")
    }

    const createUser = await User.create({
        name : payload.name,
        email:payload.email,
        password:payload.password
    })

    return { user: publicUser(createUser), token: signToken(createUser.id) }
}

export const loginUser = async(payload:loginPayload )=>{
    const alreadyRegisteredUser = await User.findOne({email : payload.email}).select("+password")

    // Same message for unknown email and wrong password so emails can't be enumerated.
    if(!alreadyRegisteredUser || !(await alreadyRegisteredUser.comparePassword(payload.password))) {
        throw new UnauthorizedError("Invalid email or password")
    }
    if (alreadyRegisteredUser.status === "suspended") throw new ForbiddenError("This account is suspended. Contact the administrator.")

    return { user: publicUser(alreadyRegisteredUser), token: signToken(alreadyRegisteredUser.id) }
}

/** The student's own profile settings; only height for now. */
export const updateMe = async (userId: string, changes: { heightCm: number | null }) => {
    const user = await User.findByIdAndUpdate(userId, { heightCm: changes.heightCm }, { returnDocument: "after", runValidators: true })
    if (!user) throw new NotFoundError("User not found")
    return publicUser(user)
}

export const getMe = async (userId: string) => {
    const user = await User.findById(userId)
    if (!user) throw new NotFoundError("User not found")
    return publicUser(user)
}
