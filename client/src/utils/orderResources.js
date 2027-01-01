export const validResourceUrl = (value) => {
  if (typeof value !== "string" || !value.trim() || /\s/.test(value.trim())) return "";
  try {
    const url = new URL(value.trim());
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.href : "";
  } catch { return ""; }
};
export const hasProjectDetails = (value) => typeof value === "string" && Boolean(value.trim());

const IMAGE = /\.(jpe?g|png|webp|gif|avif)$/i;
const VIDEO = /\.(mp4|webm|mov|m4v)$/i;
/**
 * What a delivery link points at, from its address alone: "image" and "video" (a direct HTTPS file,
 * safe to preview), or a label-only kind. Nothing is fetched to find out, and a page that merely
 * shows media (a Drive folder, a post) stays a link.
 */
export const resourceKind = (value) => {
  const href = validResourceUrl(value);
  if (!href) return null;
  const url = new URL(href);
  const path = decodeURIComponent(url.pathname);
  const host = url.hostname.replace(/^www\./, "");
  const secure = url.protocol === "https:";
  if (secure && IMAGE.test(path)) return { kind: "image", type: "Image", host };
  if (secure && VIDEO.test(path)) return { kind: "video", type: "Video", host };
  if (/\.pdf$/i.test(path)) return { kind: "file", type: "PDF", host };
  if (IMAGE.test(path)) return { kind: "file", type: "Image", host };
  if (VIDEO.test(path)) return { kind: "file", type: "Video", host };
  if (/(^|\.)(drive|docs)\.google\.com$/.test(host)) return { kind: "link", type: "Google Drive", host };
  if (/(^|\.)(youtube\.com|youtu\.be)$/.test(host)) return { kind: "link", type: "YouTube", host };
  if (/(^|\.)(figma\.com)$/.test(host)) return { kind: "link", type: "Figma", host };
  if (/(^|\.)(canva\.com)$/.test(host)) return { kind: "link", type: "Canva", host };
  if (/(^|\.)(dropbox\.com)$/.test(host)) return { kind: "link", type: "Dropbox", host };
  return { kind: "link", type: "Link", host };
};
