import { useState } from "react";
import { retired } from "@/features/hunter/lib/activeSkills";
import { playersCard as source, playersCardLegend, type PlayersCardPage } from "@/data/playersCard";
import "./players-card.css";

const playersCard = source.map(page=>({...page,groups:page.groups.map(group=>({...group,
  rows:group.rows.filter(row=>!retired(row.term)).map(row=>({...row,text:row.text.replace(" except Animal Handling","").replace("Medicine 10","INT (Blood Nature) 10")}))
}))}));
const pageNumber = (page: PlayersCardPage) => String(page.page).padStart(2, "0");

/** The groups and rows that mention the query. A group whose title matches
 * keeps all its rows. */
function filtered(query: string): PlayersCardPage[] {
  const q = query.trim().toLowerCase();
  if (!q) return playersCard;
  const has = (text: string) => text.toLowerCase().includes(q);
  return playersCard.map(page => ({
    ...page,
    groups: page.groups.map(group => has(group.title) || has(group.note ?? "") ? group
      : { ...group, rows: group.rows.filter(row => has(row.term) || has(row.text)) })
      .filter(group => group.rows.length > 0),
  })).filter(page => page.groups.length > 0);
}

/** The game's Players Card as a quick reference: its four pages fold open
 * one at a time, each block a small-caps heading over compact term · rule
 * rows. A filter opens every page with a match. */
export function PlayersCardGuide() {
  const [query, setQuery] = useState("");
  const searching = query.trim().length > 0;
  const pages = filtered(query);
  return (
    <div className="players-card">
      <input type="search" className="players-card-filter" value={query} placeholder="Filter the card, e.g. grapple"
        aria-label="Filter the Players Card" onChange={event => setQuery(event.currentTarget.value)} />
      {pages.map(page => (
        <details key={page.page + (searching ? ":found" : "")} className="players-card-page" open={searching || undefined}>
          <summary>
            <span className="players-card-number" aria-hidden="true">{pageNumber(page)}</span>
            <span className="players-card-title">{page.title}</span>
            <small>{page.groups.reduce((sum, group) => sum + group.rows.length, 0)}</small>
          </summary>
          {page.groups.map((group, index) => (
            <section key={index} className="players-card-group" aria-label={group.note ? `${group.title}, ${group.note}` : group.title}>
              <h4>{group.title}{group.note && <small>{group.note}</small>}</h4>
              <dl>
                {group.rows.map((row, at) => (
                  <div key={at} className="players-card-row"><dt>{row.term}</dt><dd>{row.text}</dd></div>
                ))}
              </dl>
            </section>
          ))}
        </details>
      ))}
      {searching && pages.length === 0 && <p className="session-section-note">Nothing on the card mentions “{query.trim()}”.</p>}
      <p className="players-card-legend">
        {playersCardLegend.map(item => <span key={item.term}><b>{item.term}</b> {item.text}</span>)}
      </p>
      <p className="players-card-source">From the V4.0 Players Card. Where it and the Core Rulebook differ, the Core Rulebook controls.</p>
    </div>
  );
}
