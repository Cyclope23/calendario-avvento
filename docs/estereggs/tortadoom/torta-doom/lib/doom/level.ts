/**
 * MODEL — il livello.
 *   #  muro      .  pavimento      P  partenza del giocatore      E  possibile posizione di un professore
 * Tipi di muro nel grid: 1 = armadietti (bordo), 2 = parete d'aula, 3 = bacheca.
 */
export const LEVEL_ROWS: string[] = [
  '########################',
  '#P.....#.......#......E#',
  '#......#...E...#.......#',
  '#..............#..###..#',
  '#......#.......#..#E#..#',
  '###.####.......#..#.#..#',
  '#......#...##.....#.#..#',
  '#......#...#E.....#.#..#',
  '#...E..................#',
  '#......#########.###...#',
  '#......#.......#.......#',
  '####.###...E...#...E...#',
  '#..............#.......#',
  '#..##..##..##.....#....#',
  '#..#E..#E..#E.....#....#',
  '#.................#...E#',
  '#......................#',
  '########################',
];

export interface Point {
  x: number;
  y: number;
}

export interface Level {
  grid: number[][];
  width: number;
  height: number;
  start: Point;
  spawns: Point[];
}

export function parseLevel(rows: string[]): Level {
  const height = rows.length;
  const width = rows[0].length;
  const grid: number[][] = [];
  const spawns: Point[] = [];
  let start: Point = { x: 1.5, y: 1.5 };

  for (let y = 0; y < height; y++) {
    if (rows[y].length !== width) {
      throw new Error(`Livello non valido: la riga ${y} ha ${rows[y].length} colonne invece di ${width}`);
    }
    const row: number[] = [];
    for (let x = 0; x < width; x++) {
      const ch = rows[y][x];
      if (ch === '#') {
        const border = x === 0 || y === 0 || x === width - 1 || y === height - 1;
        row.push(border ? 1 : (x * 7 + y * 13) % 9 === 0 ? 3 : 2);
      } else {
        row.push(0);
        if (ch === 'P') start = { x: x + 0.5, y: y + 0.5 };
        if (ch === 'E') spawns.push({ x: x + 0.5, y: y + 0.5 });
      }
    }
    grid.push(row);
  }
  return { grid, width, height, start, spawns };
}
