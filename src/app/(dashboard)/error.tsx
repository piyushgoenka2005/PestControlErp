"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[DASHBOARD_ERROR]", error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="w-full max-w-lg rounded-xl border border-amber-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-amber-50 p-2.5 text-amber-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="flex-1 space-y-2">
            <h2 className="text-base font-semibold text-slate-900">
              Unable to load dashboard data
            </h2>
            <p className="text-sm text-slate-600">
              The server could not connect to MongoDB Atlas. If this is a deployed
              Vercel preview or production site, verify that{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                DATABASE_URL
              </code>{" "}
              is set in Vercel Environment Variables and that{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                0.0.0.0/0
              </code>{" "}
              is allowed in MongoDB Atlas Network Access.
            </p>
            {error.digest ? (
              <p className="text-xs text-slate-400">Digest: {error.digest}</p>
            ) : null}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={reset}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-emerald-700"
              >
                <RefreshCw className="h-4 w-4" />
                Retry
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
