import { useEffect, useRef, useState, type ReactNode } from "react";

type Props = {
  className?: string;
  /** Also open when the mouse rests on it. */
  hover?: boolean;
  button: (open: boolean, press: () => void) => ReactNode;
  children: (close: () => void) => ReactNode;
};

/** A button with a panel that hangs from it. It closes with Escape, or when
 *  attention moves elsewhere. */
export function Hang({ className = "", hover, button, children }: Props) {
  const [open, setOpen] = useState(false);
  const [pressed, setPressed] = useState(false); // then it stays when the mouse leaves
  const ref = useRef<HTMLDivElement>(null);
  const close = () => {
    setOpen(false);
    setPressed(false);
  };

  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const press = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      close();
      ref.current?.querySelector("button")?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("focusin", away);
    document.addEventListener("keydown", press, true);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("focusin", away);
      document.removeEventListener("keydown", press, true);
    };
  }, [open]);

  return (
    <div
      className={`hang ${className}`}
      ref={ref}
      onPointerEnter={(e) => hover && e.pointerType === "mouse" && setOpen(true)}
      onPointerLeave={(e) => {
        if (hover && e.pointerType === "mouse" && !pressed && !ref.current?.contains(document.activeElement)) close();
      }}
    >
      {button(open, () => {
        if (open && pressed) return close();
        setOpen(true);
        setPressed(true);
      })}
      {open && <div className="panel">{children(close)}</div>}
    </div>
  );
}
