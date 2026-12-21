import { Component, type RefObject } from "react";
import type { Room } from "./page";

interface Props {
  page: string;
  room: Room;
  sheet: string | null;
  ink: RefObject<HTMLDivElement | null>;
  leaf: RefObject<HTMLCanvasElement | null>;
}

const editor = "body > .character-editor-modal.view-app";
// The DM desk sits in wrappers that keep it mounted (hidden) away from the workshop.
const desk = "#root > .kept-desk:not([hidden]) > :is(.campaign-desk, .kept-campaign:not([hidden]) > .campaign-desk)";
const surfaces = "#root > :is(.realm, .title-screen, .campaign-desk, .party-board, .turn-hunter), " + desk + ", body > .game-dialog-backdrop";

// Only the old ink is needed. Its painting and effects stay on the stage.
// Never mount another live form, subscription, video or hidden chapter.
function impression(sources: HTMLElement[]) {
  const scroll: [Element, number, number][] = [];
  function copy(source: Element) {
    const node = source.cloneNode(false) as Element;
    node.removeAttribute("id");
    node.removeAttribute("name");
    // A cloned WebGL canvas has no pixels. Show its still portrait.
    if (node.classList.contains("hunter-render")) node.removeAttribute("data-painted");
    if (source.scrollLeft || source.scrollTop) scroll.push([node, source.scrollLeft, source.scrollTop]);
    for (const child of source.childNodes) {
      if (child instanceof Element) {
        if (!child.matches("[hidden], audio, video, iframe, .artwork-chapter")) node.append(copy(child));
      } else if (child.nodeType === Node.TEXT_NODE) node.append(child.cloneNode());
    }
    if (source instanceof HTMLSelectElement && node instanceof HTMLSelectElement) node.selectedIndex = source.selectedIndex;
    return node;
  }
  const layers = sources.map((source) => {
    const layer = copy(source) as HTMLElement;
    const top = source.getBoundingClientRect().top;
    if (top && !source.matches(".turn-hunter")) layer.style.marginTop = top + "px";
    return layer;
  });
  return { layers, scroll };
}

// Read before React replaces the route. A lazy destination can finish
// loading normally, before the first frame of the turn.
export class TurningLeaf extends Component<Props> {
  private pending?: ReturnType<typeof impression>;
  private modal: HTMLElement | null = null;

  getSnapshotBeforeUpdate(prev: Props) {
    if (prev.page === this.props.page && prev.sheet === this.props.sheet) return null;
    if (document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
    if (this.pending) return this.pending;
    // Mid-turn, the leaf already holds the page being left. A later change
    // (the room following the address, data settling) must not repaint it
    // with the new page, or the turn flickers between the two.
    if (this.props.ink.current?.childElementCount) return null;
    // The editor opens over the page as a modal. A campaign's embedded sheet
    // is part of the page, so it turns with the page's own surfaces.
    if (prev.room === "sheet" && this.modal) return impression([this.modal]);
    return impression([...document.querySelectorAll<HTMLElement>(surfaces)]);
  }

  componentDidUpdate(prev: Props, _state: unknown, snapshot: ReturnType<typeof impression> | null) {
    // Session sheets can unmount without a URL change. Keep their DOM
    // reference until the room updates in the same layout pass.
    this.modal = this.props.room === "sheet" ? document.querySelector<HTMLElement>(editor) : null;
    const ink = this.props.ink.current;
    if (!ink && prev.sheet !== this.props.sheet && snapshot) {
      // On the roster, the address changes one commit before the editor
      // sets the room. Discard the snapshot if no sheet actually opened.
      this.pending = snapshot;
      queueMicrotask(() => { this.pending = undefined; });
      return;
    }
    if (!ink || !snapshot) return;
    ink.replaceChildren(...snapshot.layers);
    for (const [node, x, y] of snapshot.scroll) node.scrollTo(x, y);
  }

  render() {
    return <canvas className="artwork-leaf" width="1" height="1" ref={this.props.leaf} />;
  }
}
