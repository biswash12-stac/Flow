// Shapes returned by the Express API (see FlowBackend models).
export type GoalCategory = "savings" | "study" | "skill" | "fitness" | "reading" | "other";
export type Expense = { _id: string; amount: number; category: string; note: string; date: string };
export type Workout = { _id: string; type: string; duration: number; date: string; notes?: string; metrics?: Record<string, number> };
export type Assignment = { _id: string; title: string; subject: Subject | null; description?: string; link?: string; dueDate: string; status: string; overdue: boolean };
export type LabQuestion = { _id: string; text: string; notes: string; link: string; done: boolean };
export type LabReport = {
  _id: string; title: string; subject: Subject | null; description?: string; link?: string; dueDate: string; status: string; overdue: boolean;
  questions: LabQuestion[]; progress: { done: number; total: number; percent: number };
};
/** Dashboard list: regular assignments and lab reports together. */
export type Work = (Assignment & { kind: "assignment" }) | (LabReport & { kind: "lab" });
export type Goal = {
  category?: GoalCategory;
  _id: string; title: string; targetValue: number | null; currentValue: number; unit: string;
  deadline: string; status: string; percent: number; nearingDeadline: boolean;
};
export type Subject = { _id: string; name: string; semester: string; description: string };
export type SubjectUsage = { plan: "free" | "pro"; used: number; limit: number | null };
