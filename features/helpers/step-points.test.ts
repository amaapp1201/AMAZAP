import { expect, test } from "vitest";
import {
  calcStepPoints,
  describeStepPointRule,
  toStepPointRule,
} from "./step-points";

test("初期値は 1000 歩ごとに 1 ポイント", () => {
  expect(calcStepPoints(0)).toBe(0);
  expect(calcStepPoints(999)).toBe(0);
  expect(calcStepPoints(1000)).toBe(1);
  expect(calcStepPoints(5999)).toBe(5);
});

test("イベントごとのルールで計算する", () => {
  // 500 歩ごとに 2 ポイント
  expect(calcStepPoints(499, { unit: 500, point: 2 })).toBe(0);
  expect(calcStepPoints(500, { unit: 500, point: 2 })).toBe(2);
  expect(calcStepPoints(1750, { unit: 500, point: 2 })).toBe(6);
  // 2000 歩ごとに 5 ポイント
  expect(calcStepPoints(9999, { unit: 2000, point: 5 })).toBe(20);
  // 歩数をポイントにしない
  expect(calcStepPoints(10000, { unit: 1000, point: 0 })).toBe(0);
});

test("不正な単位では 0 を返す", () => {
  expect(calcStepPoints(10000, { unit: 0, point: 1 })).toBe(0);
});

test("表示用の文と、行からの取り出し", () => {
  expect(describeStepPointRule({ unit: 1000, point: 1 })).toBe(
    "1,000歩ごとに1pt"
  );
  expect(toStepPointRule({ step_unit: 500, step_point: 2 })).toEqual({
    unit: 500,
    point: 2,
  });
  expect(toStepPointRule(null)).toEqual({ unit: 1000, point: 1 });
});
