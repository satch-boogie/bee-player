import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import type { Player, Song } from "./pear";
import { type Field, HEIGHT, type Style } from "./settings";

const PAUSED = {
  same: "",
  dim: "opacity-50",
  gray: "grayscale",
  hide: "opacity-0 delay-500", // The delay skips brief pauses, such as between tracks.
};
const MEDIA_TYPES: Record<string, string> = {
  AUDIO: "Song",
  ORIGINAL_MUSIC_VIDEO: "Music video",
  USER_GENERATED_CONTENT: "User upload",
  PODCAST_EPISODE: "Podcast",
  OTHER_VIDEO: "Video",
};
const SCROLL_PX_PER_SECOND = 40;

/** The overlay itself. All sizes are in em, so they follow the text size. */
export function NowPlaying({ player, style }: { player: Player; style: Style }) {
  const { song, isPlaying, position } = player;
  if (!song) return null;

  const hasBackground = style.layout === "card" && style.background === "dark";
  const shows = (field: Field) => style.show.includes(field);

  return (
    <div
      className="@container max-w-full text-white"
      style={{ width: style.width, fontSize: style.size }}
    >
      <div
        className={`relative flex items-center gap-[0.6em] overflow-hidden leading-tight transition duration-300 ${
          hasBackground ? "rounded-lg bg-zinc-900/85 pr-[0.6em]" : "text-outline"
        } ${isPlaying ? "" : PAUSED[style.paused]}`}
        style={{ height: `${HEIGHT[style.rows]}em` }}
      >
        <TrackChange song={song} style={style} isPlaying={isPlaying} />

        <PlayState kind={style.state} isPlaying={isPlaying} />

        {shows("time") && (
          <span className="shrink-0 text-[0.8em] tabular-nums opacity-70 @max-[14em]:hidden">
            {formatTime(position)} / {formatTime(song.duration)}
          </span>
        )}

        <div className="flex shrink-0 items-center gap-[0.4em] text-[0.8em] empty:hidden @max-[18em]:hidden">
          {shows("like") && song.like === "LIKE" && <Icon name="like" />}
          {shows("like") && song.like === "DISLIKE" && <Icon name="like" className="rotate-180" />}
          {shows("shuffle") && player.shuffle && <Icon name="shuffle" />}
          {shows("repeat") && player.repeat === "ALL" && <Icon name="repeat" />}
          {shows("repeat") && player.repeat === "ONE" && <Icon name="repeatOne" />}
          {shows("volume") && <Icon name={player.muted ? "muted" : "volume"} />}
          {shows("volume") && !player.muted && <span>{player.volume}%</span>}
        </div>

        {shows("progress") && song.duration > 0 && (
          <div
            className="absolute inset-x-0 bottom-0 origin-left bg-amber-400"
            style={{
              height: style.progressHeight,
              transform: `scaleX(${Math.min(1, position / song.duration)})`,
            }}
          />
        )}
      </div>
    </div>
  );
}

type TrackProps = { song: Song; style: Style; isPlaying: boolean };

/** Keeps the previous song around until its exit animation ends. */
function TrackChange({ song, style, isPlaying }: TrackProps) {
  const [current, setCurrent] = useState(song);
  const [leaving, setLeaving] = useState<Song | null>(null);
  const isAnimated = style.change !== "none";

  if (song !== current) {
    setCurrent(song);
    if (song.id !== current.id) setLeaving(isAnimated ? current : null);
  }

  return (
    <div className="relative h-full min-w-0 grow overflow-hidden perspective-normal" data-change={style.change}>
      {leaving && (
        <div
          key={leaving.id}
          className="track-leave absolute inset-0"
          onAnimationEnd={() => setLeaving(null)}
        >
          <Track song={leaving} style={style} isPlaying={isPlaying} />
        </div>
      )}
      <div key={song.id} className={`h-full ${isAnimated ? "track-enter" : ""}`}>
        <Track song={song} style={style} isPlaying={isPlaying} />
      </div>
    </div>
  );
}

