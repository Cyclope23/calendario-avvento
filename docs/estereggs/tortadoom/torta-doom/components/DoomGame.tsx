'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_NAMES, GameHandle, createGame, loadFace } from '@/lib/doom';

interface Prof {
  id: number;
  name: string;
  url?: string;
}

const MAX_PROFS = 12;
let nextId = 1;

const defaults = (): Prof[] => DEFAULT_NAMES.map((name) => ({ id: nextId++, name }));

/** "mario_rossi.jpg" → "Mario Rossi" */
function nameFromFile(file: string): string {
  const base = file.replace(/\.[^.]+$/, '').replace(/[_\-.]+/g, ' ').trim();
  return base.replace(/\b\p{L}/gu, (c) => c.toUpperCase()) || 'Professore';
}

export default function DoomGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handleRef = useRef<GameHandle | null>(null);
  const [roster, setRoster] = useState<Prof[]>(defaults);
  const [muted, setMuted] = useState(false);

  const signature = roster.map((p) => `${p.id}|${p.name}|${p.url ?? ''}`).join('~');

  // Ricrea la partita quando cambia il roster (foto o nomi).
  useEffect(() => {
    let cancelled = false;
    let handle: GameHandle | null = null;
    (async () => {
      const faces = await Promise.all(roster.map((p) => (p.url ? loadFace(p.url).catch(() => null) : Promise.resolve(null))));
      const canvas = canvasRef.current;
      if (cancelled || !canvas) return;
      handle = createGame(
        canvas,
        roster.map((p, i) => ({ name: p.name, face: faces[i] })),
      );
      handle.controller.sfx.muted = muted;
      handleRef.current = handle;
    })();
    return () => {
      cancelled = true;
      handle?.destroy();
      handleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  const onFiles = useCallback((files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: Prof[] = Array.from(files)
      .filter((f) => f.type.startsWith('image/'))
      .map((f) => ({ id: nextId++, name: nameFromFile(f.name), url: URL.createObjectURL(f) }));
    if (added.length === 0) return;
    setRoster((cur) => {
      const base = cur.every((p) => !p.url) ? [] : cur;
      return [...base, ...added].slice(0, MAX_PROFS);
    });
  }, []);

  const rename = (id: number, name: string) => {
    const clean = name.trim() || 'Professore';
    setRoster((cur) => cur.map((p) => (p.id === id && p.name !== clean ? { ...p, name: clean } : p)));
  };

  const remove = (id: number) => {
    setRoster((cur) => {
      const gone = cur.find((p) => p.id === id);
      if (gone?.url) URL.revokeObjectURL(gone.url);
      const next = cur.filter((p) => p.id !== id);
      return next.length > 0 ? next : defaults();
    });
  };

  const hold = (patch: Partial<{ forward: number; strafe: number; turn: number; fire: boolean }>) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      handleRef.current?.controller.sfx.resume();
      const c = handleRef.current?.controller;
      if (c && c.model.status !== 'playing') c.startOrRestart();
      if (c) Object.assign(c.virtual, patch);
    },
    onPointerUp: () => release(patch),
    onPointerLeave: () => release(patch),
    onPointerCancel: () => release(patch),
  });
  const release = (patch: Record<string, unknown>) => {
    const c = handleRef.current?.controller;
    if (!c) return;
    for (const k of Object.keys(patch)) (c.virtual as unknown as Record<string, unknown>)[k] = k === 'fire' ? false : 0;
  };

  return (
    <section className="game-layout" aria-label="Gioco">
      <div className="stage">
        <canvas ref={canvasRef} className="screen" tabIndex={0} aria-label="Schermo di gioco: lancia torte ai professori" />
        <div className="touchpad" aria-hidden="true">
          <div className="dpad">
            <button {...hold({ forward: 1 })}>▲</button>
            <button {...hold({ turn: -1 })}>◀</button>
            <button {...hold({ turn: 1 })}>▶</button>
            <button {...hold({ forward: -1 })}>▼</button>
          </div>
          <button className="throw" {...hold({ fire: true })}>
            Lancia
          </button>
        </div>
        <div className="bar">
          <span>WASD / frecce: muovi · mouse o ←→: gira · SPAZIO o click: lancia · M: mappa</span>
          <button
            type="button"
            className="ghost"
            onClick={() => {
              const c = handleRef.current?.controller;
              if (c) setMuted(c.toggleMute());
              else setMuted((m) => !m);
            }}
          >
            {muted ? 'Audio spento' : 'Audio acceso'}
          </button>
        </div>
      </div>

      <aside className="side">
        <h2>Professori</h2>
        <p className="hint">Carica una foto per ogni professore: diventa il volto del nemico. Il nome si prende dal nome del file e si può cambiare.</p>
        <label className="upload" htmlFor="faces">
          Carica foto…
        </label>
        <input id="faces" type="file" accept="image/*" multiple onChange={(e) => onFiles(e.target.files)} />
        <ul className="roster">
          {roster.map((p) => (
            <li key={`${p.id}-${p.url ?? 'x'}`}>
              {p.url ? <img src={p.url} alt="" /> : <span className="ph" aria-hidden="true" />}
              <input
                aria-label={`Nome di ${p.name}`}
                defaultValue={p.name}
                onBlur={(e) => rename(p.id, e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              />
              <button type="button" className="ghost" onClick={() => remove(p.id)} aria-label={`Rimuovi ${p.name}`}>
                ✕
              </button>
            </li>
          ))}
        </ul>
        <p className="hint">Fino a {MAX_PROFS} professori. Ogni modifica riavvia la partita.</p>
      </aside>
    </section>
  );
}
