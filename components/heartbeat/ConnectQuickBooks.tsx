"use client";

import { useState } from "react";
import Spinner from "@/components/Spinner";

export default function ConnectQuickBooks({ label, message, isError }: { label: string; message?: string; isError?: boolean }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="mb-5 rounded-xl border border-sand2 bg-white p-4 text-sm">
      {message && <p className={`mb-3 ${isError ? "text-red-600" : "text-ink"}`}>{message}</p>}
      {label && (
        <a
          href="/api/heartbeat/qbo/connect"
          onClick={() => setBusy(true)}
          className="inline-flex items-center rounded-lg bg-accent px-4 py-2 font-bold text-white"
        >
          {busy ? <Spinner label="Opening QuickBooks" /> : label}
        </a>
      )}
    </div>
  );
}
