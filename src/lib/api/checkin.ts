import { supabase } from "./client";

// ── Self check-in by code ───────────────────────────────────
// Officers open a short-lived code for a boss kill; players enter it on the site to be
// added to that kill's attendance. All logic lives in the RPCs of migration
// 20261207000000_checkin_codes.sql.

export interface CheckinSession {
  session_id: string;
  code: string;
  expires_at: string;
}

export interface CheckinAttendee {
  member_id: string;
  name: string;
  by_code: boolean;
  at: string;
}

export interface CheckinStatus {
  session_id: string | null;
  code: string | null;
  expires_at: string | null;
  server_time: string;
  attendees: CheckinAttendee[];
}

export type CheckinResultStatus = "ok" | "already" | "invalid_code" | "not_linked" | "too_many_tries";

export interface CheckinResult {
  status: CheckinResultStatus;
  boss?: string;
  member?: string;
  death_time?: string;
}

export async function openCheckin(deathRecordId: string, minutes = 10): Promise<CheckinSession> {
  const { data, error } = await supabase.rpc("open_checkin", {
    p_death_record_id: deathRecordId,
    p_minutes: minutes,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return row as CheckinSession;
}

export async function closeCheckin(deathRecordId: string): Promise<void> {
  const { error } = await supabase.rpc("close_checkin", { p_death_record_id: deathRecordId });
  if (error) throw error;
}

export async function getCheckinStatus(deathRecordId: string): Promise<CheckinStatus> {
  const { data, error } = await supabase.rpc("get_checkin_status", { p_death_record_id: deathRecordId });
  if (error) throw error;
  return data as CheckinStatus;
}

export async function checkinWithCode(code: string): Promise<CheckinResult> {
  const { data, error } = await supabase.rpc("checkin_with_code", { p_code: code });
  if (error) throw error;
  return data as CheckinResult;
}
