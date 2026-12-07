// 歩数のポイントの決め方。「unit 歩ごとに point ポイント」
export type StepPointRule = {
  unit: number;
  point: number;
};

// 設定のないイベント（列を追加する前に作られたものなど）に使う初期値
export const DEFAULT_STEP_POINT_RULE: StepPointRule = { unit: 1000, point: 1 };

// 歩数を、ルールに従ってポイントにする。unit に満たない端数は切り捨てる
export function calcStepPoints(
  steps: number,
  rule: StepPointRule = DEFAULT_STEP_POINT_RULE
): number {
  if (!(rule.unit > 0)) {
    return 0;
  }
  return Math.floor(steps / rule.unit) * rule.point;
}

// 「1000歩ごとに1pt」のような表示用の文
export function describeStepPointRule(
  rule: StepPointRule = DEFAULT_STEP_POINT_RULE
): string {
  return `${rule.unit.toLocaleString()}歩ごとに${rule.point}pt`;
}

// データベースの行から、ルールを取り出す
export function toStepPointRule(row?: {
  step_unit?: number | null;
  step_point?: number | null;
} | null): StepPointRule {
  return {
    unit: row?.step_unit ?? DEFAULT_STEP_POINT_RULE.unit,
    point: row?.step_point ?? DEFAULT_STEP_POINT_RULE.point,
  };
}
