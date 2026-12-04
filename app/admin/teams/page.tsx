import { TeamHome } from "@/features/team-page/team-home";
import {
  createTeam,
  getTeamNotes,
  getTeams,
  updateTeam,
} from "@/features/team-page/team-service";

const pageSize = 50;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string; // nextjsではstring型で渡される
    searchTerm?: string;
    archived?: string; // "1" のときアーカイブ中の一覧を表示する
  }>;
}) {
  const { page, searchTerm, archived } = await searchParams;
  const isArchivedView = archived === "1";
  const currentPage = page ? Number(page) : 1;

  const decodedSearchTerm = searchTerm
    ? decodeURIComponent(searchTerm)
    : undefined;

  const { teams, count } = await getTeams({
    page: currentPage,
    pageSize: pageSize,
    searchTerm: decodedSearchTerm,
    archived: isArchivedView,
  });

  // 備考は管理者だけが読める場所にあるので、一覧とは別に読んで合わせる
  const notes = await getTeamNotes(teams.map((team) => team.id));
  const teamsWithNotes = teams.map((team) => ({
    ...team,
    note: notes[team.id] ?? null,
  }));

  const totalPages = Math.ceil(count / pageSize);
  return (
    <TeamHome
      currentPage={currentPage}
      totalPages={totalPages}
      searchTerm={decodedSearchTerm}
      createNewTeam={createTeam}
      updateTeam={updateTeam}
      teams={teamsWithNotes}
      totalCount={totalPages}
      pageSize={pageSize}
      total={count}
      count={teams.length}
      isArchivedView={isArchivedView}
    ></TeamHome>
  );
}
