import { type ReactNode, type SubmitEvent, useState } from "react";
import { createRoot } from "react-dom/client";
import { NowPlaying } from "./now-playing";
import { type Player, requestToken } from "./pear";
import {
  CHOICES,
  DEFAULT_STYLE,
  type Field,
  FIELDS,
  HEIGHT,
  isValidAddress,
  overlayUrl,
  RANGES,
  readSettings,
  type Style,
} from "./settings";
import "./styles.css";

const DEMO_SONG = {
  id: "1",
  title: "Flight of the Bumblebee",
  altTitle: "Полёт шмеля",
  artist: "Nikolai Rimsky-Korsakov",
  album: "The Tale of Tsar Saltan",
  cover: "./favicon.svg",
  duration: 214,
  views: 1_234_567,
  date: "2020-05-01",
  type: "AUDIO",
  tags: ["classical", "orchestra"],
  like: "LIKE",
  next: "Clair de Lune",
};
const DEMO: Player = {
  song: DEMO_SONG,
  isPlaying: true,
  position: 83,
  volume: 60,
  muted: false,
  repeat: "ALL",
  shuffle: true,
};
const DEMO_NEXT = {
  ...DEMO_SONG,
  id: "2",
  title: "Clair de Lune",
  altTitle: "",
  artist: "Claude Debussy",
  album: "Suite bergamasque",
  next: "Flight of the Bumblebee",
};

const inputStyle = "w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2";
const buttonStyle =
  "cursor-pointer rounded-md bg-amber-400 px-4 py-2 font-medium text-zinc-950 disabled:cursor-default disabled:opacity-50";
const quietButtonStyle =
  "cursor-pointer rounded-md border border-zinc-700 px-3 py-1.5 hover:bg-zinc-800";

