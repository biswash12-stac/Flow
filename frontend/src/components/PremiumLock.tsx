import Link from "next/link";
import { Lock } from "lucide-react";

/** Shown in place of a Premium-only report. The server refuses these endpoints for Free users too. */
export const PremiumLock = ({ what }: { what: string }) => (
  <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
    <Lock className="size-5 text-faint" aria-hidden />
    <p className="font-medium text-ink">{what} is a Premium feature</p>
    <Link href="/upgrade" className="text-sm font-medium text-accent underline-offset-4 hover:underline">See Premium</Link>
  </div>
);
