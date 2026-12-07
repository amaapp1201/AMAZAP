"use client";

import { FootprintsIcon } from "lucide-react";
import { useEffect, useState } from "react";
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
import { calcStepPoints } from "../helpers/step-points";
// 歩数のポイントの設定は、この画面でしか使わないのでサーバーの処理を直接呼ぶ
import { getStepPointRule, updateStepPointRule } from "./event-service";

// イベントごとに、歩数を何歩ごとに何ポイントにするかを設定する画面
export function StepPointRuleDialog({
  eventId,
  eventName,
}: {
  eventId: number;
  eventName: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  // 入力途中の空欄を許すため、文字列で持つ。null は読み込み中
  const [unit, setUnit] = useState<string | null>(null);
  const [point, setPoint] = useState("");
  const [isPending, setIsPending] = useState(false);

  const router = useRouter();

  // 開くたびに、保存済みの設定を読み直す
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setUnit(null);
    getStepPointRule(eventId)
      .then((rule) => {
        setUnit(String(rule.unit));
        setPoint(String(rule.point));
      })
      .catch(() => {
        setIsOpen(false);
        toast("エラーが発生しました", {
          description: "現在の設定を読み込めませんでした",
        });
      });
  }, [isOpen, eventId]);

  const unitNumber = Number(unit);
  const pointNumber = Number(point);
  const isValid =
    unit !== null &&
    unit !== "" &&
    point !== "" &&
    Number.isInteger(unitNumber) &&
    unitNumber >= 1 &&
    Number.isInteger(pointNumber) &&
    pointNumber >= 0;

  const onSave = () => {
    setIsPending(true);
    updateStepPointRule({ eventId, unit: unitNumber, point: pointNumber })
      .then((result) => {
        if (result?.failure) {
          toast("保存できませんでした", { description: result.failure });
          return;
        }
        setIsOpen(false);
        router.refresh();
        toast("歩数のポイントの設定を保存しました");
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
          <FootprintsIcon className="h-4 w-4 mr-1"></FootprintsIcon>
          歩数のポイント設定
        </Button>
      </DialogTrigger>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>「{eventName}」の歩数のポイント</DialogTitle>
          <DialogDescription>
            このイベントで、歩数を何歩ごとに何ポイントにするかを決めます。端数は切り捨てます。
          </DialogDescription>
        </DialogHeader>
        {unit === null ? (
          <p className="text-sm text-muted-foreground">読み込んでいます…</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Input
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                className="h-9 w-28 text-right"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                aria-label="何歩ごとか"
              />
              <span>歩ごとに</span>
              <Input
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                className="h-9 w-24 text-right"
                value={point}
                onChange={(e) => setPoint(e.target.value)}
                aria-label="何ポイントか"
              />
              <span>ポイント</span>
            </div>
            {isValid ? (
              <p className="text-sm text-muted-foreground">
                例: 5,000 歩で{" "}
                {calcStepPoints(5000, { unit: unitNumber, point: pointNumber })}
                pt、10,000 歩で{" "}
                {calcStepPoints(10000, {
                  unit: unitNumber,
                  point: pointNumber,
                })}
                pt
                {pointNumber === 0 && "（歩数はポイントになりません）"}
              </p>
            ) : (
              <p className="text-sm text-red-600">
                歩数は 1 以上、ポイントは 0 以上の整数で入力してください
              </p>
            )}
            <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              設定を変えると、このイベントのこれまでの記録のポイントも、新しい設定で計算し直されます。進行中のイベントでは、ランキングの順位が変わることがあります。
            </p>
          </>
        )}
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setIsOpen(false)}
            disabled={isPending}
          >
            キャンセル
          </Button>
          <Button
            type="button"
            onClick={onSave}
            disabled={!isValid || isPending}
          >
            {isPending ? "保存中…" : "保存する"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
