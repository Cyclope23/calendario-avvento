/**
 * Punto d'ingresso: collega Model, View e Controller.
 * Funziona con qualsiasi canvas, quindi sia dentro React sia in una pagina HTML semplice.
 */
import { GameController } from './controller';
import { GameModel } from './model';
import { Renderer } from './renderer';
import type { FaceSource } from './sprites';

export { GameController } from './controller';
export { GameModel } from './model';
export { Renderer } from './renderer';
export type { FaceSource } from './sprites';

export interface RosterEntry {
  name: string;
  face?: FaceSource | null;
}

export interface GameHandle {
  model: GameModel;
  view: Renderer;
  controller: GameController;
  destroy(): void;
}

export function createGame(canvas: HTMLCanvasElement, roster: RosterEntry[]): GameHandle {
  const model = new GameModel(roster.map((r) => r.name));
  const view = new Renderer(canvas);
  view.setFaces(roster.map((r) => r.face ?? null));
  const controller = new GameController(model, view, canvas);
  controller.start();
  return { model, view, controller, destroy: () => controller.destroy() };
}

/** Carica una foto (URL o blob URL) e la prepara come volto di un professore. */
export function loadFace(url: string): Promise<FaceSource> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ image: img, width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error('Immagine non caricabile'));
    img.src = url;
  });
}

/** Nomi di esempio usati finché non si caricano le foto vere. */
export const DEFAULT_NAMES = ['Prof. Bianchi', 'Prof. Verdi', 'Prof. Rossi', 'Prof. Neri', 'Prof. Conti', 'Prof. Gallo'];
