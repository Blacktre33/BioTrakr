/**
 * Hospital installs are often air-gapped and hospital networks block font
 * and CDN hosts, so the web app must never load code, fonts or styles from
 * the internet. CI has network access, so a build there would not notice.
 */
import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative } from "path";

const SRC = join(__dirname, "..");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "__tests__" ? [] : files(path);
    return /\.(tsx?|css)$/.test(name) ? [path] : [];
  });
}

const REMOTE = [
  { what: "Google Fonts via next/font", pattern: /['"]next\/font\/google['"]/ },
  { what: "a font or style host", pattern: /fonts\.(googleapis|gstatic)\.com|use\.typekit\.net|cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com/ },
  { what: "a CSS @import from the web", pattern: /@import\s+(url\()?\s*['"]?https?:/ },
];

describe("the web app works offline", () => {
  it.each(REMOTE)("never loads $what", ({ pattern }) => {
    const offenders = files(SRC)
      .filter((file) => pattern.test(readFileSync(file, "utf8")))
      .map((file) => relative(SRC, file));
    expect(offenders).toEqual([]);
  });
});
