"use client";
import { Pencil2Icon } from "@radix-ui/react-icons";
import { useCallback, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { z } from "@/features/helpers/ja-zod";

import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog";
import { toast } from "sonner";
import { Button } from "../ui/button";
import { TeamForm } from "./team-form";

const LocalShcmea = z.object({
  name: z.string().trim().min(1),
  note: z.string().trim().optional(),
});
type LocalShcmeaType = z.infer<typeof LocalShcmea>;

export function EditTeamModal({
  updateTeam,
  team,
}: {
  updateTeam: (data: {
    teamId: number;
    name: string;
    note?: string | null;
  }) => Promise<any>;
  team: {
    name: string;
    teamId: number;
    note?: string | null;
  };
}) {
  const [isOpen, setIsOpen] = useState(false);

  const router = useRouter();

  // フォームは existingTeam が変わるたびに入力を初期化するので、同じ内容なら同じ値を渡す
  const existingTeam = useMemo(
    () => ({ name: team.name, note: team.note ?? "" }),
    [team.name, team.note]
  );

  const onSubmit = useCallback((data: LocalShcmeaType) => {
    return updateTeam({
      ...data,
      teamId: team.teamId,
    })
      .then(() => {
        setIsOpen(false);
        router.refresh();
        toast("チーム情報を更新しました");
      })
      .catch((e) => {
        toast("エラーが発生しました", {
          description: e.message,
        });
      });
  }, []);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-8 w-full">
          <Pencil2Icon className="h-4 w-4 mr-1"></Pencil2Icon>
          チームを編集
        </Button>
      </DialogTrigger>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>チームを編集</DialogTitle>
        </DialogHeader>
        <TeamForm
          onSubmit={onSubmit}
          onDismiss={() => setIsOpen(false)}
          Footer={DialogFooter}
          existingTeam={existingTeam}
          flow="edit"
        ></TeamForm>
      </DialogContent>
    </Dialog>
  );
}
