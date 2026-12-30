// What Lab Mango wears in each header season (src/shared/season). One entry per SeasonId.
// A hat is drawn on the resting head and moved with it at run time; the shirt only changes colour.
//   node scripts/pixel-art/mango/build.mjs && node scripts/pixel-art/mango/avatar.mjs
const OUTLINE = '#4a2618';

// Every hat starts at x 6, y 0 and is 19 pixels wide, so its middle column (9) is the middle of the head (x 15).
// Row 6 rests on the forehead, just above the goggles. Nothing goes higher than row 0: a cheer hops 2 pixels
// and must not leave the canvas.
const HAT_X = 6;

// Two rows under the chin and a loose end on the left, clear of the shirt's badge.
const scarf = (a, b, shade) => ({
  x: 8, y: 21, colors: { a, b, s: shade }, rows: [
    'aabbaabbaabbaabb',
    '.ssssssssssssss.',
    '...aab..........',
    '...aab..........',
    '...s.s..........',
  ],
});

const DRAWINGS = {
  spring: {
    shirt: ['#ee7fa8', '#c4557f', '#ffd9e6'],
    colors: { p: '#ff9cc0', P: '#ffc6da', y: '#ffd35a', g: '#58b368' },
    hat: [
      '...................',
      '...................',
      '...................',
      '....p.....P.....p..',
      '...pyp...PyP...pyp.',
      '..g.p.gp..P.gP..p..',
      '..gggggyPgggPyPgg..',
    ],
  },
  summer: {
    coversLeaf: true,
    shirt: ['#22a9c9', '#157c97', '#ffffff'],
    colors: { y: '#ffe08a', Y: '#e6b84f', c: '#ff6b5e' },
    hat: [
      '...................',
      '......yyyyyyy......',
      '.....yyyYyyyYy.....',
      '.....yYyyyYyyY.....',
      '.....ccccccccc.....',
      '.yyyyyyyyyyyyyyyyy.',
      'YYyYYyYYyYYyYYyYYyY',
    ],
  },
  // A felt hat with a maple leaf in its band. Green, because brown on top of the head reads as something else.
  autumn: {
    coversLeaf: true,
    shirt: ['#3f8a63', '#2b6547', '#ffe7b0'],
    colors: { g: '#4f9d69', G: '#357a50', h: '#77bd8a', c: '#ffe7b0', r: '#e5402c' },
    hat: [
      '...................',
      '......ggggggg...r..',
      '.....hgggggggG.rrr.',
      '.....hgggggggGrrrrr',
      '.....cccccccccc.r..',
      '.ggggggggggggggggg.',
      '..GGGGGGGGGGGGGGG..',
    ],
    neck: scarf('#d8432f', '#ffc24a', '#a32f22'),
  },
  winter: {
    coversLeaf: true,
    shirt: ['#3f7fd0', '#2a5a9c', '#d5ecff'],
    colors: { w: '#ffffff', b: '#5cb3f2', B: '#3587cc', i: '#cfe6f7' },
    hat: [
      '........www........',
      '......bbwwwbb......',
      '....bbbbbbbbbbb....',
      '...bbBbbBbbBbbBb...',
      '..bbbBbbBbbBbbBbb..',
      '..wwwwwwwwwwwwwww..',
      '..iwiwiwiwiwiwiwi..',
    ],
    neck: scarf('#e4574f', '#ffffff', '#ab3a35'),
  },
  'new-year': {
    shirt: ['#2f4a8f', '#1e3166', '#ffd76a'],
    colors: { w: '#ffffff', y: '#ffd76a', Y: '#e0a830', n: '#3b5bb0', r: '#ff6b81' },
    hat: [
      '........rwr........',
      '.........r.........',
      '........yyn........',
      '........ynn........',
      '.......nnyyY.......',
      '......nnyyYnn......',
      '......wrwrwrw......',
    ],
  },
  // A khăn đóng, the ring worn with an áo dài.
  tet: {
    coversLeaf: true,
    shirt: ['#d9383e', '#a3232b', '#ffd35a'],
    colors: { r: '#e0474c', R: '#b32a31', y: '#ffd35a' },
    hat: [
      '...................',
      '...................',
      '...................',
      '....RRRRRRRRRRR....',
      '..rrrrrrryrrrrrrr..',
      '..yyyyyyryryyyyyy..',
      '..rrrrrryyyrrrrrr..',
    ],
  },
  // The Jade Rabbit's ears.
  'mid-autumn': {
    coversLeaf: true,
    shirt: ['#b8453a', '#872c25', '#f6cd72'],
    colors: { w: '#ffffff', p: '#ffb3c7', i: '#dcd6ea', y: '#f6cd72', Y: '#d79f35' },
    hat: [
      '...ww.........ww...',
      '..wwww.......wwww..',
      '..wppi.......wppi..',
      '..wppi.......wppi..',
      '..wppi.......wppi..',
      '...wwyyyyyyyyyww...',
      '..yyYYYYYYYYYYYyy..',
    ],
  },
  halloween: {
    coversLeaf: true,
    shirt: ['#5a4685', '#3f2f63', '#f58235'],
    colors: { k: '#7a5fb0', K: '#57428a', o: '#f58235', y: '#ffd35a' },
    hat: [
      '......kk...........',
      '.......kkk.........',
      '.......kkkk........',
      '.......kkkkK.......',
      '......oooyyoo......',
      '.kkkkkkkkkkkkkkkkK.',
      'KKKKKKKKKKKKKKKKKKK',
    ],
  },
  christmas: {
    coversLeaf: true,
    shirt: ['#d63a41', '#a3262d', '#ffffff'],
    colors: { r: '#e2474d', R: '#b32a31', w: '#ffffff', i: '#dfe6f2' },
    hat: [
      '......rrrrrr.......',
      '....rrrrrrrrrr.....',
      '.ww.rrrrrrrrrrr....',
      'wwwwrrrrrrrrrrRR...',
      'wwwi.rrrrrrrrRRR...',
      '.wwwwwwwwwwwwwwwww.',
      '..iwiwiwiwiwiwiwi..',
    ],
  },
};

