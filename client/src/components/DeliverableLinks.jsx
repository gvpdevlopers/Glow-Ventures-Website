import { useState } from "react";
import { ExternalLink, FileText, Film, Image as ImageIcon, Link2 } from "lucide-react";
import { resourceKind, validResourceUrl } from "../utils/orderResources";
import "./deliverable-links.css";

const ICONS = { image: ImageIcon, video: Film, file: FileText, link: Link2 };

/**
 * A deliverable's links as work, not bare buttons: a direct HTTPS image or video shows a preview;
 * everything else (and any preview that fails or is blocked) is a row with its type, site and Open.
 * No request is made to guess a type, and private pages are never embedded.
 */
export default function DeliverableLinks({ links = [], name }) {
  const items = links.map((link, index) => ({ ...link, index, href: validResourceUrl(link.url), info: resourceKind(link.url) })).filter((item) => item.href);
  if (!items.length) return null;
  return <ul className="dl-list">{items.map((item) => <DeliverableLink key={`${item.href}-${item.index}`} item={item} name={name} />)}</ul>;
}

function DeliverableLink({ item, name }) {
  const [failed, setFailed] = useState(false);
  const label = item.label || `Delivery ${item.index + 1}`;
  const media = !failed && (item.info.kind === "image" || item.info.kind === "video");
  const Icon = ICONS[failed ? "file" : item.info.kind] || Link2;
  return <li className={media ? "dl-item dl-item--media" : "dl-item"}>
    {media && item.info.kind === "image" && <a href={item.href} target="_blank" rel="noopener noreferrer" className="dl-thumb" tabIndex={-1} aria-hidden="true">
      <img src={item.href} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    </a>}
    {media && item.info.kind === "video" && <div className="dl-thumb">
      {/* Only the first frame loads until the client presses play. */}
      <video src={item.href} preload="metadata" controls playsInline muted aria-label={`${label}, video preview`} onError={() => setFailed(true)} />
    </div>}
    <div className="dl-row">
      <Icon size={16} strokeWidth={1.75} className="dl-row__icon" aria-hidden="true" />
      <span className="dl-row__text">
        <span className="dl-row__label">{label}</span>
        <span className="dl-row__meta">{item.info.type} · {item.info.host}</span>
      </span>
      <a href={item.href} target="_blank" rel="noopener noreferrer" className="dl-row__open" aria-label={`Open ${label}${name ? ` for ${name}` : ""} in a new tab`}>
        Open<ExternalLink size={13} aria-hidden="true" />
      </a>
    </div>
  </li>;
}
