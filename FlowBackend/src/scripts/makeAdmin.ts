// Usage: npm run make-admin -- someone@example.com
import "dotenv/config";
import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { User } from "../moduels/auth/auth.model.js";

const email = process.argv[2]?.toLowerCase();
if (!email) throw new Error("Usage: npm run make-admin -- <email>");
await connectDatabase();
const user = await User.findOneAndUpdate({ email }, { role: "admin" }, { returnDocument: "after" });
console.log(user ? `${email} is now an admin` : `No user with email ${email}; register first`);
await disconnectDatabase();
