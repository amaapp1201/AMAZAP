"use client";

import { UserPlusIcon, UsersIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog";
import { Input } from "../ui/input";
// 参加者の設定は、この画面でしか使わないのでサーバーの処理を直接呼ぶ
import {
  EventPeriodSettings,
  EventPeriodUser,
  addEventParticipants,
  clearEventUserPeriods,
  getEventPeriodSettings,
  removeEventParticipants,
  setEventUserPeriods,
} from "./event-period-service";

// イベントの参加者を管理する画面。
// - ユーザーを個別に参加させる（対象チーム以外の人、チームなしの人も可）
// - 参加者ごとに、入力できる期間を設定する
export function EventPeriodDialog({
  eventId,
  eventName,
}: {
  eventId: number;
  eventName: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [settings, setSettings] = useState<EventPeriodSettings | null>(null);
  // 期間の設定や、個別参加の取り消しの対象として選んでいる参加者
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  // 個別に追加する候補の絞り込みと、追加の対象として選んでいるユーザー
  const [candidateQuery, setCandidateQuery] = useState("");
  const [candidateIds, setCandidateIds] = useState<string[]>([]);
  const [isPending, setIsPending] = useState(false);

  const router = useRouter();

  const load = useCallback(() => {
    return getEventPeriodSettings(eventId)
      .then(setSettings)
      .catch(() => {
        toast("エラーが発生しました", {
          description: "参加者の一覧を読み込めませんでした",
        });
      });
  }, [eventId]);

  // 開くたびに最新の状態を読み直し、選択は空に戻す
  useEffect(() => {
    if (isOpen) {
      setSettings(null);
      setSelectedIds([]);
      setCandidateIds([]);
      setCandidateQuery("");
      load();
    }
  }, [isOpen, load]);

  const usersByTeam = useMemo(() => {
    if (!settings) {
      return [];
    }
    return settings.teams.map((team) => ({
      team,
      users: settings.users.filter((user) => user.teamId === team.id),
    }));
  }, [settings]);

  const filteredCandidates = useMemo(() => {
    if (!settings) {
      return [];
    }
    const query = candidateQuery.trim().toLowerCase();
    if (!query) {
      return settings.candidates;
    }
    return settings.candidates.filter(
      (user) =>
        user.name.toLowerCase().includes(query) ||
        (user.teamName ?? "").toLowerCase().includes(query)
    );
  }, [settings, candidateQuery]);

  const toggle = (
    setter: (update: (current: string[]) => string[]) => void,
    userId: string
  ) => {
    setter((current) =>
      current.includes(userId)
        ? current.filter((id) => id !== userId)
        : [...current, userId]
    );
  };

  // 見出しのチェックで、そのグループの全員をまとめて選ぶ・外す
  const toggleGroup = (userIds: string[], checked: boolean) => {
    setSelectedIds((current) =>
      checked
        ? [...current, ...userIds.filter((id) => !current.includes(id))]
        : current.filter((id) => !userIds.includes(id))
    );
  };

  const run = (
    action: () => Promise<{ failure: string } | void>,
    successMessage: string
  ) => {
    setIsPending(true);
    action()
      .then(async (result) => {
        if (result?.failure) {
          toast("実行できませんでした", { description: result.failure });
          return;
        }
        await load();
        setSelectedIds([]);
        setCandidateIds([]);
        // イベントの一覧に出ている参加者の表示も更新する
        router.refresh();
        toast(successMessage);
      })
      .catch(() => {
        toast("エラーが発生しました", {
          description: "処理を完了できませんでした。もう一度お試しください",
        });
      })
      .finally(() => setIsPending(false));
  };

  const count = selectedIds.length;
  const canSet =
    count > 0 && !!startDate && !!endDate && startDate <= endDate && !isPending;
  const individualIds = settings?.individuals.map((user) => user.userId) ?? [];
  // 選んでいる参加者のうち、個別参加の人（取り消しの対象）
  const selectedIndividualIds = selectedIds.filter((id) =>
    individualIds.includes(id)
  );

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-8 w-full">
          <UsersIcon className="h-4 w-4 mr-1"></UsersIcon>
          参加者と入力期間
        </Button>
      </DialogTrigger>
      <DialogContent
        className="max-w-2xl max-h-[90vh] overflow-y-auto"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>「{eventName}」の参加者と入力期間</DialogTitle>
          <DialogDescription>
            対象チームのメンバーに加えて、ユーザーを個別に参加させられます。参加者ごとに、記録を入力できる期間も決められます。期間を設定していない参加者は、イベントの開催期間中ずっと入力できます。
          </DialogDescription>
        </DialogHeader>

        {!settings ? (
          <p className="text-sm text-muted-foreground">読み込んでいます…</p>
        ) : (
          <>
            {/* 個別に参加させるユーザーを選んで追加する */}
            <section className="rounded-md border">
              <h3 className="flex items-center gap-2 bg-slate-50 px-3 py-2 text-sm font-bold">
                <UserPlusIcon className="h-4 w-4"></UserPlusIcon>
                ユーザーを個別に参加させる
              </h3>
              <div className="flex flex-col gap-2 p-3">
                {settings.candidates.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    追加できるユーザーはいません（全員が参加しています）。
                  </p>
                ) : (
                  <>
                    <Input
                      className="h-8"
                      placeholder="名前またはチーム名で絞り込み"
                      value={candidateQuery}
                      onChange={(e) => setCandidateQuery(e.target.value)}
                      aria-label="追加するユーザーを絞り込む"
                    />
                    <ul className="max-h-44 overflow-y-auto rounded-md border">
                      {filteredCandidates.length === 0 && (
                        <li className="px-3 py-2 text-sm text-muted-foreground">
                          該当するユーザーがいません
                        </li>
                      )}
                      {filteredCandidates.map((user) => (
                        <li
                          key={user.userId}
                          className="border-b last:border-b-0"
                        >
                          <label className="grid grid-cols-[max-content_minmax(0,1fr)_max-content] items-center gap-2 px-3 py-1.5 text-sm cursor-pointer">
                            <input
                              type="checkbox"
                              checked={candidateIds.includes(user.userId)}
                              onChange={() =>
                                toggle(setCandidateIds, user.userId)
                              }
                              aria-label={`${user.name}を追加の対象に選ぶ`}
                            />
                            <span className="break-words">{user.name}</span>
                            <span className="text-xs text-muted-foreground">
                              {user.teamName ?? "チームなし"}
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                    <div>
                      <Button
                        className="h-8"
                        disabled={candidateIds.length === 0 || isPending}
                        onClick={() =>
                          run(
                            () =>
                              addEventParticipants({
                                eventId,
                                userIds: candidateIds,
                              }),
                            `${candidateIds.length}人を個別参加に追加しました`
                          )
                        }
                      >
                        選んだ{candidateIds.length}人を参加させる
                      </Button>
                    </div>
                  </>
                )}
              </div>
            </section>

            {/* 選んだ参加者に入力期間を設定する */}
            <div className="flex flex-wrap items-end gap-3 rounded-md border bg-slate-50 p-3">
              <p className="w-full text-sm font-bold">
                入力期間の設定（下の一覧で参加者を選んでください）
              </p>
              <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                開始日
                <Input
                  type="date"
                  className="h-8 w-40 bg-white text-foreground"
                  value={startDate}
                  max={endDate || undefined}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                終了日（この日も入力できます）
                <Input
                  type="date"
                  className="h-8 w-40 bg-white text-foreground"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </label>
              <Button
                className="h-8"
                disabled={!canSet}
                onClick={() =>
                  run(
                    () =>
                      setEventUserPeriods({
                        eventId,
                        userIds: selectedIds,
                        startDate,
                        endDate,
                      }),
                    `${count}人に入力期間を設定しました`
                  )
                }
              >
                選んだ{count}人に設定
              </Button>
              <Button
                variant="outline"
                className="h-8"
                disabled={count === 0 || isPending}
                onClick={() =>
                  run(
                    () =>
                      clearEventUserPeriods({ eventId, userIds: selectedIds }),
                    `${count}人の期間の設定を外しました`
                  )
                }
              >
                選んだ{count}人の期間を外す
              </Button>
              {startDate && endDate && startDate > endDate && (
                <p className="w-full text-xs text-red-600">
                  終了日は、開始日と同じか後の日にしてください
                </p>
              )}
            </div>

            <div className="flex flex-col space-y-3">
              {/* 個別参加の人 */}
              <UserGroup
                title="個別参加"
                users={settings.individuals}
                selectedIds={selectedIds}
                emptyMessage="個別参加のユーザーはいません"
                showTeam
                onToggleUser={(userId) => toggle(setSelectedIds, userId)}
                onToggleGroup={toggleGroup}
                footer={
                  settings.individuals.length > 0 && (
                    <div className="border-t px-3 py-2">
                      <Button
                        variant="destructive"
                        className="h-8"
                        disabled={
                          selectedIndividualIds.length === 0 || isPending
                        }
                        onClick={() =>
                          run(
                            () =>
                              removeEventParticipants({
                                eventId,
                                userIds: selectedIndividualIds,
                              }),
                            `${selectedIndividualIds.length}人の個別参加を取り消しました`
                          )
                        }
                      >
                        選んだ{selectedIndividualIds.length}
                        人の個別参加を取り消す
                      </Button>
                      <p className="mt-1 text-xs text-muted-foreground">
                        取り消しても、すでに入力された記録は消えません。
                      </p>
                    </div>
                  )
                }
              ></UserGroup>

              {/* 対象チームのメンバー */}
              {usersByTeam.map(({ team, users }) => (
                <UserGroup
                  key={team.id}
                  title={team.name}
                  users={users}
                  selectedIds={selectedIds}
                  emptyMessage="ユーザーがいません"
                  onToggleUser={(userId) => toggle(setSelectedIds, userId)}
                  onToggleGroup={toggleGroup}
                ></UserGroup>
              ))}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// 参加者の 1 グループ（個別参加、またはチーム）。見出しのチェックで全員を選べる
function UserGroup({
  title,
  users,
  selectedIds,
  emptyMessage,
  showTeam = false,
  onToggleUser,
  onToggleGroup,
  footer,
}: {
  title: string;
  users: EventPeriodUser[];
  selectedIds: string[];
  emptyMessage: string;
  // 名前の横に所属チームを出す（個別参加のグループ用）
  showTeam?: boolean;
  onToggleUser: (userId: string) => void;
  onToggleGroup: (userIds: string[], checked: boolean) => void;
  footer?: React.ReactNode;
}) {
  const userIds = users.map((user) => user.userId);
  const selectedCount = userIds.filter((id) => selectedIds.includes(id)).length;

  return (
    <section className="rounded-md border">
      <label className="flex items-center gap-2 bg-slate-50 px-3 py-2 text-sm font-bold cursor-pointer">
        <input
          type="checkbox"
          disabled={users.length === 0}
          checked={users.length > 0 && selectedCount === users.length}
          onChange={(e) => onToggleGroup(userIds, e.target.checked)}
          aria-label={`${title}の全員を選ぶ`}
        />
        {title}
        <span className="text-xs font-normal text-muted-foreground">
          {users.length}人
        </span>
      </label>
      {users.length === 0 ? (
        <p className="px-3 py-2 text-sm text-muted-foreground">
          {emptyMessage}
        </p>
      ) : (
        <ul>
          {users.map((user) => (
            <li key={user.userId} className="border-t">
              <label className="grid grid-cols-[max-content_minmax(0,1fr)_max-content] items-center gap-2 px-3 py-1.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(user.userId)}
                  onChange={() => onToggleUser(user.userId)}
                  aria-label={`${user.name}を選ぶ`}
                />
                <span className="break-words">
                  {user.name}
                  {showTeam && (
                    <span className="ml-1 text-xs text-muted-foreground">
                      {user.teamName ?? "チームなし"}
                    </span>
                  )}
                </span>
                {user.period ? (
                  <span className="tabular-nums font-bold">
                    {user.period.startDate} 〜 {user.period.endDate}
                  </span>
                ) : (
                  <span className="text-muted-foreground">
                    開催期間中ずっと
                  </span>
                )}
              </label>
            </li>
          ))}
        </ul>
      )}
      {footer}
    </section>
  );
}
