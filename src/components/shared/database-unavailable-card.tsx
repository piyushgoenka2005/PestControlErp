"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, RefreshCw } from "lucide-react";

interface DatabaseUnavailableCardProps {
  hasDatabaseUrl: boolean;
  errorName?: string;
}

/**
 * Displays actionable setup/connectivity guidance when MongoDB cannot be reached
 * during Server Component rendering.
 */
export function DatabaseUnavailableCard({
  hasDatabaseUrl,
  errorName,
}: DatabaseUnavailableCardProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-xl rounded-xl border border-amber-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-amber-50 p-2.5 text-amber-600">
            <AlertTriangle className="size-5" />
          </div>
          <div className="flex-1 space-y-2.5">
            <h2 className="text-base font-semibold text-slate-900">
              {hasDatabaseUrl
                ? "Unable to connect to MongoDB Atlas"
                : "Database connection is not configured"}
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              {hasDatabaseUrl ? (
                <>
                  The server could not reach MongoDB Atlas
                  {errorName ? ` (${errorName})` : ""}. Verify your credentials
                  in{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                    DATABASE_URL
                  </code>{" "}
                  and ensure{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                    0.0.0.0/0
                  </code>{" "}
                  is allowed under{" "}
                  <strong>MongoDB Atlas &rarr; Security &rarr; Network Access</strong>.
                </>
              ) : (
                <>
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                    DATABASE_URL
                  </code>{" "}
                  is missing in this deployment&apos;s environment variables. Add{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                    DATABASE_URL
                  </code>{" "}
                  in{" "}
                  <strong>
                    Vercel &rarr; Project Settings &rarr; Environment Variables
                  </strong>{" "}
                  (for Production), redeploy, and allow{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                    0.0.0.0/0
                  </code>{" "}
                  in MongoDB Atlas Network Access.
                </>
              )}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                disabled={isPending}
                onClick={() => startTransition(() => router.refresh())}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-emerald-800 disabled:opacity-60"
              >
                <RefreshCw
                  className={isPending ? "size-4 animate-spin" : "size-4"}
                />
                {isPending ? "Checking..." : "Retry"}
              </button>
              <a
                href="/api/health"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Check /api/health
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
