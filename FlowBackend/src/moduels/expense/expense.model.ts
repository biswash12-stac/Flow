import mongoose, { Schema } from "mongoose";

export const EXPENSE_CATEGORIES = ["food", "transport", "rent", "entertainment", "education", "health", "shopping", "other"] as const;
export const INCOME_CATEGORIES = ["allowance", "salary", "scholarship", "freelance", "gift", "other"] as const;
export const TRANSACTION_TYPES = ["income", "expense"] as const;

// Records saved before income existed have no `type`; they are expenses. Query expenses with EXPENSE_ONLY, never { type: "expense" }.
export const EXPENSE_ONLY = { type: { $ne: "income" as const } };

const expenseSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: TRANSACTION_TYPES, default: "expense" },
    amount: { type: Number, required: true, min: 0.01 },
    category: { type: String, enum: [...new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])], required: true },
    note: { type: String, trim: true, maxlength: 200, default: "" },
    date: { type: Date, required: true },
  },
  { timestamps: true },
);
expenseSchema.index({ owner: 1, date: -1 });
expenseSchema.index({ owner: 1, category: 1 });

// Collection name stays "expenses" so existing records keep working.
export const Expense = mongoose.model("Expense", expenseSchema);
