import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { KeyRound, CheckCircle2, AlertTriangle, Info } from "lucide-react";
import { checkinWithCode } from "@/lib/supabase";
import type { CheckinResult } from "@/lib/supabase";

import { tr } from "@/i18n";
/** Player page: enter the code the raid leader announced to be added to the kill's attendance. */
export function CheckinView() {
  const [params] = useSearchParams();
  const [code, setCode] = useState((params.get("code") || "").toUpperCase());
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CheckinResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setBusy(true); setError(null); setResult(null);
    try {
      const r = await checkinWithCode(code);
      setResult(r);
      if (r.status === "ok" || r.status === "already") setCode("");
    } catch (err: any) {
      setError(err?.message || tr("Check-in failed"));
    } finally {
      setBusy(false);
    }
  };

  const when = result?.death_time ? new Date(result.death_time).toLocaleString() : "";

  return (
    <div className="max-w-md mx-auto py-10 px-4">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-emerald-950/40 border border-emerald-800/50 flex items-center justify-center">
          <KeyRound className="w-5 h-5 text-emerald-400" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-[#fafafa]">{tr("Check in")}</h1>
          <p className="text-sm text-[#a1a1aa]">{tr("Enter the code the raid leader announced")}</p>
        </div>
      </div>

      <form onSubmit={submit} className="space-y-3">
        <input
          aria-label={tr("Check-in code")}
          value={code}
          onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8))}
          placeholder={tr("K7M2QX")}
          autoFocus
          autoComplete="off"
          inputMode="text"
          className="w-full bg-[#18181b] border border-[#27272a] rounded-xl px-4 py-4 text-center font-mono text-3xl tracking-[0.3em] text-[#fafafa] placeholder:text-[#3f3f46] outline-none focus:border-[#52525b] focus:ring-1 focus:ring-[#27272a]"
        />
        <button
          type="submit"
          disabled={busy || code.length < 4}
          className="w-full py-3 rounded-xl font-semibold bg-[#F8FAFC] text-[#040816] hover:bg-white disabled:opacity-40 transition text-sm"
        >
          {busy ? tr("Checking…") : tr("Check in")}
        </button>
      </form>

      <div className="mt-5" aria-live="polite">
        {result?.status === "ok" && (
          <Notice tone="ok" icon={<CheckCircle2 className="w-5 h-5" />}>
            <b>{result.member}</b>{" "}{tr("is on the attendance for")}{" "}<b>{result.boss}</b>{when && <> ({when})</>}.
          </Notice>
        )}
        {result?.status === "already" && (
          <Notice tone="info" icon={<Info className="w-5 h-5" />}>
            <b>{result.member}</b>{" "}{tr("is already on the attendance for")}{" "}<b>{result.boss}</b>{when && <> ({when})</>}.
          </Notice>
        )}
        {result?.status === "invalid_code" && (
          <Notice tone="warn" icon={<AlertTriangle className="w-5 h-5" />}>{tr("This code is wrong or check-in has already closed.")}</Notice>
        )}
        {result?.status === "not_linked" && (
          <Notice tone="warn" icon={<AlertTriangle className="w-5 h-5" />}>{tr("Your account is not linked to a character on this server yet.")}{" "}<Link to="/join" className="underline text-[#fafafa]">{tr("Claim your character")}</Link>{tr(", wait for an officer to approve it, then check in again.")}</Notice>
        )}
        {result?.status === "too_many_tries" && (
          <Notice tone="warn" icon={<AlertTriangle className="w-5 h-5" />}>{tr("Too many wrong codes. Wait a few minutes and try again.")}</Notice>
        )}
        {error && <Notice tone="warn" icon={<AlertTriangle className="w-5 h-5" />}>{error}</Notice>}
      </div>
    </div>
  );
}

function Notice({ tone, icon, children }: { tone: "ok" | "info" | "warn"; icon: React.ReactNode; children: React.ReactNode }) {
  const cls = {
    ok: "border-emerald-800/50 bg-emerald-950/30 text-emerald-300",
    info: "border-[#27272a] bg-[#18181b] text-[#d4d4d8]",
    warn: "border-amber-800/50 bg-amber-950/30 text-amber-200",
  }[tone];
  return <div role="status" className={`flex gap-3 items-start rounded-xl border px-4 py-3 text-sm ${cls}`}>{icon}<div>{children}</div></div>;
}