/** Rows of colour keys as horizontal runs: [x, y, width, css colour]. */
function runs({ x: ox, y: oy, rows, colors }) {
  const out = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      let end = x + 1;
      while (end < row.length && row[end] === row[x]) end += 1;
      if (row[x] !== '.') out.push([ox + x, oy + y, end - x, colors[row[x]]]);
      x = end;
    }
  });
  return out;
}

/** The hat with the sprite's brown outline around it, except on the forehead side, where it would cut the goggles. */
function outlined({ x, y, rows, colors }) {
  const width = rows[0].length + 2;
  const at = (col, row) => rows[row]?.[col] ?? '.';
  const grid = [];
  for (let row = -1; row < rows.length; row += 1) {
    let line = '';
    for (let col = -1; col < width - 1; col += 1) {
      const own = at(col, row);
      const touches = [at(col - 1, row), at(col + 1, row), at(col, row - 1), at(col, row + 1)].some((c) => c !== '.');
      line += own !== '.' ? own : touches ? '#' : '.';
    }
    grid.push(line);
  }
  return { x: x - 1, y: y - 1, rows: grid, colors: { ...colors, '#': OUTLINE } };
}

// Where the leaf and its outline are, above the resting head. The effects beside the head (Zs, sparkles) are outside it.
const LEAF_BOX = [13, 0, 24, 5];
const SKIN = '#f88a3a';

/**
 * Ready to paint: `palette` replaces the sprite's shirt colours, `hide` is a box (x0, y0, x1, y1) of the sprite to
 * leave out so no leaf tip sticks out of a hat, `head` is the hat and `neck` the scarf. `hide` and `head` move with
 * the head, `neck` only sideways with the body.
 */
export const OUTFITS = Object.fromEntries(Object.entries(DRAWINGS).map(([id, { shirt, coversLeaf, colors, hat, neck }]) => [id, {
  // A drooping leaf also touches the forehead, below the box: paint those pixels as skin.
  palette: { a: shirt[0], A: shirt[1], L: shirt[2], ...(coversLeaf ? { g: SKIN, G: SKIN } : {}) },
  hide: coversLeaf ? LEAF_BOX : null,
  head: runs(outlined({ x: HAT_X, y: 0, rows: hat, colors })),
  neck: neck ? runs(neck) : [],
}]));
