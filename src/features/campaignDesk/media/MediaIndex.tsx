import { Fragment, type ReactNode, type Ref } from "react";
import type { CampaignMedia, MediaKind } from "../types";
import { MediaMark } from "./MediaMark";
import { RealmSelect } from "@/components/RealmSelect";

const types = [["image", "Images"], ["audio", "Audio"], ["video", "Videos"], ["pdf", "PDFs"]] as const;
const filters = [["all", "All"], ...types] as const;

export interface MediaView {
  query: string;
  folder: string;
  kind: MediaKind | "all";
  byType: boolean;
}

interface Props {
  imagesOnly?: boolean;
  files: CampaignMedia[];
  folders: string[];
  view: MediaView;
  onChange: (patch: Partial<MediaView>) => void;
  onReset: () => void;
  list: Ref<HTMLDivElement>;
  children: (file: CampaignMedia) => ReactNode;
}

export function MediaIndex({ imagesOnly, files, folders, view, onChange, onReset, list, children }: Props) {
  const search = view.query.trim().toLocaleLowerCase();
  const folder = folders.includes(view.folder) ? view.folder : "";
  const results = files.filter(file =>
    (!folder || file.folder === folder) && (view.kind === "all" || file.kind === view.kind)
    && [file.title, file.folder].join(" ").toLocaleLowerCase().includes(search));

  // Follow the filter order and retain the library's newest-first order within each type.
  const groups = view.byType ? types.map(([kind, label]) => ({
    label, items: results.filter(file => file.kind === kind),
  })) : [{ label: "", items: results }];

  return (
    <>
      <div className="media-find">
        <label className="media-search">
          <MediaMark name="search" />
          <input type="search" className="input" aria-label="Search media" placeholder="Search media"
            value={view.query} autoComplete="off" onChange={event => onChange({ query: event.target.value })} />
        </label>
        {!!folders.length && <RealmSelect className="input" aria-label="Media folder" value={folder}
          onChange={event => onChange({ folder: event.target.value })}>
          <option value="">All folders</option>
          {folders.map(name => <option key={name} value={name}>{name}</option>)}
        </RealmSelect>}
        <div className="media-sort" role="group" aria-label="Sort media">
          <button type="button" aria-pressed={!view.byType} onClick={() => onChange({ byType: false })}>Recent</button>
          <button type="button" aria-pressed={view.byType} onClick={() => onChange({ byType: true })}>By type</button>
        </div>
        {!imagesOnly && <div className="media-filters" role="group" aria-label="Filter media">
          {filters.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={view.kind === value}
              onClick={() => onChange({ kind: value })}>{label}</button>
          ))}
        </div>}
      </div>
      <div ref={list} className="media-results desktop-list desk-choices" role="group" aria-label="Media files">
        {groups.map(({ label, items }) => items.length > 0 && (
          <Fragment key={label}>
            {label && <h2>{label} <span>{items.length}</span></h2>}
            {items.map(children)}
          </Fragment>
        ))}
        {!results.length && <div className="media-none">
          <p role="status">No matching files.</p>
          <button type="button" className="game-text-button" onClick={onReset}>Clear filters</button>
        </div>}
      </div>
    </>
  );
}
