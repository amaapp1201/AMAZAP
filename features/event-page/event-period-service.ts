"use server";

import { createAdminClient, createClient } from "@/features/supabase/server";
import { requireAdmin } from "../helpers/require-admin";

// イベントの参加者まわりの処理。
//
// 参加の方法は 2 つある。
// - チーム単位: イベントの対象チームに所属しているユーザー全員
// - 個別参加: event_participants に登録したユーザー（対象チーム以外の人、チームなしの人も可）
//
// どちらの参加者にも、入力できる期間（開始日・終了日とも含む、日本時間の日付）を個別に設定できる。
// 設定のないユーザーは、イベントの開催期間中ずっと入力できる

export type EventUserPeriod = {
  // yyyy-MM-dd
  startDate: string;
  endDate: string;
};

export type EventPeriodUser = {
  userId: string;
  name: string;
  // 所属チーム。チームなしのユーザーは null
  teamId: number | null;
  teamName: string | null;
  period: EventUserPeriod | null;
};

export type EventPeriodSettings = {
  // イベントの対象チーム
  teams: { id: number; name: string }[];
  // 対象チームのメンバー（チーム単位の参加者）
  users: EventPeriodUser[];
  // 個別参加のユーザー（対象チームのメンバーは含まない）
  individuals: EventPeriodUser[];
  // まだ参加していない、個別に追加できるユーザー
  candidates: { userId: string; name: string; teamName: string | null }[];
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// ログイン中のユーザー自身の期間を返す。設定がなければ null
export async function getMyEventPeriod(
  eventId: number,
  userId: string
): Promise<EventUserPeriod | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("event_user_periods")
    .select("start_date, end_date")
    .match({ event_id: eventId, user_id: userId })
    .maybeSingle();

  if (error) {
    console.error("query error event_user_periods", error);
    throw error;
  }

  return data ? { startDate: data.start_date, endDate: data.end_date } : null;
}

// ログイン中のユーザーが個別参加しているイベントの id を返す
export async function getMyIndividualEventIds(
  userId: string
): Promise<number[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("event_participants")
    .select("event_id")
    .eq("user_id", userId);

  if (error) {
    console.error("query error event_participants", error);
    throw error;
  }

  return data.map((row) => row.event_id);
}

// 参加者の設定画面に出す、イベントの対象チームとメンバー、個別参加のユーザー、現在の期間
export async function getEventPeriodSettings(
  eventId: number
): Promise<EventPeriodSettings> {
  await requireAdmin();

  const supabase = await createAdminClient({ schema: "public" });

  const { data: event, error: eventError } = await supabase
    .from("events")
    .select(
      `
      id,
      event_teams ( team_id, name_snapshot, teams ( name ) ),
      event_users_snapshot ( user_id, name, team_id )
      `
    )
    .eq("id", eventId)
    .maybeSingle();

  if (eventError) {
    console.error("query error event", eventError);
    throw eventError;
  }

  if (!event) {
    return { teams: [], users: [], individuals: [], candidates: [] };
  }

  const teams = event.event_teams
    .map((team) => ({
      id: team.team_id,
      name: team.name_snapshot ?? team.teams?.name ?? "名称不明",
    }))
    .sort((a, b) => a.id - b.id);
  const teamIds = teams.map((team) => team.id);

  const teamNameById = new Map(teams.map((team) => [team.id, team.name]));

  // 利用中のユーザー全員（個別に追加できる候補を出すため、対象チーム以外の人も読む）。
  // 1 回の問い合わせで返る行数には上限があるので、分けて全件を読む
  const allUsers: {
    user_id: string | null;
    user_name: string | null;
    team_id: number | null;
    team_name: string | null;
  }[] = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from("user_teams_view")
      .select("user_id, user_name, team_id, team_name")
      .is("archived_at", null)
      .order("user_id")
      .range(from, from + pageSize - 1);

    if (error) {
      console.error("query error users", error);
      throw error;
    }

    allUsers.push(...data);
    if (data.length < pageSize) {
      break;
    }
  }

  const { data: participants, error: participantsError } = await supabase
    .from("event_participants")
    .select("user_id")
    .eq("event_id", eventId);

  if (participantsError) {
    console.error("query error event_participants", participantsError);
    throw participantsError;
  }

  const { data: periods, error: periodsError } = await supabase
    .from("event_user_periods")
    .select("user_id, start_date, end_date")
    .eq("event_id", eventId);

  if (periodsError) {
    console.error("query error event_user_periods", periodsError);
    throw periodsError;
  }

  const periodByUser = new Map(
    periods.map((period) => [
      period.user_id,
      { startDate: period.start_date, endDate: period.end_date },
    ])
  );
  const byName = (a: { name: string }, b: { name: string }) =>
    a.name.localeCompare(b.name, "ja");

  // チーム単位の参加者: 公開時に固定された参加者に、いま対象チームに所属している利用中のユーザーを足す
  // （公開前のイベントや、公開後にチームへ入った人にも設定できるようにするため）
  const teamUsers = new Map<string, EventPeriodUser>();
  for (const user of event.event_users_snapshot) {
    if (user.team_id !== null && teamNameById.has(user.team_id)) {
      teamUsers.set(user.user_id, {
        userId: user.user_id,
        name: user.name ?? "名前不明",
        teamId: user.team_id,
        teamName: teamNameById.get(user.team_id) ?? null,
        period: periodByUser.get(user.user_id) ?? null,
      });
    }
  }
  for (const user of allUsers) {
    if (
      user.user_id &&
      user.team_id !== null &&
      teamIds.includes(user.team_id) &&
      !teamUsers.has(user.user_id)
    ) {
      teamUsers.set(user.user_id, {
        userId: user.user_id,
        name: user.user_name ?? "名前不明",
        teamId: user.team_id,
        teamName: teamNameById.get(user.team_id) ?? null,
        period: periodByUser.get(user.user_id) ?? null,
      });
    }
  }

  // 個別参加: 対象チームのメンバーとしてすでに参加している人は、チームの側にだけ出す
  const participantIds = new Set(participants.map((row) => row.user_id));
  const individuals: EventPeriodUser[] = [];
  const candidates: EventPeriodSettings["candidates"] = [];
  for (const user of allUsers) {
    if (!user.user_id || teamUsers.has(user.user_id)) {
      continue;
    }
    if (participantIds.has(user.user_id)) {
      individuals.push({
        userId: user.user_id,
        name: user.user_name ?? "名前不明",
        teamId: user.team_id,
        teamName: user.team_name,
        period: periodByUser.get(user.user_id) ?? null,
      });
    } else {
      candidates.push({
        userId: user.user_id,
        name: user.user_name ?? "名前不明",
        teamName: user.team_name,
      });
    }
  }

  return {
    teams,
    users: [...teamUsers.values()].sort(byName),
    individuals: individuals.sort(byName),
    candidates: candidates.sort(byName),
  };
}

