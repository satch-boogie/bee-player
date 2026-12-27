import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { NowPlaying } from "./now-playing";
import { connect, type Player } from "./pear";
import { readSettings } from "./settings";
import "./styles.css";

const settings = readSettings(location.hash);

function Overlay() {
  const [player, setPlayer] = useState<Player | null>(null);

  useEffect(() => {
    if (settings) return connect(settings, settings.style.show, setPlayer);
  }, []);

  return settings && player && <NowPlaying player={player} style={settings.style} />;
}

// Changing only the hash of a URL doesn't reload the page by itself.
window.addEventListener("hashchange", () => location.reload());

createRoot(document.getElementById("root")!).render(<Overlay />);
