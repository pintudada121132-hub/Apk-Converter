// Reads a list of websites from plain text (an imported .txt / .csv file).
// One site per line. Any of these work:
//   YouTube = https://youtube.com
//   YouTube - https://youtube.com      YouTube | https://youtube.com      YouTube, https://youtube.com
//   1. YouTube: https://youtube.com    https://youtube.com YouTube        https://youtube.com   (name from the domain)
//   youtube.com                        (https:// is added)
// Empty lines and lines starting with # or // are ignored.
import { normalizeUrl, validateUrl, suggestFromUrl } from './url.js';

const FULL_URL = /https?:\/\/[^\s"'<>]+/i;
const BARE_DOMAIN = /(?:^|[\s=|,;:>])((?:www\.)?(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?::\d+)?(?:\/[^\s"'<>]*)?)/i;

/** "  1. YouTube = " → "YouTube" */
function cleanName(text) {
  return text
    .replace(/^\s*(?:\d+[.)]|[-*•])\s+/, '')                 // list numbering / bullets
    .replace(/^[\s=:|,;\-–—>\t]+|[\s=:|,;\-–—>\t]+$/g, '')   // separators around the name
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, '')                   // quotes
    .trim()
    .slice(0, 40);
}

/** Key for spotting the same site twice: "https://YouTube.com/" and "youtube.com" are the same. */
export function siteKey(url) {
  return normalizeUrl(url).toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '');
}

/**
 * Returns { sites: [{ name, url }], skipped: [line text...], duplicates: n }.
 * skipped = lines that have text but no usable link.
 */
export function parseSiteList(text) {
  const sites = [];
  const skipped = [];
  const seen = new Set();
  let duplicates = 0;

  for (const raw of String(text || '').replace(/^﻿/, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;

    let url = '', start = -1;
    const full = line.match(FULL_URL);
    if (full) { url = full[0]; start = full.index; }
    else {
      const bare = line.match(BARE_DOMAIN);
      if (bare) { url = bare[1]; start = bare.index + bare[0].length - bare[1].length; }
    }
    url = url.replace(/[),.;'"\]]+$/, ''); // punctuation stuck to the end of the link
    if (!url || validateUrl(url)) { skipped.push(line); continue; }

    url = normalizeUrl(url);
    const key = siteKey(url);
    if (seen.has(key)) { duplicates++; continue; }
    seen.add(key);

    const before = cleanName(line.slice(0, start));
    const after = cleanName(line.slice(start).replace(/^\S+/, ''));
    const name = before || after || suggestFromUrl(url)?.name || 'Site';
    sites.push({ name, url });
  }
  return { sites, skipped, duplicates };
}
