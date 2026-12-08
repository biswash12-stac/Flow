import mongoose, { Schema } from "mongoose";

const subjectSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 40 },
    // Free text such as "Semester 6"; empty means not filed under a semester.
    semester: { type: String, trim: true, maxlength: 30, default: "" },
    description: { type: String, trim: true, maxlength: 300, default: "" },
  },
  { timestamps: true },
);
// Case-insensitive unique name per user ("DBMS" and "dbms" are the same subject).
subjectSchema.index({ owner: 1, name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });

export const Subject = mongoose.model("Subject", subjectSchema);
