import { useHandoutPages } from "../hooks/useSessionScreenLayout";

export function Handout({ text, page, countPages }: {
  text: string;
  page: number;
  countPages: (pages: number) => void;
}) {
  const leaf = useHandoutPages(text, page, countPages);
  return (
    <article className="table-scene table-handout">
      <div ref={leaf} data-short={text.length < 110 || undefined}>{text}</div>
    </article>
  );
}
