"use client";

import { BanIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog";
import { Input } from "../ui/input";
// 組み合わせの設定は、この画面でしか使わないのでサーバーの処理を直接呼ぶ
import {
  ActionExclusionPair,
  setActionExclusions,
} from "./action-exclusion-service";

// あるアクションについて、同時に選べないアクションの id を返す
export function partnersOf(actionId: number, pairs: ActionExclusionPair[]) {
  return pairs
    .filter(([a, b]) => a === actionId || b === actionId)
    .map(([a, b]) => (a === actionId ? b : a));
}

// 1 つのアクションについて、「同時に選べないアクション」を設定する画面
export function ActionExclusionDialog({
  action,
  categories,
  actions,
  exclusions,
}: {
  action: { id: number; name: string };
  categories: { id: number; name: string }[];
  actions: { id: number; name: string; point: number; category_id: number }[];
  exclusions: ActionExclusionPair[];
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [query, setQuery] = useState("");
  const [isPending, setIsPending] = useState(false);

  const router = useRouter();

  const currentIds = useMemo(
    () => partnersOf(action.id, exclusions),
    [action.id, exclusions]
  );

  // 開くたびに、保存済みの状態から始める
  useEffect(() => {
    if (isOpen) {
      setSelectedIds(currentIds);
      setQuery("");
    }
    // currentIds は描画のたびに作り直されるので、開閉だけをきっかけにする
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const groups = useMemo(() => {
    const text = query.trim().toLowerCase();
    return categories
      .map((category) => ({
        category,
        actions: actions.filter(
          (other) =>
            other.category_id === category.id &&
            other.id !== action.id &&
            (text === "" || other.name.toLowerCase().includes(text))
        ),
      }))
      .filter((group) => group.actions.length > 0);
  }, [categories, actions, action.id, query]);

  const toggle = (id: number) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id]
    );
  };

  const onSave = () => {
    setIsPending(true);
    setActionExclusions({ actionId: action.id, excludedActionIds: selectedIds })
      .then((result) => {
        if (result?.failure) {
          toast("保存できませんでした", { description: result.failure });
          return;
        }
        setIsOpen(false);
        router.refresh();
        toast("同時に選べないアクションを保存しました");
      })
      .catch(() => {
        toast("エラーが発生しました", {
          description: "保存できませんでした。もう一度お試しください",
        });
      })
      .finally(() => setIsPending(false));
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-8 w-full">
          <BanIcon className="h-4 w-4 mr-1"></BanIcon>
          同時に選べないアクション
          {currentIds.length > 0 && `（${currentIds.length}）`}
        </Button>
      </DialogTrigger>
      <DialogContent
        className="max-h-[90vh] overflow-y-auto"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>「{action.name}」と同時に選べないアクション</DialogTitle>
          <DialogDescription>
            チェックを入れたアクションは、記録画面で「{action.name}
            」と同時には選べなくなります。どちらか一方をチェックしている間、もう一方は押せません。
          </DialogDescription>
        </DialogHeader>
        <Input
          className="h-8"
          placeholder="アクション名で絞り込み"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="アクションを絞り込む"
        />
        <div className="flex flex-col space-y-3">
          {groups.length === 0 && (
            <p className="text-sm text-muted-foreground">
              該当するアクションがありません
            </p>
          )}
          {groups.map((group) => (
            <section key={group.category.id} className="rounded-md border">
              <h3 className="bg-slate-50 px-3 py-1.5 text-sm font-bold">
                {group.category.name}
              </h3>
              <ul>
                {group.actions.map((other) => (
                  <li key={other.id} className="border-t">
                    <label className="grid grid-cols-[max-content_minmax(0,1fr)_max-content] items-center gap-2 px-3 py-1.5 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(other.id)}
                        onChange={() => toggle(other.id)}
                        aria-label={`${other.name}を同時に選べないアクションにする`}
                      />
                      <span className="break-words">{other.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {other.point}pt
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setIsOpen(false)}
            disabled={isPending}
          >
            キャンセル
          </Button>
          <Button type="button" onClick={onSave} disabled={isPending}>
            {isPending ? "保存中…" : `保存する（${selectedIds.length}件）`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
