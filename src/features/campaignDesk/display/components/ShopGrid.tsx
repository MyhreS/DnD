import { useLayoutEffect, useRef, useState } from "react";
import { isMap, useShelf } from "../../reference/model";
import { useMediaPreview } from "../../media/hooks/useMediaPreview";
import type { CampaignMedia } from "../../types";
import { tileSize, type Offer } from "../lib/offers";

function Picture({ file }: { file: CampaignMedia }) {
  const { scope } = useShelf();
  const { url } = useMediaPreview(scope, file);
  return url ? <img src={url} alt="" /> : null;
}

export function ShopGrid({ offers }: { offers: Offer[] }) {
  const { files } = useShelf();
  const ref = useRef<HTMLDivElement>(null);
  const [size, resize] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current!;
    const layout = () => resize(tileSize(offers.length, el.clientWidth, el.clientHeight));
    layout();
    const observer = new ResizeObserver(layout);
    observer.observe(el);
    return () => observer.disconnect();
  }, [offers.length]);
  return <div ref={ref} className="shop-grid">
    {offers.map((item, i) => {
      const file = files.get(item.art);
      return <div className="shop-cell" key={i} style={{ width: size, height: size }}>
        <section>
          {file?.kind === "image" && !isMap(file) && <Picture key={file.id} file={file} />}
          <header><strong>{item.name}</strong><b>{item.cost}</b></header>
          <footer><span>{item.weight}</span><span>{item.carry}</span></footer>
        </section>
      </div>;
    })}
  </div>;
}
