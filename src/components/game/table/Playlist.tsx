/**
 * The playlist (owner, 2026-12-05: "a playlist section in the menu so you can toggle songs on and off or make a custom
 * order to play in"): what is playing, skip, shuffle or play in order, each Sector's song switched on or off, moved up
 * or down, or played now. Kept on this device.
 */
import { CARD_BY_ID } from "@/data/cards";
import { useEffect, useState } from "react";
import { nowPlaying, onNowPlaying, onPlaylist, playSong, playlist, setPlaylist, skipSong } from "./audio";
import { SONGS, songSeconds } from "./songs";

const sectorName = (n: number) => CARD_BY_ID[`ks-bs-${n}`]?.name ?? `Sector ${n}`;
const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}`;

/** The song playing in a match, kept up to date. */
export function useNowPlaying(): number | null {
  const [n, setN] = useState<number | null>(nowPlaying);
  useEffect(() => onNowPlaying(setN), []);
  return n;
}

export function PlaylistPanel({ onClose }: { onClose: () => void }) {
  const [p, setP] = useState(playlist);
  useEffect(() => onPlaylist(setP), []);
  const now = useNowPlaying();
  const move = (k: number, by: number) => {
    const order = [...p.order];
    const j = k + by;
    if (j < 0 || j >= order.length) return;
    [order[k], order[j]] = [order[j]!, order[k]!];
    setPlaylist({ order });
  };
  const toggle = (n: number) => setPlaylist({ off: p.off.includes(n) ? p.off.filter((x) => x !== n) : [...p.off, n] });
  const on = p.order.filter((n) => !p.off.includes(n)).length;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4" onClick={onClose} onContextMenu={(e) => (e.preventDefault(), onClose())}>
      <div className="nn-panel flex max-h-[86vh] w-full max-w-lg flex-col gap-3 p-4 text-[13px]" role="dialog" aria-label="Playlist" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="nn-plate nn-pixel !text-[11px] text-[#f3973a]">PLAYLIST</h2>
          <button type="button" className="nn-pixel !text-[9px] hover:text-[#f3973a]" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="flex items-center gap-2 border-2 border-[#f3973a]/60 bg-[#0f1730] p-2">
          <span className="flex-1 truncate">
            {now !== null ? (
              <>
                ♪ <b>{SONGS[now]?.name}</b> <span className="text-muted">· {sectorName(now)}</span>
              </>
            ) : (
              <span className="text-muted">Plays during a match (touch the page to start the sound)</span>
            )}
          </span>
          <button type="button" className="nn-btn !px-2 !py-1 !text-[9px]" onClick={skipSong} title="The next song">
            SKIP ▸
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className={`nn-btn flex-1 !py-1 !text-[9px] ${p.shuffle ? "!bg-[#8bd448] !text-[#06120d]" : ""}`} onClick={() => setPlaylist({ shuffle: true })}>
            SHUFFLE
          </button>
          <button type="button" className={`nn-btn flex-1 !py-1 !text-[9px] ${!p.shuffle ? "!bg-[#8bd448] !text-[#06120d]" : ""}`} onClick={() => setPlaylist({ shuffle: false })}>
            IN ORDER
          </button>
        </div>
        <div className="flex justify-between text-[11px] text-muted">
          <span>
            {on} of {p.order.length} on
          </span>
          <span className="flex gap-3">
            <button type="button" className="hover:text-[#f3973a]" onClick={() => setPlaylist({ off: [] })}>
              All on
            </button>
            <button type="button" className="hover:text-[#f3973a]" onClick={() => setPlaylist({ order: [...p.order].sort((x, y) => x - y) })}>
              Card order
            </button>
          </span>
        </div>
        <ol className="flex min-h-0 flex-col gap-1 overflow-y-auto pr-1">
          {p.order.map((n, k) => {
            const song = SONGS[n];
            if (!song) return null;
            const off = p.off.includes(n);
            return (
              <li key={n} className={`flex items-center gap-2 border px-2 py-1 ${now === n ? "border-[#8bd448] bg-[#8bd448]/10" : "border-line"} ${off ? "opacity-45" : ""}`}>
                <input type="checkbox" checked={!off} onChange={() => toggle(n)} className="accent-[#8bd448]" aria-label={`Play ${song.name}`} />
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => playSong(n)} title="Play this now">
                  <span className="block truncate font-semibold">{now === n ? "♪ " : ""}{song.name}</span>
                  <span className="block truncate text-[11px] text-muted">
                    {sectorName(n)} · {mmss(songSeconds(song))}
                  </span>
                </button>
                <button type="button" className="px-1 hover:text-[#f3973a] disabled:opacity-30" disabled={k === 0} onClick={() => move(k, -1)} aria-label="Up">
                  ▲
                </button>
                <button type="button" className="px-1 hover:text-[#f3973a] disabled:opacity-30" disabled={k === p.order.length - 1} onClick={() => move(k, 1)} aria-label="Down">
                  ▼
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
