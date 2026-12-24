import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// One-line now playing bar for the GitHub profile README:
//   |> Artist - Title  ----o--------------  playing now / played 5m ago on last.fm
// The track comes from JeffreyCA's Last.fm widget, so no API key is needed.

const USER = "the_steb";
const SOURCE = `https://lastfm-recently-played.jeffreyca.workers.dev/svg?user=${USER}&count=1&header=0&profile=off&art=0`;

const SONG_SECONDS = 240;

// The squiggle in the played part: height of each bump and length of one full wave, in px,
// and how many seconds it takes to flow by one wave (lower is faster).
const BUMP = 1.5;
const WAVE = 14;
const FLOW = 0.5;

const THEMES = {
  dark: { text: "#e6edf3", dim: "#9198a1", line: "#3d444d" },
  light: { text: "#1f2328", dim: "#59636e", line: "#d1d9e0" },
};

// Images on GitHub can't load outside files, so the font goes inside each one.
const INTER = readFileSync(new URL("inter.woff2", import.meta.url)).toString("base64");

const unescapeXml = (s) =>
  s.replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

const escapeXml = (s) =>
  s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function parseTrack(svg) {
  // The hover text is "Title\nby Artist\nfrom Album", which stays clear even for "Stand by Me".
  const hover = svg.match(/<title>([^<]*?)\r?\nby ([^<\n]*)/);
  if (!hover) return null;
  const when = svg.match(/<title>Scrobbled (\w+ \d+, \d+) at (\d+:\d+) UTC<\/title>/);
  return {
    title: unescapeXml(hover[1]).trim(),
    artist: unescapeXml(hover[2]).trim(),
    playing: /aria-label="Scrobbling now/.test(svg),
    playedAt: when ? Date.parse(`${when[1]} ${when[2]} UTC`) : NaN,
  };
}

export function ago(ms) {
  const minutes = Math.max(1, Math.floor(ms / 60000));
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;
  return `${Math.floor(minutes / 1440)}d`;
}

// One long wave; it flows toward the dot, and is cut off there and where the bar starts.
const squiggle = (color, waves = Math.ceil(1600 / WAVE)) =>
  `<svg class="w" xmlns="http://www.w3.org/2000/svg" width="${waves * WAVE}" height="10"><path d="M${-WAVE} 5q${WAVE / 4} ${-2 * BUMP} ${WAVE / 2} 0${`t${WAVE / 2} 0`.repeat(2 * waves + 1)}" fill="none" stroke="${color}" stroke-width="2" /></svg>`;

export function render(track, theme, now = Date.now()) {
  const c = THEMES[theme] ?? THEMES.dark;
  const song = track ? `${track.artist} - ${track.title}` : "last.fm isn't answering";
  const status = !track ? ""
    : track.playing ? "playing now on last.fm"
    : Number.isNaN(track.playedAt) ? "played recently on last.fm"
    : `played ${ago(now - track.playedAt)} ago on last.fm`;
  const playing = Boolean(track?.playing);
  const latest = Math.round(SONG_SECONDS * 0.8);
  const start = Math.floor(Math.random() * (latest + 1));
  // The seekbar is fake: Last.fm doesn't share the position or length, so every song gets
  // SONG_SECONDS from start to end, then it starts over.
  // It begins at a random spot: a new one per page load where the browser knows CSS random(),
  // otherwise a new one per redraw.
  // No viewBox: the text keeps its size and only the seekbar stretches.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="24" role="img" aria-label="${escapeXml(`${song} ${status}`.trim())}">
<style>
@font-face{font-family:Inter;src:url("data:font/woff2;base64,${INTER}") format("woff2")}
.b{display:flex;align-items:center;gap:10px;height:24px;font:13px/24px Inter,-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif;color:${c.text};white-space:nowrap}
.s{min-width:0;overflow:hidden;text-overflow:ellipsis}
.l{flex:1 0 40px;height:10px;position:relative;overflow:hidden}
/* .m holds the dot with a line on each side and slides as one piece: growing a width hops pixel by pixel */
.m{position:absolute;left:4px;right:4px;top:0;height:10px;transform:translateX(100%)}
.f,.u{position:absolute;top:4px;height:2px;width:200%;border-radius:1px}
.f{right:100%;background:${c.text}}
/* like Material 3: a gap between the dot and the unplayed part */
.u{left:8px;background:${c.line}}
.w{position:absolute;right:100%;top:0;display:block}
.k{position:absolute;left:-4px;top:1px;width:8px;height:8px;border-radius:50%;background:${c.text}}
.t{color:${c.dim};font-size:12px;flex:none}
.d .f,.d .k{background:${c.dim}}
/* phones: leave the room to the song name */
@media (max-width:480px){.o{display:none}}
${playing ? `@keyframes p{from{transform:translateX(0)}to{transform:translateX(100%)}}
.m{animation:p ${SONG_SECONDS}s linear -${start}s infinite;animation-delay:random(-${latest}s,0s)}
@keyframes w{to{transform:translateX(${WAVE}px)}}
.w path{animation:w ${FLOW}s linear infinite}
` : ""}</style>
<foreignObject width="100%" height="24"><div xmlns="http://www.w3.org/1999/xhtml" class="b${playing ? "" : " d"}"><svg xmlns="http://www.w3.org/2000/svg" width="11" height="12" style="flex:none"><path d="M1.5 1.5 9.5 6l-8 4.5z" fill="none" stroke="${c.text}" stroke-width="1.5" stroke-linejoin="round"/></svg><span class="s">${escapeXml(song)}</span><div class="l"><div class="m">${playing ? squiggle(c.text) : '<div class="f"></div>'}<div class="k"></div><div class="u"></div></div></div><span class="t">${status.replace(" on last.fm", '<span class="o"> on last.fm</span>')}</span></div></foreignObject>
</svg>`;
}

// node now-playing.mjs <output folder>
// Exits with 3 when nothing has played for a while, so the refresh loop can stop.
const QUIET_AFTER = 15 * 60000;
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = process.argv[2] ?? "out";
  const res = await fetch(SOURCE, { signal: AbortSignal.timeout(20000) }).catch(() => null);
  const track = res?.ok ? parseTrack(await res.text()) : null;
  if (track) {
    mkdirSync(out, { recursive: true });
    for (const theme of Object.keys(THEMES)) writeFileSync(`${out}/${theme}.svg`, render(track, theme));
    console.log(`${track.artist} - ${track.title}, ${track.playing ? "playing now" : "played earlier"}`);
    if (!track.playing && !(Date.now() - track.playedAt < QUIET_AFTER)) process.exitCode = 3;
  } else {
    console.log("::warning::couldn't read last.fm, keeping the old bar");
    process.exitCode = 3;
  }
}
