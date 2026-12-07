// 分析画面に渡す、イベント 1 つ分の記録データ
export type AnalyticsData = {
  event: {
    id: number;
    name: string;
    // 歩数のポイントの決め方（stepUnit 歩ごとに stepPoint ポイント）
    stepUnit: number;
    stepPoint: number;
  };
  // 表示する日付（yyyy-MM-dd、日本時間）。イベントの開始日から、終了日と今日の早いほうまで
  days: string[];
  teams: { id: number; name: string }[];
  users: {
    id: string;
    name: string;
    teamId: number | null;
    // チーム単位ではなく、個別参加で登録されているユーザー
    isIndividual: boolean;
    // ユーザーごとの入力期間（yyyy-MM-dd）。設定がなければ null（開催期間中ずっと）
    period: { startDate: string; endDate: string } | null;
  }[];
  categories: { id: number; name: string }[];
  actions: { id: number; name: string; categoryId: number; point: number }[];
  // ユーザーの 1 日分の記録
  records: {
    userId: string;
    // 記録したときの所属チーム。チームなしの個別参加は null
    teamId: number | null;
    day: string;
    steps: number;
    actionPoints: number;
    actionIds: number[];
  }[];
};

export type AnalyticsEventOption = {
  id: number;
  name: string;
  status: "active" | "done";
};
