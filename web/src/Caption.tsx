import { useLayoutEffect, useRef } from "react";
import { limits } from "../../board/limits.ts";

type Props = { text: string; full: boolean; placeholder: string; label: string; onWrite: (text: string) => void; onFocus: () => void; onBlur: () => void };

/** A caption that others may be writing in too, so the cursor has to stay put
 *  when letters appear before it. */
export function Caption({ text, full, placeholder, label, onWrite, onFocus, onBlur }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const composing = useRef(false); // writing accents or Chinese, for example

  useLayoutEffect(() => {
    const box = ref.current!;
    if (composing.current || box.value === text) return;
    const old = box.value;
    let same = 0;
    while (same < old.length && old[same] === text[same]) same++;
    const shift = (at: number) => (at <= same ? at : Math.max(same, at + text.length - old.length));
    const [start, end] = [shift(box.selectionStart), shift(box.selectionEnd)];
    box.value = text;
    if (document.activeElement === box) box.setSelectionRange(start, end);
  });

  return (
    <textarea
      ref={ref}
      defaultValue={text}
      aria-label={label}
      placeholder={placeholder}
      readOnly={full}
      maxLength={limits.caption}
      onInput={(e) => composing.current || onWrite(e.currentTarget.value)}
      onCompositionStart={() => (composing.current = true)}
      onCompositionEnd={(e) => {
        composing.current = false;
        onWrite(e.currentTarget.value);
      }}
      onFocus={onFocus}
      onBlur={onBlur}
    />
  );
}
