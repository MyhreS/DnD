import { useLayoutEffect, useRef } from "react";
import { bookTurn } from "../pageTurn";

export function useChapterTurn(page: number) {
  const leaf = useRef<HTMLCanvasElement>(null);
  const previous = useRef(page);
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = page;
    const canvas = leaf.current;
    if (!canvas || from === page || document.hidden) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;
    const book = canvas.parentElement!;
    // The editor keeps the chapters mounted to preserve unsaved fields.
    // Temporarily paint the departing one as an inert, clipped overlay.
    const old = book.querySelectorAll<HTMLElement>(":scope > div")[from];
    if (!old?.hidden) return;
    const top = book.getBoundingClientRect().top;
    const height = Math.min(book.clientHeight, innerHeight - Math.max(0, top));
    if (height < 50) return;
    const direction = page > from ? "forward" : "backward";
    canvas.dataset.direction = direction;
    canvas.style.height = height + "px";
    const turn = bookTurn(canvas, old, direction);
    if (!turn) {
      delete canvas.dataset.direction;
      canvas.style.removeProperty("height");
      return;
    }
    old.setAttribute("data-turned", "");
    old.inert = true;
    old.style.height = height + "px";
    turn.draw(0);
    let frame = 0;
    const finish = () => {
      cancelAnimationFrame(frame);
      turn.dispose();
      old.removeAttribute("data-turned");
      old.style.removeProperty("height");
      old.inert = false;
      delete canvas.dataset.direction;
      canvas.style.removeProperty("height");
    };
    let start = 0;
    const advance = (t: number) => {
      start ||= t;
      const fraction = Math.min(1, (t - start) / 605);
      if (fraction === 1 || motion.matches || document.hidden) return finish();
      turn.draw(fraction);
      frame = requestAnimationFrame(advance);
    };
    frame = requestAnimationFrame(advance);
    return finish;
  }, [page]);
  return leaf;
}
