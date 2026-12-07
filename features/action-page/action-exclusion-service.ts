"use server";

import { createAdminClient, createClient } from "../supabase/server";
import { requireAdmin } from "../helpers/require-admin";

// 「同時に選べないアクション」の組み合わせ。
// 1 組は [小さい id, 大きい id] で表し、どちらか一方をチェックしていると、もう一方はチェックできない

export type ActionExclusionPair = [number, number];

// 登録されている組み合わせをすべて返す。記録画面でも使うので、ログイン済みなら読める
export async function getActionExclusions(): Promise<ActionExclusionPair[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("action_exclusions")
    .select("action_id_a, action_id_b");

  if (error) {
    console.error("query error action_exclusions", error);
    throw error;
  }

  return data.map((row) => [row.action_id_a, row.action_id_b]);
}

// 1 つのアクションについて、同時に選べないアクションをまとめて設定し直す。
// excludedActionIds に無いものは、組み合わせから外れる
export async function setActionExclusions({
  actionId,
  excludedActionIds,
}: {
  actionId: number;
  excludedActionIds: number[];
}): Promise<{ failure: string } | void> {
  await requireAdmin();

  const targetIds = [...new Set(excludedActionIds)].filter(
    (id) => id !== actionId
  );

  const supabase = await createAdminClient({ schema: "public" });

  // いったんこのアクションを含む組み合わせをすべて消してから、選ばれたものを登録する
  const { error: deleteError } = await supabase
    .from("action_exclusions")
    .delete()
    .or(`action_id_a.eq.${actionId},action_id_b.eq.${actionId}`);

  if (deleteError) {
    console.error("delete error action_exclusions", deleteError);
    throw deleteError;
  }

  if (targetIds.length === 0) {
    return;
  }

  const { error } = await supabase.from("action_exclusions").insert(
    targetIds.map((id) => ({
      action_id_a: Math.min(actionId, id),
      action_id_b: Math.max(actionId, id),
    }))
  );

  if (error) {
    console.error("insert error action_exclusions", error);
    throw error;
  }
}
