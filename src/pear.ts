import type { Connection, Field } from "./settings";

export type Song = {
  id: string;
  title: string;
  altTitle: string;
  artist: string;
  album: string;
  cover: string;
  duration: number;
  views: number;
  date: string;
  type: string;
  tags: string[];
  // Not pushed by Pear: requested on track change, and only when shown.
  like?: string;
  next?: string;
};

export type Player = {
  song: Song | null;
  isPlaying: boolean;
  position: number;
  volume: number;
  muted: boolean;
  repeat: string;
  shuffle: boolean;
};

// Everything Pear sends is untrusted, so each value is checked before use.
type Json = Record<string, unknown>;

const NO_PLAYER: Player = {
  song: null,
  isPlaying: false,
  position: 0,
  volume: 100,
  muted: false,
  repeat: "NONE",
  shuffle: false,
};
const MIN_RETRY_MS = 1_000;
const MAX_RETRY_MS = 15_000;
const REQUEST_TIMEOUT_MS = 10_000;
const UNAUTHORIZED = 1008;

/** Asks Pear for a token. Pending until the user answers Pear's dialog. */
export async function requestToken(host: string, port: string): Promise<string> {
  // Pear gives any website a token for an already approved id, so ids must be unguessable.
  const id = `bee-player-${crypto.randomUUID()}`;
  const response = await fetch(`http://${host}:${port}/auth/${id}`, {
    method: "POST",
  }).catch(() => {
    throw new Error("Could not reach Pear. Is the API Server plugin running?");
  });
  if (response.status === 403) throw new Error("The request was denied in Pear.");

  const body = await response.json().catch(() => null);
  if (typeof body?.accessToken !== "string") {
    throw new Error("Unexpected response. Is this Pear's address?");
  }
  return body.accessToken;
}

/**
 * Reports the player on every change that `show` needs, or null when Pear is
 * unreachable. Reconnects until the returned function is called or Pear
 * rejects the token.
 */
export function connect(
  { host, port, token }: Connection,
  show: Field[],
  onPlayer: (player: Player | null) => void,
): () => void {
  const api = `${host}:${port}/api/v1`;
  const showsPosition = show.includes("time") || show.includes("progress");
  let player = NO_PLAYER;
  let socket: WebSocket;
  let requests = new AbortController();
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let retryMs = MIN_RETRY_MS;

  function update(changes: Partial<Player>) {
    player = { ...player, ...changes };
    onPlayer(player);
  }

  function open() {
    player = NO_PLAYER;
    socket = new WebSocket(`ws://${api}/ws?token=${encodeURIComponent(token)}`);
    socket.onmessage = ({ data }) => {
      const message = parse(data);
      if (!message) return;
      if (message.type === "PLAYER_INFO") retryMs = MIN_RETRY_MS;

      const changes = readPlayer(message);
      if (message.type === "POSITION_CHANGED") {
        // Sent often: update at most once per second of playback.
        if (!showsPosition || changes.position === player.position) return;
      }
      update(changes);
      if (changes.song) requestExtras();
    };
    socket.onclose = ({ code }) => {
      requests.abort();
      onPlayer(null);
      if (code === UNAUTHORIZED) return;
      retryTimer = setTimeout(open, retryMs);
      retryMs = Math.min(retryMs * 2, MAX_RETRY_MS);
    };
  }

  function requestExtras() {
    requests.abort();
    requests = new AbortController();
    const { signal } = requests;

    async function request(field: Field, path: string, onBody: (body: Json) => void) {
      if (!show.includes(field)) return;
      try {
        const response = await fetch(`http://${api}/${path}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]),
        });
        if (response.status !== 200) return;
        const body = await response.json();
        if (!signal.aborted) onBody(body);
      } catch {
        // Extras are optional: without an answer they are simply not shown.
      }
    }
    const updateSong = (changes: Partial<Song>) =>
      player.song && update({ song: { ...player.song, ...changes } });

    request("like", "like-state", (body) => updateSong({ like: text(body.state) }));
    request("next", "queue/next", (body) => updateSong({ next: text(body.title) }));
    // Pear doesn't push the initial shuffle state.
    request("shuffle", "shuffle", (body) => update({ shuffle: body.state === true }));
  }

  open();

  return () => {
    clearTimeout(retryTimer);
    requests.abort();
    socket.onmessage = socket.onclose = null;
    socket.close();
  };
}

const text = (value: unknown) => (typeof value === "string" ? value : "");
const number = (value: unknown) => (Number.isFinite(value) ? (value as number) : 0);

function parse(data: string): Json | null {
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}

/** Reads the parts of the player that a message contains. */
function readPlayer(message: Json): Partial<Player> {
  const player: Partial<Player> = {};
  if (message.song) {
    const song = message.song as Json;
    player.song = readSong(song);
    player.isPlaying = !song.isPaused;
  }
  if ("isPlaying" in message) player.isPlaying = message.isPlaying === true;
  if ("position" in message) player.position = Math.floor(number(message.position));
  if ("volume" in message) player.volume = Math.round(number(message.volume));
  if ("muted" in message) player.muted = message.muted === true;
  if ("repeat" in message) player.repeat = text(message.repeat);
  if ("shuffle" in message) player.shuffle = message.shuffle === true;
  return player;
}

function readSong(song: Json): Song {
  const cover = text(song.imageSrc);
  return {
    id: text(song.videoId),
    title: text(song.title),
    altTitle: text(song.alternativeTitle),
    artist: text(song.artist),
    album: text(song.album),
    cover: cover.startsWith("https://") ? cover : "",
    duration: number(song.songDuration),
    views: number(song.views),
    date: text(song.uploadDate),
    type: text(song.mediaType),
    tags: Array.isArray(song.tags) ? song.tags.map(text) : [],
  };
}
