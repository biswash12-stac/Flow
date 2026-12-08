import { redirect } from "next/navigation";

// Labs now live with regular assignments in each subject's Assignments section. Old links still work.
export default function LabReportsMoved() {
  redirect("/assignments");
}