function Track({ song, style, isPlaying }: TrackProps) {
  const isCard = style.layout === "card";
  const title = style.show.includes("title") && song.title;
  const details = songDetails(song, style.show).join(" · ");
  const hasBackground = style.background === "dark";
  const coverSize = (HEIGHT[style.rows] * style.coverSize) / 100;
  const coverMargin = (HEIGHT[style.rows] - coverSize) / 2;
  const line = { scrolls: style.overflow === "scroll", isPlaying };

  return (
    <div className="flex h-full items-center gap-[0.6em]">
      {isCard && style.show.includes("cover") && song.cover ? (
        <img
          src={song.cover}
          alt=""
          className={`shrink-0 object-cover @max-[10em]:hidden ${
            hasBackground && coverMargin === 0 ? "" : "rounded-lg"
          }`}
          style={{
            width: `${coverSize}em`,
            height: `${coverSize}em`,
            marginLeft: hasBackground ? `${coverMargin}em` : 0,
          }}
        />
      ) : (
        isCard && hasBackground && <span />
      )}
      <div className="min-w-0">
        {style.rows === "one" ? (
          <Line {...line}>
            {title && <span className="font-semibold">{title}</span>}
            {title && details && " – "}
            <span className="opacity-70">{details}</span>
          </Line>
        ) : (
          <>
            {title && (
              <Line {...line}>
                <span className="font-semibold">{title}</span>
              </Line>
            )}
            {details && (
              <Line {...line}>
                <span className="text-[0.85em] opacity-70">{details}</span>
              </Line>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function songDetails(song: Song, show: Field[]): string[] {
  const date = new Date(song.date);
  const details: Partial<Record<Field, string | false>> = {
    artist: song.artist,
    album: song.album,
    altTitle: song.altTitle !== song.title && song.altTitle,
    type: MEDIA_TYPES[song.type],
    views:
      song.views > 0 &&
      `${song.views.toLocaleString("en", { notation: "compact" })} views`,
    date: !isNaN(+date) && date.toLocaleDateString("en", { dateStyle: "medium" }),
    tags: song.tags.slice(0, 3).join(", "),
    next: song.next && `Next: ${song.next}`,
  };
  return Object.entries(details).flatMap(([field, value]) =>
    value && show.includes(field as Field) ? [value] : [],
  );
}

/** One line of text that is cut off or scrolls back and forth when too long. */
function Line(props: { scrolls: boolean; isPlaying: boolean; children: ReactNode }) {
  const { scrolls, isPlaying, children } = props;
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(0);

  useLayoutEffect(() => {
    if (!scrolls) return;
    const observer = new ResizeObserver(() =>
      setOverflow(Math.max(0, inner.current!.offsetWidth - outer.current!.offsetWidth)),
    );
    observer.observe(outer.current!);
    observer.observe(inner.current!);
    return () => observer.disconnect();
  }, [scrolls]);

  if (!scrolls) return <div className="truncate">{children}</div>;

  return (
    <div ref={outer} className="overflow-hidden">
      <div
        ref={inner}
        className={`w-max whitespace-nowrap ${overflow ? "line-scroll" : ""}`}
        style={{
          "--overflow": `${-overflow}px`,
          animationDuration: `${3 + overflow / SCROLL_PX_PER_SECOND}s`,
          animationPlayState: isPlaying ? "running" : "paused",
        }}
      >
        {children}
      </div>
    </div>
  );
}

function PlayState({ kind, isPlaying }: { kind: Style["state"]; isPlaying: boolean }) {
  if (kind === "none") return null;
  return (
    <div className="shrink-0 text-[0.8em] text-amber-400">
      {kind === "icon" && <Icon name={isPlaying ? "play" : "pause"} />}
      {kind === "label" && (isPlaying ? "Playing" : "Paused")}
      {kind === "bars" && (
        <div className={`bars ${isPlaying ? "bars-moving" : ""}`}>
          <span />
          <span />
          <span />
        </div>
      )}
    </div>
  );
}

const SPEAKER = "M3 9v6h4l5 5V4L7 9z";
const REPEAT = "M7 7h10v3l4-4-4-4v3H5v6h2zM17 17H7v-3l-4 4 4 4v-3h12v-6h-2z";
const ICONS = {
  play: "M8 5v14l11-7z",
  pause: "M6 5h4v14H6zM14 5h4v14h-4z",
  volume: `${SPEAKER}M14 8v8a4.5 4.5 0 0 0 0-8z`,
  muted: `${SPEAKER}M15 9.4 16.4 8l2.6 2.6L21.6 8 23 9.4 20.4 12l2.6 2.6-1.4 1.4-2.6-2.6-2.6 2.6-1.4-1.4 2.6-2.6z`,
  repeat: REPEAT,
  repeatOne: `${REPEAT}M13 15V9h-1l-2 1v1h1.5v4z`,
  shuffle:
    "M10.6 9.2 5.4 4 4 5.4l5.2 5.2zM14.5 4l2 2L4 18.6 5.4 20 18 7.5l2 2V4zM14.8 13.4l-1.4 1.4 3.1 3.1-2 2.1H20v-5.5l-2 2z",
  like: "M1 21h4V9H1zM23 10a2 2 0 0 0-2-2h-6.3l1-4.6v-.3c0-.4-.2-.8-.5-1.1L14.2 1 7.6 7.6C7.2 8 7 8.5 7 9v10a2 2 0 0 0 2 2h9c.8 0 1.5-.5 1.8-1.2l3-7.1c.1-.2.2-.4.2-.7z",
};

function Icon({ name, className = "" }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`size-[1.2em] fill-current ${className}`} aria-hidden>
      <path d={ICONS[name]} />
    </svg>
  );
}

function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const padded = (value: number) => String(Math.floor(value)).padStart(2, "0");
  return minutes < 60
    ? `${minutes}:${padded(seconds % 60)}`
    : `${Math.floor(minutes / 60)}:${padded(minutes % 60)}:${padded(seconds % 60)}`;
}
