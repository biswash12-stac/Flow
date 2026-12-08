// Usage: npm run reset-password -- someone@example.com NewPassword123
import "dotenv/config";
import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { User } from "../moduels/auth/auth.model.js";
import { registerSchema } from "../moduels/auth/auth.validation.js";

const [email, password] = process.argv.slice(2);
if (!email || !password) throw new Error("Usage: npm run reset-password -- <email> <new password>");
// Same strength rules as registration.
const check = registerSchema.shape.password.safeParse(password);
if (!check.success) throw new Error(check.error.issues.map((i) => i.message).join("; "));

await connectDatabase();
const user = await User.findOne({ email: email.toLowerCase() });
if (user) {
  user.password = password; // hashed by the model's pre-save hook
  await user.save();
}
console.log(user ? `Password updated for ${email}` : `No user with email ${email}`);
await disconnectDatabase();
