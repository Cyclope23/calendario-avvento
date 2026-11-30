/**
 * Versione "un solo file": stesso Model/View/Controller del progetto Next.js,
 * con il guscio React sostituito da poche righe di DOM.
 */
import { DEFAULT_NAMES, GameHandle, createGame, loadFace } from '../lib/doom';

interface Prof {
  id: number;
  name: string;
  url?: string;
}

const MAX_PROFS = 12;
let nextId = 1;
const defaults = (): Prof[] => DEFAULT_NAMES.map((name) => ({ id: nextId++, name }));

const canvas = document.getElementById('game') as HTMLCanvasElement;
const rosterEl = document.getElementById('roster') as HTMLUListElement;
const filesEl = document.getElementById('faces') as HTMLInputElement;
const muteEl = document.getElementById('mute') as HTMLButtonElement;

let roster: Prof[] = defaults();
let handle: GameHandle | null = null;
let muted = false;
let generation = 0;

function nameFromFile(file: string): string {
  const base = file.replace(/\.[^.]+$/, '').replace(/[_\-.]+/g, ' ').trim();
  return base.replace(/\b\p{L}/gu, (c) => c.toUpperCase()) || 'Professore';
}

async function restart(): Promise<void> {
  const gen = ++generation;
  handle?.destroy();
  handle = null;
  const faces = await Promise.all(roster.map((p) => (p.url ? loadFace(p.url).catch(() => null) : Promise.resolve(null))));
  if (gen !== generation) return;
  handle = createGame(
    canvas,
    roster.map((p, i) => ({ name: p.name, face: faces[i] })),
  );
  handle.controller.sfx.muted = muted;
  (window as unknown as { __game?: GameHandle }).__game = handle; // comodo per i test
}

function renderRoster(): void {
  rosterEl.textContent = '';
  for (const p of roster) {
    const li = document.createElement('li');
    if (p.url) {
      const img = document.createElement('img');
      img.src = p.url;
      img.alt = '';
      li.append(img);
    } else {
      const ph = document.createElement('span');
      ph.className = 'ph';
      li.append(ph);
    }
    const input = document.createElement('input');
    input.value = p.name;
    input.setAttribute('aria-label', `Nome di ${p.name}`);
    input.addEventListener('blur', () => {
      const clean = input.value.trim() || 'Professore';
      if (clean !== p.name) {
        p.name = clean;
        void restart();
      }
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') input.blur();
    });
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'ghost';
    del.textContent = '✕';
    del.setAttribute('aria-label', `Rimuovi ${p.name}`);
    del.addEventListener('click', () => {
      if (p.url) URL.revokeObjectURL(p.url);
      roster = roster.filter((r) => r.id !== p.id);
      if (roster.length === 0) roster = defaults();
      renderRoster();
      void restart();
    });
    li.append(input, del);
    rosterEl.append(li);
  }
}

filesEl.addEventListener('change', () => {
  const files = Array.from(filesEl.files ?? []).filter((f) => f.type.startsWith('image/'));
  if (files.length === 0) return;
  const added: Prof[] = files.map((f) => ({ id: nextId++, name: nameFromFile(f.name), url: URL.createObjectURL(f) }));
  const base = roster.every((p) => !p.url) ? [] : roster;
  roster = [...base, ...added].slice(0, MAX_PROFS);
  filesEl.value = '';
  renderRoster();
  void restart();
});

muteEl.addEventListener('click', () => {
  muted = handle ? handle.controller.toggleMute() : !muted;
  muteEl.textContent = muted ? 'Audio spento' : 'Audio acceso';
});

// pulsanti a schermo per i telefoni
document.querySelectorAll<HTMLButtonElement>('[data-hold]').forEach((btn) => {
  const [key, val] = (btn.dataset.hold ?? '').split(':');
  const set = (on: boolean) => {
    const c = handle?.controller;
    if (!c) return;
    (c.virtual as unknown as Record<string, number | boolean>)[key] = key === 'fire' ? on : on ? Number(val) : 0;
  };
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const c = handle?.controller;
    if (c && c.model.status !== 'playing') c.startOrRestart();
    c?.sfx.resume();
    set(true);
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, () => set(false));
});

renderRoster();
void restart();
