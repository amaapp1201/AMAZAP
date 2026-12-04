// 一覧の「備考」の列。長い備考は幅を抑えて折り返し、空のときは何も出さない
export function NoteCell({ note }: { note?: string | null }) {
  if (!note) {
    return null;
  }

  return (
    <span className="block max-w-[16rem] whitespace-pre-wrap break-words text-sm">
      {note}
    </span>
  );
}
