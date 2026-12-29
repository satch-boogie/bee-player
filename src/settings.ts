// Settings travel in the overlay URL's hash: OBS doesn't share storage with
// the user's browser, and the hash is never sent to the hosting server.
// The tables below drive the types, the validation and the settings form.

export const FIELDS = {
  cover: "Cover",
  title: "Title",
  artist: "Artist",
  album: "Album",
  time: "Time",
  progress: "Progress bar",
  next: "Next song",
  like: "Like status",
  volume: "Volume",
  repeat: "Repeat",
  shuffle: "Shuffle",
  views: "Views",
  date: "Upload date",
  type: "Media type",
  altTitle: "Alternative title",
  tags: "Tags",
};

export const CHOICES = {
  layout: { text: "Text only", card: "Card" },
  background: { dark: "Dark", none: "None" }, // Card only.
  rows: { one: "One row", two: "Two rows" },
  overflow: { scroll: "Scroll", cut: "Cut off with …" },
  change: {
    none: "None",
    fade: "Fade",
    up: "Slide up",
    left: "Slide left",
    zoom: "Zoom",
    flip: "Flip",
  },
  state: { none: "Hidden", icon: "Icon", bars: "Moving bars", label: "Label" },
  paused: { same: "No change", dim: "Dim", gray: "Grayscale", hide: "Hide" },
};

/** [min, max] in pixels, except coverSize: a percentage of the overlay height. */
export const RANGES = {
  width: [200, 800],
  size: [12, 48],
  progressHeight: [1, 8],
  coverSize: [40, 100],
};

export type Field = keyof typeof FIELDS;
export type Style = {
  [K in keyof typeof CHOICES]: keyof (typeof CHOICES)[K];
} & Record<keyof typeof RANGES, number> & { show: Field[] };
export type Connection = { host: string; port: string; token: string };

export const DEFAULT_STYLE: Style = {
  show: ["cover", "title", "artist", "time"],
  layout: "text",
  background: "dark",
  rows: "one",
  overflow: "scroll",
  change: "up",
  state: "icon",
  paused: "dim",
  width: 500,
  size: 20,
  progressHeight: 2,
  coverSize: 100,
};

/** Overlay height in multiples of the text size. */
export const HEIGHT = { one: 2, two: 3 };

const keys = <T extends object>(object: T) => Object.keys(object) as (keyof T)[];

export const isValidAddress = (host: string, port: string) =>
  /^[a-z0-9.-]+$/i.test(host) && /^\d+$/.test(port) && +port >= 1 && +port <= 65535;

function readStyle(params: URLSearchParams): Style {
  const style: Record<string, unknown> = { ...DEFAULT_STYLE };
  for (const key of keys(CHOICES)) {
    const value = params.get(key);
    if (value && Object.hasOwn(CHOICES[key], value)) style[key] = value;
  }
  for (const key of keys(RANGES)) {
    const value = params.get(key);
    const [min, max] = RANGES[key];
    if (value && Number.isFinite(+value)) style[key] = Math.min(max, Math.max(min, +value));
  }
  const show = params.get("show")?.split(",");
  if (show) style.show = keys(FIELDS).filter((field) => show.includes(field));
  return style as Style;
}

export function readSettings(hash: string): (Connection & { style: Style }) | null {
  const params = new URLSearchParams(hash.slice(1));
  const host = params.get("host") ?? "";
  const port = params.get("port") ?? "";
  const token = params.get("token") ?? "";
  if (!isValidAddress(host, port) || !token) return null;
  return { host, port, token, style: readStyle(params) };
}

export function overlayUrl({ host, port, token }: Connection, style: Style): string {
  const params = new URLSearchParams({ host, port, token });
  for (const key of keys(style)) {
    const value = String(style[key]);
    if (value !== String(DEFAULT_STYLE[key])) params.set(key, value);
  }
  const url = new URL("overlay.html", location.href);
  url.hash = params.toString();
  return url.href;
}