function Config() {
  const [host, setHost] = useState("127.0.0.1");
  const [port, setPort] = useState("26538");
  const [token, setToken] = useState("");
  const [style, setStyle] = useState(DEFAULT_STYLE);
  const [generatedUrl, setGeneratedUrl] = useState("");
  const [demo, setDemo] = useState(DEMO);
  const [status, setStatus] = useState("");
  const [isWaiting, setIsWaiting] = useState(false);

  const url = token && overlayUrl({ host, port, token }, style);
  const isOutdated = generatedUrl !== "" && generatedUrl !== url;
  const fields = (Object.keys(FIELDS) as Field[]).filter(
    (field) => field !== "cover" || style.layout === "card",
  );

  function change(changes: Partial<Style>) {
    setStyle({ ...style, ...changes });
    setStatus("");
    if (changes.change) changeDemoSong();
  }

  function toggle(field: Field) {
    change({
      show: style.show.includes(field)
        ? style.show.filter((other) => other !== field)
        : (Object.keys(FIELDS) as Field[]).filter(
            (other) => other === field || style.show.includes(other),
          ),
    });
  }

  function changeDemoSong() {
    setDemo((demo) => ({ ...demo, song: demo.song === DEMO_SONG ? DEMO_NEXT : DEMO_SONG }));
  }

  async function authorize(event: SubmitEvent) {
    event.preventDefault();
    if (!isValidAddress(host, port)) {
      setStatus("Enter a hostname without http://, and a port from 1 to 65535.");
      return;
    }
    setIsWaiting(true);
    setStatus("Waiting for Pear. Click Allow in its dialog.");
    try {
      setToken(await requestToken(host, port));
      setStatus("");
    } catch (error) {
      setStatus((error as Error).message);
    } finally {
      setIsWaiting(false);
    }
  }

  function load(overlay: string) {
    const settings = readSettings(URL.parse(overlay)?.hash ?? "");
    if (!settings) {
      setStatus("That is not a bee-player overlay URL.");
      return;
    }
    setHost(settings.host);
    setPort(settings.port);
    setToken(settings.token);
    setStyle(settings.style);
    setGeneratedUrl(overlayUrl(settings, settings.style));
    setStatus("");
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setStatus("Copied.");
    } catch {
      setStatus("The browser blocked copying. Allow clipboard access and try again.");
    }
  }

  const header = (
    <header>
      <h1 className="text-2xl font-semibold">bee-player</h1>
      <p className="text-zinc-400">A song overlay for OBS, powered by Pear Desktop.</p>
    </header>
  );

  if (!token) {
    return (
      <main className="mx-auto flex max-w-xl flex-col gap-8 p-8">
        {header}
        <Section title="Connect to Pear">
          <p className="text-zinc-400">
            Enable the API Server plugin in Pear, then connect and click Allow in Pear's dialog. If
            Pear shows 0.0.0.0 as its hostname, use 127.0.0.1 here.
          </p>
          <form onSubmit={authorize} className="flex items-end gap-4">
            <label className="grow">
              Hostname
              <input
                className={inputStyle}
                value={host}
                disabled={isWaiting}
                onChange={(event) => setHost(event.target.value.trim())}
              />
            </label>
            <label className="w-24">
              Port
              <input
                className={inputStyle}
                inputMode="numeric"
                value={port}
                disabled={isWaiting}
                onChange={(event) => setPort(event.target.value.trim())}
              />
            </label>
            <button className={buttonStyle} disabled={isWaiting}>
              Connect
            </button>
          </form>
        </Section>
        <Section title="Or edit an existing overlay">
          <input
            className={inputStyle}
            type="password"
            autoComplete="off"
            aria-label="Existing overlay URL"
            placeholder="Paste its URL"
            value=""
            disabled={isWaiting}
            onChange={(event) => load(event.target.value)}
          />
        </Section>
        <p role="status">{status}</p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-8 px-8 pt-8">
      {header}
      <p className="flex items-center gap-3 text-zinc-400">
        Using Pear at {host}:{port}
        <button className={quietButtonStyle} onClick={() => setToken("")}>
          Change
        </button>
      </p>

      <section className="sticky top-0 z-10 flex flex-col gap-3 bg-zinc-950 py-4">
        <div
          className="max-w-full bg-black outline-1 outline-offset-4 outline-zinc-500 outline-dashed"
          style={{ width: style.width, height: style.size * HEIGHT[style.rows] }}
        >
          <NowPlaying player={demo} style={style} />
        </div>
        <div className="mt-2 flex items-center gap-2 text-sm">
          <button className={quietButtonStyle} onClick={changeDemoSong}>
            Change track
          </button>
          <button
            className={quietButtonStyle}
            onClick={() => setDemo({ ...demo, isPlaying: !demo.isPlaying })}
          >
            {demo.isPlaying ? "Pause" : "Play"}
          </button>
          <span className="text-zinc-400">Black is transparent in OBS.</span>
        </div>
      </section>

      <Section title="Layout">
        <Grid>
          <Choice name="layout" label="Layout" style={style} onChange={change} />
          {style.layout === "card" && (
            <Choice name="background" label="Background" style={style} onChange={change} />
          )}
          <Choice name="rows" label="Rows" style={style} onChange={change} />
          <Range name="size" label="Text size" style={style} onChange={change} />
          <Range name="width" label="Width" style={style} onChange={change} />
          <Choice name="overflow" label="Long text" style={style} onChange={change} />
        </Grid>
      </Section>

      <Section title="Show">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {fields.map((field) => (
            <label key={field} className="flex items-center gap-2">
              <input
                type="checkbox"
                className="accent-amber-400"
                checked={style.show.includes(field)}
                onChange={() => toggle(field)}
              />
              {FIELDS[field]}
            </label>
          ))}
        </div>
        <Grid>
          {style.layout === "card" && style.show.includes("cover") && (
            <Range name="coverSize" label="Cover size" unit="%" style={style} onChange={change} />
          )}
          {style.show.includes("progress") && (
            <Range
              name="progressHeight"
              label="Progress bar thickness"
              style={style}
              onChange={change}
            />
          )}
        </Grid>
      </Section>

      <Section title="Motion and play state">
        <Grid>
          <Choice name="change" label="Track change" style={style} onChange={change} />
          <Choice name="state" label="Play state" style={style} onChange={change} />
          <Choice name="paused" label="While paused" style={style} onChange={change} />
        </Grid>
      </Section>

      <footer className="sticky bottom-0 flex flex-col gap-2 border-t border-zinc-800 bg-zinc-950 py-4">
        <div className="flex gap-2">
          <input
            className={`${inputStyle} ${isOutdated ? "opacity-50" : ""}`}
            type="password"
            autoComplete="off"
            aria-label="Overlay URL"
            placeholder="Your overlay URL will appear here"
            readOnly
            value={generatedUrl}
          />
          {generatedUrl === url ? (
            <button className={buttonStyle} onClick={copy}>
              Copy
            </button>
          ) : (
            <button
              className={`${buttonStyle} whitespace-nowrap`}
              onClick={() => setGeneratedUrl(url)}
            >
              {isOutdated ? "Update URL" : "Generate URL"}
            </button>
          )}
        </div>
        <p role="status" className={isOutdated ? "text-amber-400" : ""}>
          {isOutdated
            ? "You have changes that are not in this URL. Update it, then paste it into OBS again."
            : status}
        </p>
        {generatedUrl && (
          <p className="text-sm text-zinc-400">
            Add it to OBS as a Browser source, {style.width} wide and{" "}
            {style.size * HEIGHT[style.rows]} high. Keep it private: it can control your player.
          </p>
        )}
      </footer>
    </main>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-medium">{title}</h2>
      {children}
    </section>
  );
}

function Grid({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 empty:hidden sm:grid-cols-3">{children}</div>;
}

type ControlProps<Name> = {
  name: Name;
  label: string;
  style: Style;
  onChange: (changes: Partial<Style>) => void;
};

function Choice({ name, label, style, onChange }: ControlProps<keyof typeof CHOICES>) {
  return (
    <label>
      {label}
      <div className="relative">
        <select
          className={`${inputStyle} appearance-none pr-10`}
          value={style[name]}
          onChange={(event) => onChange({ [name]: event.target.value })}
        >
          {Object.entries(CHOICES[name]).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
        <svg
          viewBox="0 0 24 24"
          className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 fill-none stroke-current stroke-2"
          aria-hidden
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </div>
    </label>
  );
}

function Range(props: ControlProps<keyof typeof RANGES> & { unit?: string }) {
  const { name, label, unit = "px", style, onChange } = props;
  const [min, max] = RANGES[name];
  return (
    <label>
      {label}: {style[name]}
      {unit}
      <input
        type="range"
        className="block h-10 w-full accent-amber-400"
        min={min}
        max={max}
        value={style[name]}
        onChange={(event) => onChange({ [name]: +event.target.value })}
      />
    </label>
  );
}

document.body.classList.add("bg-zinc-950", "text-zinc-100");

createRoot(document.getElementById("root")!).render(<Config />);
