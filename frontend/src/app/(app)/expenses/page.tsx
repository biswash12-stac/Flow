"use client";
import { ResourcePage, type ResourceConfig } from "@/components/ResourcePage";
import { Badge, Card } from "@/components/ui";
import { day, money, title } from "@/lib/format";
import { useApi } from "@/lib/useApi";

const EXPENSE_CATEGORIES = ["food", "transport", "rent", "entertainment", "education", "health", "shopping", "other"];
const INCOME_CATEGORIES = ["allowance", "salary", "scholarship", "freelance", "gift", "other"];
const TYPES = [
  { value: "expense", label: "Expense" },
  { value: "income", label: "Income" },
];

type Summary = { income: number; expense: number; balance: number; count: number; byCategory: { category: string; total: number }[] | null };

// Totals for the current filter; the category split is only returned to Premium users.
function SummaryCard({ query, version }: { query: string; version: number }) {
  const { data } = useApi<{ data: Summary }>(`/expenses/summary?${query}&v=${version}`);
  if (!data) return null;
  const s = data.data;
  return (
    <Card className="mb-4 px-5 py-4">
      <dl className="grid grid-cols-3 gap-4 sm:max-w-lg">
        <div><dt className="text-sm text-muted">Income</dt><dd className="num text-xl font-semibold text-good">{money(s.income)}</dd></div>
        <div><dt className="text-sm text-muted">Expenses</dt><dd className="num text-xl font-semibold">{money(s.expense)}</dd></div>
        <div><dt className="text-sm text-muted">Balance</dt><dd className={`num text-xl font-semibold ${s.balance < 0 ? "text-bad" : ""}`}>{money(s.balance)}</dd></div>
      </dl>
      {s.byCategory && s.byCategory.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {s.byCategory.map((c) => <Badge key={c.category}>{title(c.category)} · <span className="num ml-1">{money(c.total)}</span></Badge>)}
        </div>
      )}
    </Card>
  );
}

const config: ResourceConfig = {
  title: "Money",
  path: "/expenses",
  singular: "Transaction",
  fields: [
    { name: "type", label: "Type", type: "select", options: TYPES, required: true, half: true },
    { name: "amount", label: "Amount (Rs)", type: "number", required: true, step: "0.01", half: true },
    { name: "category", label: "Category", type: "select", options: (f) => (f.type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES), required: true, half: true },
    { name: "date", label: "Date", type: "date", required: true, half: true },
    { name: "note", label: "Description", type: "text" },
  ],
  filters: [
    { name: "type", label: "Type", type: "select", options: TYPES },
    { name: "category", label: "Category", type: "select", options: [...new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])] },
    { name: "startDate", label: "From", type: "date" },
    { name: "endDate", label: "To", type: "date" },
  ],
  columns: [
    { label: "Date", render: (r) => <span className="num text-muted">{day(r.date)}</span> },
    { label: "Type", render: (r) => (r.type === "income" ? <Badge tone="good">Income</Badge> : <Badge>Expense</Badge>) },
    { label: "Category", render: (r) => title(r.category) },
    { label: "Description", render: (r) => r.note || <span className="text-faint">None</span>, className: "max-w-xs truncate" },
    {
      label: "Amount",
      render: (r) => <span className={`num font-medium ${r.type === "income" ? "text-good" : ""}`}>{r.type === "income" ? "+" : "−"}{money(r.amount)}</span>,
      className: "text-right",
    },
  ],
  summary: (query, version) => <SummaryCard query={query} version={version} />,
};

export default function ExpensesPage() {
  return <ResourcePage config={config} />;
}
