"use client";
import { useState } from "react";
import { toast } from "sonner";
import { STATUS_OPTIONS, subjectOptions } from "@/lib/academic";
import { api } from "@/lib/api";
import { todayISO } from "@/lib/format";
import type { Assignment, LabReport, Subject } from "@/lib/types";
import { Button, Dialog, Field, Input, Select, Textarea } from "../ui";

type Common = { title: string; subject: string; dueDate: string; description: string; link: string };
const start = (w: Assignment | LabReport | null, subject: string): Common => ({
  title: w?.title ?? "",
  subject: w?.subject?._id ?? subject,
  dueDate: w?.dueDate.slice(0, 10) ?? todayISO(),
  description: w?.description ?? "",
  link: w?.link ?? "",
});

function CommonFields({ v, set, subjects, lab }: { v: Common; set: (v: Common) => void; subjects: Subject[]; lab: boolean }) {
  return (
    <>
      <Field label={lab ? "Topic" : "Title"}>
        {(id) => <Input id={id} value={v.title} onChange={(e) => set({ ...v, title: e.target.value })} required maxLength={120} placeholder={lab ? "e.g. Object-Oriented Programming in Java" : "e.g. Essay on routing protocols"} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Subject">
          {(id) => (
            <Select id={id} value={v.subject} onChange={(e) => set({ ...v, subject: e.target.value })} required>
              <option value="" disabled>Choose…</option>
              {subjectOptions(subjects).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
          )}
        </Field>
        <Field label="Deadline">{(id) => <Input id={id} type="date" value={v.dueDate} onChange={(e) => set({ ...v, dueDate: e.target.value })} required />}</Field>
      </div>
      <Field label="Description (optional)">
        {(id) => <Textarea id={id} value={v.description} onChange={(e) => set({ ...v, description: e.target.value })} maxLength={2000} placeholder={lab ? "What this lab report covers" : "What the assignment asks for"} />}
      </Field>
      <Field label="Reference link (optional)">
        {(id) => <Input id={id} type="url" value={v.link} onChange={(e) => set({ ...v, link: e.target.value })} maxLength={2000} placeholder="https://..." />}
      </Field>
    </>
  );
}

const Actions = ({ busy, onClose, label }: { busy: boolean; onClose: () => void; label: string }) => (
  <div className="flex justify-end gap-2 pt-1">
    <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
    <Button type="submit" loading={busy}>{label}</Button>
  </div>
);

export function AssignmentDialog({ initial, subjects, subject, onClose, onSaved }: { initial: Assignment | null; subjects: Subject[]; subject: string; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState(start(initial, subject));
  const [status, setStatus] = useState(initial?.status ?? "pending");
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api(initial ? `/assignments/${initial._id}` : "/assignments", { method: initial ? "PUT" : "POST", body: JSON.stringify({ ...v, status }) });
      toast.success(initial ? "Assignment updated" : "Assignment added");
      onSaved();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} title={initial ? "Edit assignment" : "New assignment"}>
      <form onSubmit={save} className="space-y-4">
        <CommonFields v={v} set={setV} subjects={subjects} lab={false} />
        <Field label="Status">
          {(id) => <Select id={id} value={status} onChange={(e) => setStatus(e.target.value)}>{STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>}
        </Field>
        <Actions busy={busy} onClose={onClose} label={initial ? "Save" : "Add assignment"} />
      </form>
    </Dialog>
  );
}

export function LabDialog({ initial, subjects, subject, onClose, onSaved }: { initial: LabReport | null; subjects: Subject[]; subject: string; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState(start(initial, subject));
  const [questions, setQuestions] = useState("");
  const [busy, setBusy] = useState(false);
  const lines = questions.split("\n").map((l) => l.trim()).filter(Boolean);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (initial) {
        await api(`/lab-reports/${initial._id}`, { method: "PUT", body: JSON.stringify(v) });
        toast.success("Lab report updated");
      } else {
        const { data } = await api<{ data: LabReport }>("/lab-reports", { method: "POST", body: JSON.stringify(v) });
        // In order, so the numbering matches the lab sheet.
        for (const text of lines) await api(`/lab-reports/${data._id}/questions`, { method: "POST", body: JSON.stringify({ text }) });
        toast.success(lines.length ? `Lab report added with ${lines.length} question${lines.length === 1 ? "" : "s"}` : "Lab report added");
      }
      onSaved();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} title={initial ? "Edit lab report" : "New lab report"}>
      <form onSubmit={save} className="space-y-4">
        <CommonFields v={v} set={setV} subjects={subjects} lab />
        {!initial && (
          <Field label="Questions (optional)" hint="One per line.">
            {(id) => <Textarea id={id} value={questions} onChange={(e) => setQuestions(e.target.value)} placeholder={"Create a class and object\nDemonstrate inheritance\nDemonstrate polymorphism"} className="min-h-28" />}
          </Field>
        )}
        <Actions busy={busy} onClose={onClose} label={initial ? "Save" : "Add lab report"} />
      </form>
    </Dialog>
  );
}
