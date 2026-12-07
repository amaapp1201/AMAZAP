"use client";
import { useAtom, useAtomValue } from "jotai";
import {
  actionAchievementFamily,
  blockedByFamily,
  enableActionAtom,
} from "./daily-record-state";
import { Action } from "../ui/action";

export function ActionStatefull({
  action,
}: {
  action: {
    id: number;
    name: string;
    point: number;
  };
}) {
  const canAction = useAtomValue(enableActionAtom);

  const [actionAchievement, setActionAchievement] = useAtom(
    actionAchievementFamily(action.id)
  );

  // 同時に選べないアクションがチェックされていると、このアクションは押せない
  const blockedBy = useAtomValue(blockedByFamily(action.id));

  return (
    <Action
      action={action}
      onClick={() =>
        setActionAchievement((prev) => ({
          ...prev,
          isActive: !prev.isActive,
        }))
      }
      isCheckVisible={actionAchievement.isActive}
      canActive={canAction && blockedBy.length === 0}
      blockedNote={
        canAction && blockedBy.length > 0
          ? `「${blockedBy.join("」「")}」と同時には選べません`
          : undefined
      }
    />
  );
}