// ユーザーを、イベントに個別参加させる（すでに登録済みの人はそのまま）
export async function addEventParticipants({
  eventId,
  userIds,
}: {
  eventId: number;
  userIds: string[];
}): Promise<{ failure: string } | void> {
  await requireAdmin();

  if (userIds.length === 0) {
    return { failure: "ユーザーを選んでください" };
  }

  const supabase = await createAdminClient({ schema: "public" });

  const { error } = await supabase.from("event_participants").upsert(
    userIds.map((userId) => ({ event_id: eventId, user_id: userId })),
    { onConflict: "event_id,user_id", ignoreDuplicates: true }
  );

  if (error) {
    console.error("upsert error event_participants", error);
    throw error;
  }
}

// 個別参加を取り消す。入力期間の設定も一緒に外す。
// すでに入力された記録は消さない（ランキングや分析には残る）
export async function removeEventParticipants({
  eventId,
  userIds,
}: {
  eventId: number;
  userIds: string[];
}): Promise<{ failure: string } | void> {
  await requireAdmin();

  if (userIds.length === 0) {
    return { failure: "ユーザーを選んでください" };
  }

  const supabase = await createAdminClient({ schema: "public" });

  for (const table of ["event_user_periods", "event_participants"] as const) {
    const { error } = await supabase
      .from(table)
      .delete()
      .eq("event_id", eventId)
      .in("user_id", userIds);

    if (error) {
      console.error(`delete error ${table}`, error);
      throw error;
    }
  }
}

// 選んだユーザーに、同じ入力期間を設定する（すでに設定があれば上書き）
export async function setEventUserPeriods({
  eventId,
  userIds,
  startDate,
  endDate,
}: {
  eventId: number;
  userIds: string[];
  startDate: string;
  endDate: string;
}): Promise<{ failure: string } | void> {
  await requireAdmin();

  if (userIds.length === 0) {
    return { failure: "ユーザーを選んでください" };
  }
  if (!DATE_PATTERN.test(startDate) || !DATE_PATTERN.test(endDate)) {
    return { failure: "開始日と終了日を入力してください" };
  }
  if (startDate > endDate) {
    return { failure: "終了日は、開始日と同じか後の日にしてください" };
  }

  const supabase = await createAdminClient({ schema: "public" });

  const { error } = await supabase.from("event_user_periods").upsert(
    userIds.map((userId) => ({
      event_id: eventId,
      user_id: userId,
      start_date: startDate,
      end_date: endDate,
    })),
    { onConflict: "event_id,user_id" }
  );

  if (error) {
    console.error("upsert error event_user_periods", error);
    throw error;
  }
}

// 選んだユーザーの期間の設定を外す（イベントの開催期間中ずっと入力できる状態に戻す）
export async function clearEventUserPeriods({
  eventId,
  userIds,
}: {
  eventId: number;
  userIds: string[];
}): Promise<{ failure: string } | void> {
  await requireAdmin();

  if (userIds.length === 0) {
    return { failure: "ユーザーを選んでください" };
  }

  const supabase = await createAdminClient({ schema: "public" });

  const { error } = await supabase
    .from("event_user_periods")
    .delete()
    .eq("event_id", eventId)
    .in("user_id", userIds);

  if (error) {
    console.error("delete error event_user_periods", error);
    throw error;
  }
}
