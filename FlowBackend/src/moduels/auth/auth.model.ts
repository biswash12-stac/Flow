import mongoose, { Schema, Document, Model } from "mongoose";
import bcrypt from "bcrypt";

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  role: "user" | "admin";
  plan: "free" | "pro";
  planExpiresAt?: Date | null;
  status: "active" | "suspended";
  heightCm?: number | null;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

const userModelSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: [true, "userName is required"],
      minlength: [3, "userName must be atleast of three character"],
      maxlength: [30, "userName should not be more than 30 character"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [emailRegex, "please enter a valid email"],
    },
    password: {
      type: String,
      required: [true, "password is required"],
      minlength: [8, "password must be atleast of 8 character"],
      select: false, // never returned unless .select('+password')
    },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    plan: { type: String, enum: ["free", "pro"], default: "free" },
    planExpiresAt: { type: Date, default: null },
    status: { type: String, enum: ["active", "suspended"], default: "active" },
    heightCm: { type: Number, min: 50, max: 272, default: null },
  },
  { timestamps: true }
);

// Hash password before saving (only when it changed).
// IMPORTANT: this hook MUST call next() on every path, or save hangs -> 500.
userModelSchema.pre("save", async function () {
  if (!this.isModified("password")) return;

  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
});

// Compare a plaintext candidate against the stored hash.
// Requires the document to have been fetched with .select('+password').
userModelSchema.methods.comparePassword = async function (
  candidatePassword: string
): Promise<boolean> {
  if (!this.password) {
    throw new Error(
      "comparePassword: password field is not selected. Use User.findOne(...).select('+password')."
    );
  }
  return bcrypt.compare(candidatePassword, this.password);
};

export const User: Model<IUser> = mongoose.model<IUser>("User", userModelSchema);