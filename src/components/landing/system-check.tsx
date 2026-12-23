"use client";

import { useState } from "react";

type CheckStatus =
  | "idle"
  | "checking"
  | "connected"
  | "failed"
  | "not_configured";

interface HealthResponse {
  status: CheckStatus;
  message: string;
  database: string;
  version: string;
}

export function SystemCheck() {
  const [status, setStatus] =
    useState<CheckStatus>("idle");

  const [message, setMessage] = useState(
    "Belum ada pemeriksaan koneksi."
  );

  const [database, setDatabase] =
    useState("Not checked");

  async function runCheck() {
    setStatus("checking");

    setMessage("Menghubungi backend...");

    setDatabase("Checking");

    try {
      const response = await fetch("/api/health", {
        method: "GET",
        cache: "no-store"
      });

      const result =
        (await response.json()) as HealthResponse;

      if (!response.ok) {
        const nextStatus: CheckStatus =
          result.status === "not_configured"
            ? "not_configured"
            : "failed";

        setStatus(nextStatus);

        setMessage(
          result.message || "Pemeriksaan gagal."
        );

        setDatabase(
          result.database || "Unavailable"
        );

        return;
      }

      setStatus("connected");

      setMessage(result.message);

      setDatabase(result.database);
    } catch {
      setStatus("failed");

      setMessage(
        "Tidak dapat menghubungi endpoint backend."
      );

      setDatabase("Unavailable");
    }
  }

  const statusLabels: Record<CheckStatus, string> = {
    idle: "NOT CHECKED",
    checking: "CHECKING",
    connected: "CONNECTED",
    failed: "FAILED",
    not_configured: "NOT CONFIGURED"
  };

  return (
    <div className="system-check">
      <div className="system-row">
        <span>Application</span>

        <span className="system-value">
          LIFE SIMULATOR MMO
        </span>
      </div>

      <div className="system-row">
        <span>Database</span>

        <span className="system-value">
          {database}
        </span>
      </div>

      <div className="system-row">
        <span>Connection</span>

        <span className={`connection-status status-${status}`}>
          <i className="connection-dot" />

          {statusLabels[status]}
        </span>
      </div>

      <div
        className="system-message"
        role="status"
        aria-live="polite"
      >
        {message}
      </div>

      <button
        type="button"
        className="button system-button"
        onClick={runCheck}
        disabled={status === "checking"}
        aria-busy={status === "checking"}
      >
        {status === "checking"
          ? "Checking connection..."
          : "Test Supabase Connection"}

        {status !== "checking" && (
          <span aria-hidden="true">↗</span>
        )}
      </button>
    </div>
  );
}
