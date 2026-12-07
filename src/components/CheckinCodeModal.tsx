import { useCallback, useEffect, useRef, useState } from "react";
import { X, KeyRound, Copy, Check, RefreshCw, Lock, UserCheck } from "lucide-react";
import { openCheckin, closeCheckin, getCheckinStatus } from "@/lib/supabase";
import type { CheckinStatus } from "@/lib/supabase";

import { tr, trj } from "@/i18n";
const DURATIONS = [5, 10, 15, 30];
const POLL_MS = 4000;

interface Props {
  deathRecordId: string;
  bossName: string;
  deathTime?: string;
  onClose: () => void;
}

/** Officer panel: opens a short code for one kill and shows who has checked in. */
export function CheckinCodeModal({ deathRecordId, bossName, deathTime, onClose }: Props) {
  const [status, setStatus] = useState<CheckinStatus | null>(null);
  const [minutes, setMinutes] = useState(10);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(Date.now());
  // difference between the DB clock and this browser's clock, so the countdown matches the server
  const skewRef = useRef(0);

  const refresh = useCallback(async () => {
    try {
      const s = await getCheckinStatus(deathRecordId);
      skewRef.current = new Date(s.server_time).getTime() - Date.now();
      setStatus(s);
      setError(null);
    } catch (e: any) {
      setError(e?.message || tr("Failed to load check-in status"));
    }
  }, [deathRecordId]);

  useEffect(() => {
    refresh();
    const poll = setInterval(refresh, POLL_MS);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearInterval(poll); clearInterval(tick); };
  }, [refresh]);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try { await fn(); await refresh(); }
    catch (e: any) { setError(e?.message || tr("Something went wrong")); }
    finally { setBusy(false); }
  };

  const remainingMs = status?.expires_at ? new Date(status.expires_at).getTime() - (now + skewRef.current) : 0;
  const isOpen = !!status?.code && remainingMs > 0;
  const mm = Math.floor(Math.max(remainingMs, 0) / 60000);
  const ss = Math.floor((Math.max(remainingMs, 0) % 60000) / 1000).toString().padStart(2, "0");
  const attendees = status?.attendees ?? [];
  const byCode = attendees.filter(a => a.by_code).length;

  const copyCode = async () => {
    if (!status?.code) return;
    try { await navigator.clipboard.writeText(status.code); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-label={tr("Check-in code")}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[#11161e] border border-[#27272a] rounded-xl p-6 w-full max-w-md shadow-2xl shadow-black/40 backdrop-blur-xl">
        <div className="flex items-center justify-between mb-1">
          <h3 className="text-lg font-bold text-[#fafafa] flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-emerald-400" />{" "}{tr("Check-in code")}</h3>
          <button onClick={onClose} className="p-1 rounded-md text-[#71717a] hover:text-[#fafafa] hover:bg-[#27272a] transition" aria-label={tr("Close")}>
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-sm text-[#a1a1aa] mb-4">
          <span className="text-[#fafafa] font-medium">{bossName}</span>
          {deathTime && <>{" "}{trj("· killed {v1}", { v1: new Date(deathTime).toLocaleString() })}</>}
        </p>

        {isOpen ? (
          <div className="rounded-xl border border-emerald-800/50 bg-emerald-950/20 p-4 mb-4 text-center">
            <div className="text-[11px] uppercase tracking-wider text-emerald-400/80 mb-1">{tr("Announce this code to the raid")}</div>
            <button onClick={copyCode} className="group inline-flex items-center gap-3" title={tr("Copy code")}>
              <span data-testid="checkin-code" className="font-mono text-4xl font-bold tracking-[0.3em] text-[#fafafa]">{status!.code}</span>
              {copied ? <Check className="w-5 h-5 text-emerald-400" /> : <Copy className="w-5 h-5 text-[#71717a] group-hover:text-[#fafafa]" />}
            </button>
            <div className="mt-2 text-sm text-[#a1a1aa]">{tr("Closes in")}{" "}<span className="font-mono text-[#fafafa]">{mm}:{ss}</span>
            </div>
            <div className="mt-3 flex justify-center gap-2">
              <button disabled={busy} onClick={() => run(() => openCheckin(deathRecordId, minutes))}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#18181b] border border-[#27272a] text-[#a1a1aa] text-xs hover:text-[#fafafa] hover:bg-[#27272a] disabled:opacity-40 transition">
                <RefreshCw className="w-3.5 h-3.5" />{" "}{tr("New code")}</button>
              <button disabled={busy} onClick={() => run(() => closeCheckin(deathRecordId))}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#18181b] border border-[#27272a] text-[#f87171] text-xs hover:bg-[#27272a] disabled:opacity-40 transition">
                <Lock className="w-3.5 h-3.5" />{" "}{tr("Close check-in")}</button>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-[#27272a] bg-[#18181b] p-4 mb-4">
            <p className="text-sm text-[#a1a1aa] mb-3">{tr("Players who have claimed their character enter the code on the site and are added to this kill's attendance.")}</p>
            <div className="flex items-center gap-2">
              <label className="text-sm text-[#a1a1aa]" htmlFor="checkin-minutes">{tr("Open for")}</label>
              <select id="checkin-minutes" value={minutes} onChange={e => setMinutes(Number(e.target.value))}
                className="bg-[#11161e] border border-[#27272a] rounded-lg px-2 py-1.5 text-sm text-[#fafafa] outline-none">
                {DURATIONS.map(d => <option key={d} value={d}>{trj("{d} min", { d })}</option>)}
              </select>
              <button disabled={busy} onClick={() => run(() => openCheckin(deathRecordId, minutes))}
                className="ml-auto px-4 py-2 rounded-lg bg-[#F8FAFC] text-[#040816] text-sm font-semibold hover:bg-white disabled:opacity-40 transition">{tr("Open check-in")}</button>
            </div>
          </div>
        )}

        {error && <div className="text-sm text-[#f87171] mb-3">{error}</div>}

        <div className="flex items-center justify-between mb-2">
          <span className="text-xs uppercase tracking-wider text-[#71717a]">{trj("Attendance · {length}", { length: attendees.length })}</span>
          <span className="text-xs text-[#71717a]">{trj("{byCode} by code", { byCode })}</span>
        </div>
        <div className="max-h-56 overflow-y-auto rounded-lg border border-[#27272a] divide-y divide-[#27272a]">
          {attendees.length === 0 ? (
            <div className="px-3 py-4 text-sm text-[#52525b] text-center">{tr("Nobody yet")}</div>
          ) : attendees.map(a => (
            <div key={a.member_id} className="flex items-center justify-between px-3 py-2 text-sm">
              <span className="text-[#fafafa]">{a.name}</span>
              {a.by_code
                ? <span className="flex items-center gap-1 text-xs text-emerald-400"><UserCheck className="w-3.5 h-3.5" />{" "}{tr("by code")}</span>
                : <span className="text-xs text-[#52525b]">{tr("added by officer")}</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
