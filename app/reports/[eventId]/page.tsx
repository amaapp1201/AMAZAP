import { getSimpleEvent } from "@/features/event-page/event-service";
import { ReportHome } from "@/features/report-page/report-home";
import {
  getTeamReportByEventId,
  getUserReportByEventId,
} from "@/features/report-page/report-service";
import { auth } from "@/features/helpers/auth";
import {
  calcStepPoints,
  toStepPointRule,
} from "@/features/helpers/step-points";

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

  const event = await getSimpleEvent(eventId);

  if (!event) {
    return <div>イベントが見つかりません</div>;
  }

  // 歩数のポイントは、このイベントの設定（何歩ごとに何ポイントか）で計算する
  const stepPointRule = toStepPointRule(event);

  const teamsReport = await getTeamReportByEventId({ eventId: eventId });

  const teams = (teamsReport ?? []).map((team) => ({
    id: team.team_id,
    name: team.team_name,
    points:
      team.total_action_point + calcStepPoints(team.total_step, stepPointRule),
    steps: team.total_step,
  }));

  const usersReport = await getUserReportByEventId({ eventId: eventId });

  const users = (usersReport ?? []).map((user) => ({
    id: user.user_id,
    // 個別参加でチームに所属していないユーザーは、チーム名がない
    name: `${user.user_name}(${user.team_name ?? "個別参加"})`,
    points:
      user.total_action_point + calcStepPoints(user.total_step, stepPointRule),
    steps: user.total_step,
  }));

  if (
    !session.user.isAdmin &&
    !event.is_team_rank_visible &&
    !event.is_user_rank_visible
  ) {
    return <div>ランキングは非公開です</div>;
  }

  return (
    <ReportHome
      event={event}
      teams={teams}
      users={users}
      isTeamRankVisible={event.is_team_rank_visible || session.user.isAdmin}
      isUserRankVisible={event.is_user_rank_visible || session.user.isAdmin}
    ></ReportHome>
  );
}
