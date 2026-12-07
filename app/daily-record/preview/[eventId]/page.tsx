import { DailyRecordHome } from "@/features/daily-record-page/daily-record-home";
import {
  getEvent,
  getPublishedEvent,
} from "@/features/event-page/event-service";
import { notFound } from "next/navigation";
import { isYesterdayInLocal } from "@/features/helpers/utils";
import { auth } from "@/features/helpers/auth";
import { getActionExclusions } from "@/features/action-page/action-exclusion-service";
import { toStepPointRule } from "@/features/helpers/step-points";

export default async function Page({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const eventId = Number((await params).eventId);
  const session = await auth();

  if (!session) {
    throw new Error("session is null");
  }
  // プレビューは管理者のための確認画面なので、管理者以外には見せない
  if (!session.user.isAdmin) {
    notFound();
  }

  // 公開済みのイベントは、参加者が実際に見ている内容（公開時に固定したカテゴリとアクション）を表示する。
  // 計画中のイベントは、いまのカテゴリとアクションを表示する
  const publishedEvent = await getPublishedEvent(eventId);
  const planningEvent = publishedEvent ? null : await getEvent(eventId);
  const currentEvent = publishedEvent ?? planningEvent;

  if (!currentEvent) {
    return <div>該当するイベントが存在しませんでした</div>;
  }

  const categories = publishedEvent
    ? publishedEvent.event_categories.map((category) => ({
        id: category.category_id,
        name: category.name_snapshot ?? "名称不明",
        orderId: category.order_id_snapshot ?? 0,
        isSingleSelection: category.is_single_selection_snapshot,
        actions: category.event_actions_snapshot.map((action) => ({
          id: action.action_id,
          name: action.name,
          point: action.point,
          orderId: action.order_id,
        })),
      }))
    : (planningEvent?.event_categories ?? []).map((category) => ({
        id: category.category_id,
        name: category.action_categories?.name ?? "名称不明",
        orderId: category.action_categories?.order_id ?? 0,
        isSingleSelection:
          category.action_categories?.is_single_selection ?? false,
        actions:
          category.action_categories?.actions.map((action) => ({
            id: action.id,
            name: action.name,
            point: action.point,
            orderId: action.order_id,
          })) ?? [],
      }));

  const isoActualCurrentDate = new Date().toISOString();
  const isoCurrentDate = new Date().toISOString();

  // ダミーデイリーレコード取得
  const todayDailyRecord = {
    id: 0,
    date: isoActualCurrentDate,
    today_step_summary: 3000,
    today_action_point_summary: 100,
    last_step_cumulative: 10000,
    last_action_point_cumulative: 300,
    record_actions: [],
  };

  return (
    <DailyRecordHome
      exclusions={await getActionExclusions()}
      stepPointRule={toStepPointRule(currentEvent)}
      userId={session.user.id}
      currentEvent={{
        id: currentEvent.id,
        name: currentEvent.name,
        startAt: currentEvent.startAt,
        endAt: currentEvent.endAt,
        isTeamRankVisible: currentEvent.is_team_rank_visible,
        isUserRankVisible: currentEvent.is_user_rank_visible,
        categories,
        // プレビューでは使わない
        teams: [],
      }}
      todayDailyRecord={todayDailyRecord}
      isoCurrentDate={isoCurrentDate}
      isoActualCurrentDate={isoActualCurrentDate}
      preview={true}
      updateDailyRecord={updateDailyRecord}
    ></DailyRecordHome>
  );
}
async function updateDailyRecord() {
  "use server";

  return;
}

export const dynamic = "force-dynamic";
