// Lab Mango drawing engine. Pure functions over character grids; build.mjs runs it to write
// src/features/pixel-buddy/mangoData.ts. Edit this file, then run: node scripts/pixel-art/mango/build.mjs

// --- Pixel helpers ---
function blank(w = 32, h = 32) { return Array.from({ length: h }, () => Array(w).fill('.')); }
function put(g, x, y, ch) { if (y >= 0 && y < g.length && x >= 0 && x < g[0].length) g[y][x] = ch; }
function rect(g, x0, y0, x1, y1, ch) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(g, x, y, ch); }
function addOutline(g, ch = 'o') {
  const h = g.length, w = g[0].length, out = g.map(r => r.slice());
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (g[y][x] === '.' && ((x>0 && g[y][x-1]!=='.') || (x+1<w && g[y][x+1]!=='.') || (y>0 && g[y-1][x]!=='.') || (y+1<h && g[y+1][x]!=='.'))) out[y][x] = ch;
  }
  return out;
}
function toRows(g) { return g.map(r => r.join('')); }
/** Notes how far the head is from its resting place, so a hat can follow it. */
function withHead(rows, head) { return Object.assign(rows, { head }); }

// --- Exact Concept B Palette ---
const PAL = {
  // Softened for the app: a warm brown outline instead of near-black, and orange (not red) shade
  // on the mango's right side, so at small sizes it reads as shading rather than a bruise.
  o:'#4a2618', 1:'#cf5a1c', 2:'#ec7d22', 3:'#ffa62e', 4:'#ffd04e', 5:'#fff3b0',
  r:'#f88a3a', R:'#e2702c', g:'#58cf76', G:'#2c914d', k:'#261206', w:'#ffffff',
  p:'#ff7aa2', v:'#6d3fd6', V:'#4a259e', l:'#b79cff', c:'#7be8ff', C:'#38b6d9',
  m:'#56f09e', s:'#363152', S:'#57507a', z:'#6d3fd6', Z:'#9d7cf0',
  // Shirt, its shade and its trim: the goggles' violet, under their own keys so a season can change them.
  a:'#6d3fd6', A:'#4a259e', L:'#b79cff'
};

function drawZzz(g, stage) {
  const sm = [[0,0],[1,0],[2,0],[1,1],[0,2],[1,2],[2,2]];
  const lg = [[0,0],[1,0],[2,0],[3,0],[2,1],[1,2],[0,3],[1,3],[2,3],[3,3]];
  if (stage === 1) sm.forEach(([dx,dy]) => put(g, 26+dx, 6+dy, 'z'));
  else if (stage === 2) {
    sm.forEach(([dx,dy]) => put(g, 25+dx, 5+dy, 'z'));
    lg.forEach(([dx,dy]) => put(g, 27+dx, 1+dy, 'Z'));
  } else if (stage === 3) {
    sm.forEach(([dx,dy]) => put(g, 26+dx, 4+dy, 'z'));
    lg.forEach(([dx,dy]) => put(g, 28+dx, 0+dy, 'Z'));
  }
}

function drawSparkles(g, variant) {
  const pts = variant === 1
    ? [[3,5,'5'],[2,6,'4'],[3,6,'w'],[4,6,'4'],[3,7,'5'],[27,6,'l'],[26,7,'v'],[27,7,'w'],[28,7,'v'],[27,8,'l'],[5,11,'m'],[26,12,'5']]
    : variant === 2
    ? [[4,3,'l'],[3,4,'v'],[4,4,'w'],[5,4,'v'],[4,5,'l'],[28,4,'5'],[27,5,'4'],[28,5,'w'],[29,5,'4'],[28,6,'5'],[2,9,'5'],[29,10,'m']]
    : [[26,8,'5'],[27,8,'m'],[27,9,'w'],[28,9,'m'],[27,10,'5'],[26,11,'m'],[4,9,'l'],[3,10,'w'],[4,10,'l']];
  pts.forEach(([x,y,ch]) => put(g, x, y, ch));
}

function drawDots(g, phase) {
  const ys = [3, 3, 3]; ys[phase % 3] = 1;
  const cols = ['v', 'c', 'm'], xs = [3, 7, 11];
  for (let i = 0; i < 3; i++) {
    const x = xs[i], y = ys[i], ch = cols[(i + phase) % 3];
    put(g, x, y, ch); put(g, x+1, y, i === phase % 3 ? 'w' : ch);
    put(g, x, y+1, ch); put(g, x+1, y+1, ch);
  }
}

function makeFrame({
  face='idle', arm='rest', feet='stand', goggles='up', gleam=0,
  leaf='rest', squash=0, shiftX=0, bodyDx=0, fx=null, zzz=0
} = {}) {
  const g = blank();
  const bx = bodyDx;
  const topDy = (squash === 1 || squash === -1) ? 1 : 0;

  // 1. Leaf + stem
  let ly = topDy + (leaf === 'up' ? -1 : (leaf === 'down' ? 1 : 0));
  put(g, 15 + bx, 4 + ly, '1'); put(g, 15 + bx, 5 + ly, '1');
  const leafPts = leaf === 'flutter'
    ? [[16,2,'g'],[17,1,'g'],[18,1,'g'],[19,1,'g'],[20,2,'g'],[21,2,'g'],[22,2,'G'],[16,3,'g'],[17,2,'g'],[18,2,'g'],[19,2,'g'],[20,3,'G'],[21,3,'G'],[17,3,'G'],[18,3,'G'],[19,3,'G'],[20,4,'G']]
    : leaf === 'droop'
    ? [[16,4,'g'],[17,3,'g'],[18,3,'g'],[19,3,'g'],[20,4,'g'],[21,4,'g'],[22,5,'G'],[16,5,'g'],[17,4,'g'],[18,4,'g'],[19,4,'g'],[20,5,'G'],[21,5,'G'],[17,5,'G'],[18,5,'G'],[19,5,'G'],[20,6,'G']]
    : leaf === 'tiltL'
    ? [[15,3,'g'],[16,2,'g'],[17,2,'g'],[18,2,'g'],[19,2,'g'],[20,3,'g'],[21,3,'G'],[15,4,'g'],[16,3,'g'],[17,3,'g'],[18,3,'g'],[19,3,'G'],[20,4,'G'],[16,4,'G'],[17,4,'G'],[18,4,'G'],[19,4,'G']]
    : [[16,3,'g'],[17,2,'g'],[18,2,'g'],[19,2,'g'],[20,2,'g'],[21,3,'g'],[22,3,'G'],[16,4,'g'],[17,3,'g'],[18,3,'g'],[19,3,'g'],[20,3,'G'],[21,4,'G'],[17,4,'G'],[18,4,'G'],[19,4,'G'],[20,4,'G']];
  leafPts.forEach(([x,y,c]) => put(g, x + bx, y + ly, c));

  // 2. Feet
  if (feet === 'stand') {
    for (let x=10; x<=13; x++) { put(g,x,27,'s'); put(g,x,28,x===11?'S':'s'); put(g,x,29,'s'); }
    for (let x=18; x<=21; x++) { put(g,x,27,'s'); put(g,x,28,x===19?'S':'s'); put(g,x,29,'s'); }
  } else if (feet === 'wide') {
    for (let x=9; x<=12; x++) { put(g,x,27,'s'); put(g,x,28,x===10?'S':'s'); put(g,x,29,'s'); }
    for (let x=19; x<=22; x++) { put(g,x,27,'s'); put(g,x,28,x===20?'S':'s'); put(g,x,29,'s'); }
  } else if (feet === 'jump') {
    for (let x=9; x<=12; x++) { put(g,x,26,'s'); put(g,x,27,x===10?'S':'s'); }
    put(g,9,28,'s'); put(g,10,28,'s');
    for (let x=19; x<=22; x++) { put(g,x,26,'s'); put(g,x,27,x===20?'S':'s'); }
    put(g,21,28,'s'); put(g,22,28,'s');
  } else if (feet === 'stepL') {
    for (let x=10; x<=13; x++) { put(g,x,26,'s'); put(g,x,27,x===11?'S':'s'); put(g,x,28,'s'); }
    for (let x=18; x<=21; x++) { put(g,x,27,'s'); put(g,x,28,x===19?'S':'s'); put(g,x,29,'s'); }
  } else if (feet === 'stepR') {
    for (let x=10; x<=13; x++) { put(g,x,27,'s'); put(g,x,28,x===11?'S':'s'); put(g,x,29,'s'); }
    for (let x=18; x<=21; x++) { put(g,x,26,'s'); put(g,x,27,x===19?'S':'s'); put(g,x,28,'s'); }
  } else if (feet === 'liftL') {
    for (let x=11; x<=14; x++) { put(g,x,25,'s'); put(g,x,26,x===12?'S':'s'); put(g,x,27,'s'); }
    for (let x=18; x<=21; x++) { put(g,x,27,'s'); put(g,x,28,x===19?'S':'s'); put(g,x,29,'s'); }
  } else if (feet === 'liftR') {
    for (let x=10; x<=13; x++) { put(g,x,27,'s'); put(g,x,28,x===11?'S':'s'); put(g,x,29,'s'); }
    for (let x=19; x<=22; x++) { put(g,x,25,'s'); put(g,x,26,x===20?'S':'s'); put(g,x,27,'s'); }
  } else if (feet === 'reachL') {
    for (let x=11; x<=14; x++) { put(g,x,27,'s'); put(g,x,28,x===12?'S':'s'); put(g,x,29,'s'); }
    for (let x=17; x<=20; x++) { put(g,x,27,'s'); put(g,x,28,x===18?'S':'s'); put(g,x,29,'s'); }
  } else if (feet === 'reachR') {
    for (let x=9; x<=12; x++) { put(g,x,27,'s'); put(g,x,28,x===10?'S':'s'); put(g,x,29,'s'); }
    for (let x=19; x<=22; x++) { put(g,x,27,'s'); put(g,x,28,x===20?'S':'s'); put(g,x,29,'s'); }
  }

  // 3. Arms
  const ay = topDy;
  const drawRestL = () => [[6,20],[5,21],[5,22],[6,22],[6,23]].forEach(([x,y]) => put(g, x+bx, y+ay, y>21?'3':'a'));
  const drawRestR = () => [[25,20],[26,21],[26,22],[25,22],[25,23]].forEach(([x,y]) => put(g, x+bx, y+ay, y>21?'3':'a'));
  if (arm === 'rest') { drawRestL(); drawRestR(); }
  else if (arm === 'tuck') {
    [[6,21],[5,22],[4,23],[5,23],[5,24]].forEach(([x,y]) => put(g, x+bx, y, y>22?'3':'a'));
    [[25,21],[26,22],[27,23],[26,23],[26,24]].forEach(([x,y]) => put(g, x+bx, y, y>22?'3':'a'));
  } else if (arm === 'waveLow') {
    drawRestL();
    [[25,20],[26,19],[27,19],[27,18],[28,18],[28,17]].forEach(([x,y]) => put(g, x+bx, y+ay, y<=18?'4':'a'));
  } else if (arm === 'waveMid') {
    drawRestL();
    [[25,19],[26,18],[27,17],[27,16],[28,15],[28,14],[27,14],[28,13]].forEach(([x,y]) => put(g, x+bx, y+ay, y<=14?'4':(y<=16?'3':'a')));
  } else if (arm === 'waveHigh') {
    drawRestL();
    [[25,19],[26,18],[27,17],[26,16],[26,15],[26,14],[27,14],[26,13]].forEach(([x,y]) => put(g, x+bx, y+ay, y<=14?'4':(y<=16?'3':'a')));
  } else if (arm === 'waveFar') {
    drawRestL();
    [[25,19],[26,18],[27,17],[28,16],[29,15],[29,14],[28,14],[29,13]].forEach(([x,y]) => put(g, x+bx, y+ay, y<=14?'4':(y<=16?'3':'a')));
  } else if (arm === 'cheer') {
    [[6,19],[5,18],[4,17],[4,16],[3,15],[3,14],[4,14],[3,13]].forEach(([x,y]) => put(g, x+bx, y+ay, y<=14?'4':(y<=16?'3':'a')));
    [[25,19],[26,18],[27,17],[27,16],[28,15],[28,14],[27,14],[28,13]].forEach(([x,y]) => put(g, x+bx, y+ay, y<=14?'4':(y<=16?'3':'a')));
  } else if (arm === 'cheerWide') {
    [[6,19],[5,18],[4,17],[3,16],[2,15],[2,14],[3,14],[2,13]].forEach(([x,y]) => put(g, x+bx, y+ay, y<=14?'4':(y<=16?'3':'a')));
    [[25,19],[26,18],[27,17],[28,16],[29,15],[29,14],[28,14],[29,13]].forEach(([x,y]) => put(g, x+bx, y+ay, y<=14?'4':(y<=16?'3':'a')));
  } else if (arm === 'reachGoggles') {
    [[6,19],[5,18],[4,17],[4,16],[4,15],[4,14],[5,13],[5,12],[6,11],[6,12]].forEach(([x,y]) => put(g, x+bx, y+ay, y<=13?'4':(y<=16?'3':'a')));
    [[25,19],[26,18],[27,17],[27,16],[27,15],[27,14],[26,13],[26,12],[25,11],[25,12]].forEach(([x,y]) => put(g, x+bx, y+ay, y<=13?'4':(y<=16?'3':'a')));
  } else if (arm === 'holdGoggles') {
    [[6,19],[5,18],[4,17],[4,16],[5,15],[6,14],[6,15]].forEach(([x,y]) => put(g, x+bx, y+ay, y<=15?'4':(y<=17?'3':'a')));
    [[25,19],[26,18],[27,17],[27,16],[26,15],[25,14],[25,15]].forEach(([x,y]) => put(g, x+bx, y+ay, y<=15?'4':(y<=17?'3':'a')));
  } else if (arm === 'thumbsUp') {
    drawRestL();
    [[25,20],[26,19],[27,19],[28,19],[28,18],[27,18],[27,17],[27,16]].forEach(([x,y]) => put(g, x+bx, y+ay, y<=18?'4':'a'));
  } else if (arm === 'shrug') {
    [[6,20],[5,19],[4,19],[3,18],[4,18]].forEach(([x,y]) => put(g, x+bx, y+ay, x<=4?'4':'a'));
    [[25,20],[26,19],[27,19],[28,18],[27,18]].forEach(([x,y]) => put(g, x+bx, y+ay, x>=27?'4':'a'));
  } else if (arm === 'workL') {
    [[6,19],[5,18],[5,17],[6,17]].forEach(([x,y]) => put(g, x+bx, y+ay, y<=17?'4':'a'));
    [[25,20],[26,21],[26,22],[25,22]].forEach(([x,y]) => put(g, x+bx, y+ay, y>21?'3':'a'));
  } else if (arm === 'workR') {
    [[6,20],[5,21],[5,22],[6,22]].forEach(([x,y]) => put(g, x+bx, y+ay, y>21?'3':'a'));
    [[25,19],[26,18],[26,17],[25,17]].forEach(([x,y]) => put(g, x+bx, y+ay, y<=17?'4':'a'));
  } else if (arm === 'knockA') {
    drawRestL();
    [[25,20],[26,19],[27,19],[28,19],[29,18],[29,19]].forEach(([x,y]) => put(g, x+bx, y+ay, x>=29?'4':'a'));
  } else if (arm === 'knockB') {
    drawRestL();
    [[25,20],[26,19],[27,19],[28,18],[28,19]].forEach(([x,y]) => put(g, x+bx, y+ay, x>=28?'4':'a'));
  } else if (arm === 'carry') {
    [[6,20],[6,21],[7,22]].forEach(([x,y]) => put(g, x+bx, y+ay, y>21?'3':'a'));
    [[25,20],[25,21],[24,22]].forEach(([x,y]) => put(g, x+bx, y+ay, y>21?'3':'a'));
  } else if (arm === 'lens') {
    drawRestL();
    [[25,19],[26,18],[27,17],[27,16]].forEach(([x,y]) => put(g, x+bx, y+ay, y<=16?'4':'a'));
  } else if (arm === 'holdUp') {
    drawRestL();
    [[25,19],[26,18],[26,17],[26,16],[26,15],[26,14]].forEach(([x,y]) => put(g, x+bx, y+ay, y<=14?'4':(y<=16?'3':'a')));
  } else if (arm === 'plug') {
    drawRestL();
    [[25,20],[26,20],[27,20],[28,20]].forEach(([x,y]) => put(g, x+bx, y+ay, x>=28?'4':'a'));
  } else if (arm === 'swingA') {
    [[6,20],[5,20],[4,20],[4,21]].forEach(([x,y]) => put(g, x+bx, y+ay, x===4?'3':'a'));
    [[25,20],[26,21],[26,22],[26,23],[25,23]].forEach(([x,y]) => put(g, x+bx, y+ay, y>21?'3':'a'));
  } else if (arm === 'swingB') {
    [[6,20],[5,21],[5,22],[5,23],[6,23]].forEach(([x,y]) => put(g, x+bx, y+ay, y>21?'3':'a'));
    [[25,20],[26,20],[27,20],[27,21]].forEach(([x,y]) => put(g, x+bx, y+ay, x===27?'3':'a'));
  }

  // 4. Exact curved mango silhouette
  const baseSpans = {
    6:[11,19], 7:[9,21], 8:[8,22], 9:[7,23], 10:[7,23],
    11:[6,24], 12:[6,24], 13:[6,24], 14:[6,24], 15:[6,24],
    16:[7,24], 17:[7,24], 18:[7,24], 19:[8,24], 20:[8,23],
    21:[8,23], 22:[9,23], 23:[9,22], 24:[10,22], 25:[10,21], 26:[12,20]
  };
  const spans = {};
  if (squash === -1) {
    for (let y = 7; y <= 26; y++) {
      let [xl, xr] = y < 22 ? baseSpans[Math.max(6, y - 1)] : baseSpans[y];
      if (y >= 15 && y <= 24) { xl -= 1; xr += 1; }
      spans[y] = [xl, xr];
    }
  } else if (squash === 1) {
    for (let y = 7; y <= 26; y++) spans[y] = y <= 11 ? baseSpans[y - 1] : baseSpans[y];
  } else {
    Object.assign(spans, baseSpans);
  }

  for (const [ys, [xl, xr]] of Object.entries(spans)) {
    const y = +ys;
    for (let x = xl; x <= xr; x++) {
      let ch = '3';
      if (y <= 10 + topDy && x <= 14) ch = '4';
      else if (y <= 15 + topDy && x >= xr - 3) ch = x < xr - 1 ? 'r' : 'R';
      else if (y >= 24 || (y >= 21 && x >= xr - 2)) ch = '2';
      else if (x <= xl + 4 && y <= 16 + topDy) ch = '4';
      put(g, x + bx, y, ch);
    }
  }
  [[10,8],[11,8],[9,9],[10,9],[9,10]].forEach(([x,y]) => put(g, x + bx, y + topDy, '5'));

  for (let y = 22; y <= 25; y++) {
    if (spans[y]) {
      const [xl, xr] = spans[y];
      for (let x = xl; x <= xr; x++) put(g, x + bx, y, (y === 25 || x >= xr - 1) ? 'A' : 'a');
    }
  }
  for (let x = 18; x <= 20; x++) { put(g, x + bx, 23, 'w'); put(g, x + bx, 24, 'L'); }
  put(g, 19 + bx, 23, 'a');
  for (let x = 12; x <= 19; x++) put(g, x + bx, 22, 'L');

  // 5. Face
  const sx = shiftX + bx, fy = topDy;
  if (face === 'idle') {
    [10+sx, 18+sx].forEach(ex => { rect(g, ex, 14+fy, ex+2, 16+fy, 'k'); put(g, ex, 14+fy, 'w'); });
    put(g, 9+sx, 17+fy, 'p'); put(g, 21+sx, 17+fy, 'p');
    put(g,13+sx,18+fy,'k'); put(g,14+sx,19+fy,'k'); put(g,15+sx,19+fy,'k'); put(g,16+sx,19+fy,'k'); put(g,17+sx,18+fy,'k');
  } else if (face === 'halfBlink') {
    [10+sx, 18+sx].forEach(ex => { rect(g, ex, 15+fy, ex+2, 16+fy, 'k'); put(g, ex, 15+fy, 'w'); });
    put(g, 9+sx, 17+fy, 'p'); put(g, 21+sx, 17+fy, 'p');
    put(g,13+sx,18+fy,'k'); put(g,14+sx,19+fy,'k'); put(g,15+sx,19+fy,'k'); put(g,16+sx,19+fy,'k'); put(g,17+sx,18+fy,'k');
  } else if (face === 'blink') {
    [10+sx, 18+sx].forEach(ex => rect(g, ex, 15+fy, ex+2, 15+fy, 'k'));
    put(g, 9+sx, 17+fy, 'p'); put(g, 21+sx, 17+fy, 'p');
    put(g,13+sx,18+fy,'k'); put(g,14+sx,19+fy,'k'); put(g,15+sx,19+fy,'k'); put(g,16+sx,19+fy,'k'); put(g,17+sx,18+fy,'k');
  } else if (face === 'happy') {
    [10+bx, 18+bx].forEach(ex => { put(g, ex, 15+fy, 'k'); put(g, ex+1, 14+fy, 'k'); put(g, ex+2, 15+fy, 'k'); });
    put(g, 9+bx, 17+fy, 'p'); put(g, 21+bx, 17+fy, 'p');
    rect(g, 13+bx, 18+fy, 17+bx, 19+fy, 'k');
    put(g,14+bx,19+fy,'p'); put(g,15+bx,19+fy,'p'); put(g,16+bx,19+fy,'p');
  } else if (face === 'wink') {
    rect(g, 10+bx, 14+fy, 12+bx, 16+fy, 'k'); put(g, 10+bx, 14+fy, 'w');
    put(g, 18+bx, 15+fy, 'k'); put(g, 19+bx, 14+fy, 'k'); put(g, 20+bx, 15+fy, 'k');
    put(g, 9+bx, 17+fy, 'p'); put(g, 21+bx, 17+fy, 'p');
    put(g,13+bx,18+fy,'k'); put(g,14+bx,19+fy,'k'); put(g,15+bx,19+fy,'k'); put(g,16+bx,19+fy,'k'); put(g,17+bx,18+fy,'k');
  } else if (face === 'sleep' || face === 'sleepBreath') {
    [10+bx, 18+bx].forEach(ex => { put(g, ex, 15+fy, 'k'); put(g, ex+1, 16+fy, 'k'); put(g, ex+2, 15+fy, 'k'); });
    put(g, 9+bx, 17+fy, 'p'); put(g, 21+bx, 17+fy, 'p');
    if (face === 'sleep') { put(g,14+bx,18+fy,'k'); put(g,15+bx,18+fy,'k'); put(g,16+bx,18+fy,'k'); }
    else { rect(g,14+bx,18+fy,16+bx,19+fy,'k'); put(g,15+bx,19+fy,'p'); }
  } else if (face === 'curious') {
    [10+sx, 18+sx].forEach(ex => { rect(g, ex, 14+fy, ex+2, 16+fy, 'k'); put(g, ex, 14+fy, 'w'); });
    put(g, 9+sx, 17+fy, 'p'); put(g, 21+sx, 17+fy, 'p');
    put(g,14+sx,18+fy,'k'); put(g,15+sx,18+fy,'k'); put(g,16+sx,19+fy,'k');
  } else if (face === 'surprised') {
    [10+bx, 18+bx].forEach(ex => { rect(g, ex, 14+fy, ex+2, 16+fy, 'k'); put(g, ex, 14+fy, 'w'); put(g, ex+2, 16+fy, 'w'); });
    rect(g, 14+bx, 18+fy, 16+bx, 19+fy, 'k'); put(g, 15+bx, 18+fy, 'p');
  } else if (face === 'nervous') {
    [10+bx, 18+bx].forEach(ex => { rect(g, ex, 14+fy, ex+2, 16+fy, 'k'); put(g, ex, 14+fy, 'w'); });
    put(g, 9+bx, 17+fy, 'p'); put(g, 21+bx, 17+fy, 'p');
    put(g,13+bx,19+fy,'k'); put(g,14+bx,18+fy,'k'); put(g,15+bx,19+fy,'k'); put(g,16+bx,18+fy,'k'); put(g,17+bx,19+fy,'k');
  } else if (face === 'yawn') {
    [10+bx, 18+bx].forEach(ex => rect(g, ex, 15+fy, ex+2, 15+fy, 'k'));
    put(g, 9+bx, 17+fy, 'p'); put(g, 21+bx, 17+fy, 'p');
    rect(g, 14+bx, 17+fy, 16+bx, 20+fy, 'k'); rect(g, 15+bx, 18+fy, 15+bx, 19+fy, 'p');
  } else if (face === 'sad') {
    [10+sx, 18+sx].forEach(ex => { rect(g, ex, 14+fy, ex+2, 16+fy, 'k'); put(g, ex, 14+fy, 'w'); });
    put(g,13+sx,19+fy,'k'); put(g,14+sx,18+fy,'k'); put(g,15+sx,18+fy,'k'); put(g,16+sx,18+fy,'k'); put(g,17+sx,19+fy,'k');
  } else if (face === 'down') {
    [10+sx, 18+sx].forEach(ex => { rect(g, ex, 15+fy, ex+2, 17+fy, 'k'); put(g, ex, 15+fy, 'w'); });
    put(g, 9+sx, 18+fy, 'p'); put(g, 21+sx, 18+fy, 'p');
    put(g,15+sx,19+fy,'k'); put(g,16+sx,19+fy,'k');
  } else if (face === 'determined') {
    [10+sx, 18+sx].forEach(ex => { rect(g, ex, 15+fy, ex+2, 16+fy, 'k'); put(g, ex, 15+fy, 'w'); });
    put(g, 10+sx, 13+fy, 'k'); put(g, 11+sx, 13+fy, 'k'); put(g, 19+sx, 13+fy, 'k'); put(g, 20+sx, 13+fy, 'k');
    put(g, 9+sx, 17+fy, 'p'); put(g, 21+sx, 17+fy, 'p');
    put(g,14+sx,19+fy,'k'); put(g,15+sx,19+fy,'k'); put(g,16+sx,19+fy,'k');
  }

  // 6. Safety goggles
  if (goggles === 'tilted') {
    [6,7].forEach(x => { put(g, x+bx, 9+fy, 'V'); put(g, x+bx, 10+fy, 'V'); });
    [23,24].forEach(x => { put(g, x+bx, 11+fy, 'V'); put(g, x+bx, 12+fy, 'V'); });
    [[9, 8+fy], [17, 10+fy]].forEach(([lx, lyOff]) => {
      rect(g, lx+bx, lyOff, lx+4+bx, lyOff+3, 'v');
      rect(g, lx+1+bx, lyOff+1, lx+3+bx, lyOff+2, 'c');
      put(g, lx+3+bx, lyOff+2, 'C'); put(g, lx+1+bx, lyOff+1, 'w');
    });
    put(g,14+bx,10+fy,'l'); put(g,15+bx,10+fy,'l'); put(g,16+bx,11+fy,'l');
    put(g,14+bx,11+fy,'v'); put(g,15+bx,11+fy,'v'); put(g,16+bx,12+fy,'v');
  } else {
    const gy = (goggles === 'up' ? 8 : (goggles === 'mid' ? 11 : 13)) + fy;
    [6,7,23,24].forEach(x => { put(g, x+bx, gy+1, 'V'); put(g, x+bx, gy+2, 'V'); });
    [9, 17].forEach(lx => {
      rect(g, lx+bx, gy, lx+4+bx, gy+3, 'v');
      rect(g, lx+1+bx, gy+1, lx+3+bx, gy+2, 'c');
      put(g, lx+3+bx, gy+2, 'C');
      if (gleam === 1) { put(g, lx+1+bx, gy+1, 'w'); put(g, lx+1+bx, gy+2, 'w'); }
      else if (gleam === 2) { put(g, lx+2+bx, gy+1, 'w'); put(g, lx+1+bx, gy+2, 'w'); }
      else if (gleam === 3) { put(g, lx+3+bx, gy+1, 'w'); put(g, lx+2+bx, gy+2, 'w'); }
      else if (gleam === 4) { rect(g, lx+1+bx, gy+1, lx+3+bx, gy+2, 'w'); put(g, lx+3+bx, gy+2, 'c'); }
      else put(g, lx+1+bx, gy+1, 'w');
    });
    [14,15,16].forEach(x => { put(g, x+bx, gy+1, 'l'); put(g, x+bx, gy+2, 'v'); });
  }

  const out = addOutline(g, 'o');
  if (zzz) drawZzz(out, zzz);
  if (fx === 'sparkle1') drawSparkles(out, 1);
  else if (fx === 'sparkle2') drawSparkles(out, 2);
  else if (fx === 'ok') drawSparkles(out, 'ok');
  else if (fx === 'sweat') [[28,7,'c'],[27,8,'w'],[28,8,'c'],[29,8,'C'],[28,9,'C']].forEach(([x,y,c]) => put(out,x,y,c));
  else if (fx === 'qmark') { [[26,4],[27,4],[28,4],[28,5],[27,6],[27,8]].forEach(([x,y]) => put(out,x,y,'v')); put(out,26,4,'l'); }
  else if (fx === 'dots0') drawDots(out, 0);
  else if (fx === 'dots1') drawDots(out, 1);
  else if (fx === 'dots2') drawDots(out, 2);
  return withHead(toRows(out), [bx, topDy]);
}

// --- 8 Rich Multi-Frame Animations (64 frames total) ---
const ANIMS = {
  idle: {
    label: 'Idle (breathes, blinks, glints)',
    btn: 'Idle',
    frames: [
      { g: makeFrame({ face:'idle', squash:0, leaf:'rest', gleam:0 }), ms: 1050, dy: 0 },
      { g: makeFrame({ face:'idle', squash:1, leaf:'down', gleam:0 }), ms: 850, dy: 0 },
      { g: makeFrame({ face:'halfBlink', squash:1, leaf:'down' }), ms: 70, dy: 0 },
      { g: makeFrame({ face:'blink', squash:1, leaf:'down' }), ms: 110, dy: 0 },
      { g: makeFrame({ face:'idle', squash:0, leaf:'rest' }), ms: 950, dy: 0 },
      { g: makeFrame({ face:'idle', squash:0, leaf:'flutter', gleam:1 }), ms: 160, dy: 0 },
      { g: makeFrame({ face:'idle', squash:0, leaf:'up', gleam:2 }), ms: 160, dy: 0 },
      { g: makeFrame({ face:'idle', squash:0, leaf:'rest', gleam:3 }), ms: 160, dy: 0 },
      { g: makeFrame({ face:'idle', squash:1, leaf:'down' }), ms: 800, dy: 0 },
      { g: makeFrame({ face:'blink', squash:1, leaf:'down' }), ms: 120, dy: 0 }
    ]
  },
  wave: {
    label: 'Wave (on click)',
    btn: 'Click → Wave',
    frames: [
      { g: makeFrame({ face:'idle', arm:'tuck', feet:'wide', squash:-1, leaf:'down' }), ms: 110, dy: 0 },
      { g: makeFrame({ face:'happy', arm:'waveLow', feet:'stand', leaf:'up' }), ms: 120, dy: -1 },
      { g: makeFrame({ face:'happy', arm:'waveMid', feet:'stand', leaf:'flutter', gleam:1 }), ms: 155, dy: 0 },
      { g: makeFrame({ face:'happy', arm:'waveHigh', feet:'stepR', leaf:'up', gleam:2 }), ms: 165, dy: -1 },
      { g: makeFrame({ face:'happy', arm:'waveFar', feet:'stand', leaf:'flutter' }), ms: 165, dy: 0 },
      { g: makeFrame({ face:'happy', arm:'waveHigh', feet:'stepR', leaf:'up' }), ms: 165, dy: -1 },
      { g: makeFrame({ face:'happy', arm:'waveFar', feet:'stand', leaf:'rest' }), ms: 165, dy: 0 },
      { g: makeFrame({ face:'wink', arm:'waveLow', feet:'stand', squash:1, leaf:'down' }), ms: 240, dy: 0 }
    ]
  },
  cheer: {
    label: 'Cheer (after a save)',
    btn: 'Save → Cheer',
    frames: [
      { g: makeFrame({ face:'idle', arm:'tuck', feet:'wide', squash:-1, leaf:'down' }), ms: 130, dy: 0 },
      { g: makeFrame({ face:'happy', arm:'cheer', feet:'jump', leaf:'rest', gleam:2, fx:'sparkle1' }), ms: 150, dy: -1 },
      { g: makeFrame({ face:'happy', arm:'cheerWide', feet:'jump', leaf:'rest', gleam:4, fx:'sparkle2' }), ms: 210, dy: -2 },
      { g: makeFrame({ face:'happy', arm:'cheer', feet:'jump', leaf:'up', gleam:2, fx:'sparkle1' }), ms: 150, dy: -1 },
      { g: makeFrame({ face:'happy', arm:'tuck', feet:'wide', squash:-1, leaf:'down' }), ms: 130, dy: 0 },
      { g: makeFrame({ face:'happy', arm:'cheerWide', feet:'jump', leaf:'rest', gleam:3, fx:'sparkle2' }), ms: 190, dy: -2 },
      { g: makeFrame({ face:'happy', arm:'cheer', feet:'stand', leaf:'up', fx:'sparkle1' }), ms: 165, dy: 0 },
      { g: makeFrame({ face:'wink', arm:'thumbsUp', feet:'stand', leaf:'rest', gleam:1 }), ms: 520, dy: 0 }
    ]
  },
  sleep: {
    label: 'Sleep (2 quiet min)',
    btn: 'Sleep',
    frames: [
      { g: makeFrame({ face:'sleep', squash:0, leaf:'droop', zzz:1 }), ms: 520, dy: 0 },
      { g: makeFrame({ face:'sleepBreath', squash:1, leaf:'droop', zzz:2 }), ms: 520, dy: 0 },
      { g: makeFrame({ face:'sleepBreath', squash:1, leaf:'droop', zzz:3 }), ms: 520, dy: 0 },
      { g: makeFrame({ face:'sleep', squash:0, leaf:'down', zzz:0 }), ms: 520, dy: 0 },
      { g: makeFrame({ face:'sleep', squash:0, leaf:'droop', zzz:1 }), ms: 520, dy: 0 },
      { g: makeFrame({ face:'sleepBreath', squash:1, leaf:'droop', zzz:2 }), ms: 520, dy: 0 }
    ]
  },
  look: {
    label: 'Looks around (404 / empty)',
    btn: 'Look Around',
    frames: [
      { g: makeFrame({ face:'curious', shiftX:-1, bodyDx:-1, leaf:'tiltL', gleam:1 }), ms: 460, dy: 0 },
      { g: makeFrame({ face:'blink', shiftX:-1, bodyDx:-1, leaf:'tiltL' }), ms: 110, dy: 0 },
      { g: makeFrame({ face:'curious', shiftX:-1, bodyDx:-1, leaf:'tiltL', fx:'qmark' }), ms: 430, dy: 0 },
      { g: makeFrame({ face:'idle', shiftX:0, bodyDx:0, leaf:'rest', gleam:2 }), ms: 210, dy: 0 },
      { g: makeFrame({ face:'curious', shiftX:1, bodyDx:1, leaf:'flutter', gleam:3 }), ms: 460, dy: 0 },
      { g: makeFrame({ face:'curious', shiftX:1, bodyDx:1, leaf:'up', fx:'qmark' }), ms: 430, dy: 0 },
      { g: makeFrame({ face:'blink', shiftX:0, bodyDx:0, leaf:'rest' }), ms: 110, dy: 0 },
      { g: makeFrame({ face:'idle', shiftX:0, bodyDx:0, leaf:'rest' }), ms: 360, dy: 0 }
    ]
  },
  signature: {
    label: 'Flips goggles down & inspects',
    btn: 'Inspect (Signature)',
    sig: true,
    frames: [
      { g: makeFrame({ face:'idle', arm:'rest', goggles:'up', leaf:'rest' }), ms: 240, dy: 0 },
      { g: makeFrame({ face:'idle', arm:'reachGoggles', goggles:'up', leaf:'up' }), ms: 170, dy: 0 },
      { g: makeFrame({ face:'idle', arm:'holdGoggles', goggles:'mid', leaf:'rest' }), ms: 120, dy: 0 },
      { g: makeFrame({ face:'idle', arm:'holdGoggles', goggles:'down', squash:-1, leaf:'down', gleam:0 }), ms: 170, dy: 0 },
      { g: makeFrame({ face:'idle', arm:'rest', goggles:'down', leaf:'rest', gleam:1 }), ms: 140, dy: 0 },
      { g: makeFrame({ face:'idle', arm:'rest', goggles:'down', leaf:'rest', gleam:2 }), ms: 140, dy: 0 },
      { g: makeFrame({ face:'idle', arm:'rest', goggles:'down', leaf:'up', gleam:3 }), ms: 140, dy: 0 },
      { g: makeFrame({ face:'happy', arm:'thumbsUp', goggles:'down', leaf:'flutter', gleam:4, fx:'ok' }), ms: 220, dy: -1 },
      { g: makeFrame({ face:'happy', arm:'thumbsUp', goggles:'down', leaf:'up', gleam:1, fx:'ok' }), ms: 520, dy: 0 },
      { g: makeFrame({ face:'happy', arm:'holdGoggles', goggles:'mid', leaf:'rest' }), ms: 120, dy: 0 },
      { g: makeFrame({ face:'wink', arm:'reachGoggles', goggles:'up', leaf:'flutter' }), ms: 190, dy: -1 },
      { g: makeFrame({ face:'idle', arm:'rest', goggles:'up', leaf:'rest' }), ms: 320, dy: 0 }
    ]
  },
  working: {
    label: 'Working / Syncing (bonus)',
    btn: 'Sync → Working',
    bonus: true,
    frames: [
      { g: makeFrame({ face:'idle', arm:'workL', feet:'stepL', goggles:'down', gleam:1, leaf:'up', fx:'dots0' }), ms: 190, dy: 0 },
      { g: makeFrame({ face:'idle', arm:'rest', feet:'stand', goggles:'down', gleam:2, leaf:'rest', squash:1, fx:'dots1' }), ms: 190, dy: 0 },
      { g: makeFrame({ face:'idle', arm:'workR', feet:'stepR', goggles:'down', gleam:3, leaf:'flutter', fx:'dots2' }), ms: 190, dy: 0 },
      { g: makeFrame({ face:'happy', arm:'rest', feet:'stand', goggles:'down', gleam:2, leaf:'rest', squash:1, fx:'dots0' }), ms: 190, dy: 0 },
      { g: makeFrame({ face:'idle', arm:'workL', feet:'stepL', goggles:'down', gleam:1, leaf:'up', fx:'dots1' }), ms: 190, dy: 0 },
      { g: makeFrame({ face:'idle', arm:'workR', feet:'stepR', goggles:'down', gleam:3, leaf:'flutter', fx:'dots2' }), ms: 190, dy: 0 }
    ]
  },
  oops: {
    label: 'Startled / 500 Error (bonus)',
    btn: '500 → Oops',
    bonus: true,
    frames: [
      { g: makeFrame({ face:'surprised', arm:'cheerWide', feet:'jump', goggles:'tilted', leaf:'rest', fx:'sweat' }), ms: 210, dy: -2 },
      { g: makeFrame({ face:'surprised', arm:'cheer', feet:'stand', goggles:'tilted', squash:-1, leaf:'up', fx:'sweat' }), ms: 200, dy: 0 },
      { g: makeFrame({ face:'nervous', arm:'shrug', feet:'stand', goggles:'tilted', bodyDx:-1, leaf:'tiltL', fx:'sweat' }), ms: 240, dy: 0 },
      { g: makeFrame({ face:'nervous', arm:'shrug', feet:'stand', goggles:'tilted', bodyDx:1, leaf:'down', fx:'sweat' }), ms: 240, dy: 0 },
      { g: makeFrame({ face:'nervous', arm:'reachGoggles', feet:'stand', goggles:'up', leaf:'rest' }), ms: 210, dy: 0 },
      { g: makeFrame({ face:'idle', arm:'rest', feet:'stand', goggles:'up', squash:1, leaf:'down' }), ms: 460, dy: 0 }
    ]
  }
};

// --- Exact original 80x44 page scenes (RLE compressed) ---
const ORIG_SCENES = {"scenePal":{"A":"#ffc94a","B":"#e2b06a","C":"#7fe0f2","D":"#d6cfe9","E":"#c48f45","F":"#ebe7f4","G":"#f39a2e","H":"#8a7cc0","I":"#a597d8","J":"#4a4170","K":"#c9c4d9","M":"#6b6890","N":"#a3a0c6","O":"#f8efd2","P":"#ff8fbd","Q":"#ffffff","R":"#3a3550","S":"#56506f","T":"#9d90cc","U":"#6e62a3","V":"#7a5426","W":"#fff1bf","X":"#ff5a5f","Y":"#4a4170","Z":"#56cf7c","n":"#2f7a46","o":"#2a1758","q":"#eeeaf9","w":"#ffffff"},"scenes":{"notFound":{"pip":{"x":22,"y":7},"r":["80.","80.","80.","80.","80.","80.","58.o21.","6.4o47.oPo20.","5.o4No47.o21.","5.o4No45.o23.","6.oMMNo44.oPo22.","6.oMMNo45.o23.","7.oMMNo43.3o22.","7.oMMNo42.o3qo21.","8.oMMNo41.oqQqo5.oo.oo.oo.oo5.","8.oMMNo41.oqQqo4.oqqoqqoqqoqqo4.","9.oMMNo39.oqqQqqo3.oqqoqqoqqoqqo4.","9.o4Mo38.oqQ3qo3.oqqoqqoqqoqqo4.","10.o3Mo37.oqQ5qo..oqCoqZoqPoqCo4.","10.o3Moo36.oq5Pqo.oMqCMqZMqPMqCo4.","11.ooNMMo34.oq7PqooMqCMqZMqPMqCo4.","12.oNMMo34.oqPQ5Pqo.oqCoqZoqPoqCo4.","12.oNMMo34.oq7Pqo.oqCoqZoqPoqCo4.","12.oNMMo31.5o7q3oMqqMqqMqqMqq5o","12.oNMMo30.o32T","12.oNMMo30.o32T","7.6oNMMo30.o32U","6.o8NMo31.3oYY22oYY3o","6.o8NMo33.oYYo20.oYYo..","7.6oNMMo33.oYYo20.oYYo..","12.oNMMo33.oYYo20.oYYo..","12.oNMMo33.oYYo20.oYYo..","4.9oNMMoo32.oYYo20.oYYo..","3.o14No31.oYYo20.oYYo..","3.o14Mo31.oYYo20.oYYo..","3.o14Mo31.oYYo20.oYYo..","4D14o32DoYYo20DoYYoDD","51Foo22Foo3F","80F","80F","D9FD3FD9FD3FD9FD3FD9FD3FD9FD3FD9F","80F","80F","80F"]},"serverError":{"pip":{"x":12,"y":7},"r":["59.KK19.","58.6K16.","59.6K15.","55.10K15.","54.15K11.","54.10K.4K11.","55.4K6.4K11.","52.20o8.","51.o20So7.","51.o20So7.","51.o20Ro7.","51.o20Ro7.","51.oRR16SRRo7.","51.oRRS9RSSCSCSRRo7.","51.oRR16SRRo7.","51.o20Ro7.","51.oRR16SRRo7.","51.oRRS9RSSXSCSRRo7.","51.oRR16SRRo7.","51.o20Ro7.","51.oRR16SRRo7.","51.oRRS9RSSCSASRRo7.","51.oRR16SRRo7.","51.o20Ro7.","51.oRR16SRRo7.","51.oRRS9RSSXSCSRRo7.","51.oRR16SRRo7.","51.o20Ro7.","51.oRR16SRRo7.","51.oRRS9RSSCSCSRRo7.","51.oRR16SRRo7.","51.o20Ro7.","51.oRR16SRRo7.","46.6oRRS9RSSCSCSRRo7.","40.6o8R16SRRo7.","39.o6R6o20Ro7.","40D6o6D20o8D","80F","80F","80F","D9FD3FD9FD3FD9FD3FD9FD3FD9FD3FD9F","80F","80F","80F"]},"empty":{"pip":{"x":8,"y":7},"r":["80.","80.","80.","80.","80.","80.","80.","80.","80.","80.","80.","80.","80.","80.","80.","80.","80.","40.5o26.5o4.","39.o5Bo24.o5Bo3.","40.o5Bo22.o5Bo4.","41.o5Bo20.o5Bo5.","42.o5B20o5Bo6.","43.o5B18V5Bo7.","44.o5B16V5Boo7.","43.o29Eo6.","43.o29Eo6.","43.o29Bo6.","43.o29Bo6.","43.o11B7E11Bo6.","43.o11B7E11Bo6.","43.o29Bo6.","43.o29Bo6.","43.o29Bo6.","43.o29Bo6.","43.o29Bo6.","43.o29Bo6.","44D29o7D","80F","80F","80F","D9FD3FD9FD3FD9FD3FD9FD3FD9FD3FD9F","80F","80F","80F"]},"signIn":{"pip":{"x":8,"y":7},"r":["80.","80.","52.26o..","51.o26Jo.","51.o26Jo.","47.oo..oJJ17OI4HJJo.","46.oZZo.oJJ17OI4HJJo.","45.oZZo..oJJ17WI4HJJo.","43.3ono3.oJJ17WI4HJJo.","42.o5Ao..oJJ17WI4HJJo.","41.oAww4Ao.oJJ17WI4HJJo.","40.oAA3wGGAAooJJ17WI4HJJo.","40.o3A5GAooJJ17WI4HJJo.","40.o3A5GAooJJ17WI4HJJo.","41.oAA5Go.oJJ17WI4HJJo.","42.oAA3Go..oJJ17WI4HJJo.","43.5o3.oJJ17WI4HJJo.","51.oJJ17WI4HJJo.","51.oJJ17WI4HJJo.","44.5o..oJJ17WI4HJJo.","43.o5Mo.oJJ17WIA3HJJo.","43.oM3ZMo.oJJ17WIA3HJJo.","43.o5Mo.oJJ17WI4HJJo.","43.oM3NMo.oJJ17WI4HJJo.","43.oM3NMo.oJJ17WI4HJJo.","43.oM3NMo.oJJ17WI4HJJo.","43.o5Mo.oJJ17WI4HJJo.","43.o5Mo.oJJ17WI4HJJo.","44.5o..oJJ17WI4HJJo.","51.oJJ17WI4HJJo.","51.oJJ17WI4HJJo.","51.oJJ17WI4HJJo.","51.oJJ17WI4HJJo.","51.oJJ17WI4HJJo.","51.oJJ17WI4HJJo.","51.oJJ17WI4HJJo.","52D26oDD","53F23O4F","52F24O4F","51F25O4F","D9FD3FD9FD3FD9FD3FD7F26O4F","49F27O4F","48F28O4F","47F29O4F"]}}};

function decodeRle(r) {
  return r.replace(/(\d+)([^\d])/g, (_, n, ch) => ch.repeat(+n));
}
Object.values(ORIG_SCENES.scenes).forEach(sc => { sc.rows = sc.r.map(decodeRle); });
function rects(rows, pal, ox = 0, oy = 0, pred = null) {
  let s = '';
  for (let y = 0; y < rows.length; y++) {
    const r = rows[y];
    let x = 0;
    while (x < r.length) {
      const ch = r[x];
      if (ch === '.' || !pal[ch] || (pred && !pred(ch))) { x++; continue; }
      let x2 = x + 1;
      while (x2 < r.length && r[x2] === ch) x2++;
      s += `<rect x="${ox+x}" y="${oy+y}" width="${x2-x}" height="1" fill="${pal[ch]}"/>`;
      x = x2;
    }
  }
  return s;
}

// ===================================================================================
// Extensions: props, new moves, ops-lab scenes with scripted actors.
// ===================================================================================

Object.assign(PAL, {
  b: '#e7b46c', B: '#c48f45', y: '#ffd35a', Y: '#e0a516', h: '#a7adbd', H: '#5e6678',
  q: '#e9f7ff', x: '#ff5a5f', n: '#4bd18a'
});

function gridOf(rows) { return rows.map(r => r.split('')); }

/** Draws prop pixels on their own layer, outlines that layer, then lays it over the frame. */
function overlay(out, drawFn) {
  const layer = blank();
  drawFn(layer);
  const ol = addOutline(layer, 'o');
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (ol[y][x] !== '.') out[y][x] = ol[y][x];
}

const PROPS = {
  magnifier(g, dx = 0, dy = 0) {
    const cx = 27 + dx, cy = 11 + dy;
    [[-1,-2],[0,-2],[1,-2],[-2,-1],[2,-1],[-2,0],[2,0],[-2,1],[2,1],[-1,2],[0,2],[1,2]].forEach(([a, b]) => put(g, cx + a, cy + b, 'H'));
    [[-1,-1],[0,-1],[1,-1],[-1,0],[0,0],[1,0],[-1,1],[0,1],[1,1]].forEach(([a, b]) => put(g, cx + a, cy + b, 'q'));
    put(g, cx - 1, cy - 1, 'w');
    put(g, cx, cy + 3, 'H'); put(g, cx, cy + 4, 'h');
  },
  box(g, dy = 0) {
    rect(g, 7, 19 + dy, 24, 26 + dy, 'b');
    rect(g, 7, 26 + dy, 24, 26 + dy, 'B');
    rect(g, 15, 19 + dy, 16, 26 + dy, 'B');
    rect(g, 7, 19 + dy, 24, 19 + dy, 'B');
    rect(g, 18, 22 + dy, 22, 24 + dy, 'w');
    put(g, 19, 23 + dy, 'k'); put(g, 21, 23 + dy, 'k');
  },
  bell(g, tilt = 0) {
    const ox = 25 + tilt;
    ['  yy  ', ' yyyy ', ' ywyy ', ' yyyy ', 'yyyyyy', 'YYYYYY', '  YY  '].forEach((r, j) =>
      [...r].forEach((c, i) => c !== ' ' && put(g, ox + i - 1, 6 + j, c)));
  },
  plug(g) {
    rect(g, 29, 19, 31, 21, 'h'); put(g, 31, 19, 'H'); put(g, 31, 21, 'H');
  },
};

const FX = {
  knock(out) { [[30,14],[31,13],[30,22],[31,23],[31,18]].forEach(([x, y]) => put(out, x, y, 'v')); },
  ring(out, f) { (f % 2 ? [[22,5],[21,4],[31,5],[30,4]] : [[22,8],[21,9],[31,8],[30,9]]).forEach(([x, y]) => put(out, x, y, 'v')); },
  spark(out, f) { (f % 2 ? [[31,17],[30,16],[31,23]] : [[31,16],[30,23],[31,22]]).forEach(([x, y]) => put(out, x, y, 'y')); },
  excl(out) { [[27,2],[27,3],[27,4],[27,6]].forEach(([x, y]) => put(out, x, y, 'x')); },
  heart(out) { [[26,4],[28,4],[25,5],[26,5],[27,5],[28,5],[29,5],[26,6],[27,6],[28,6],[27,7]].forEach(([x, y]) => put(out, x, y, 'r')); },
};

/** makeFrame plus props and the extra effects. */
function F(opts = {}) {
  const { prop, propArg, fx2, fxFrame = 0, ...base } = opts;
  const frame = makeFrame(base);
  const out = gridOf(frame);
  if (prop) overlay(out, g => PROPS[prop](g, ...(propArg || [])));
  if (fx2) FX[fx2](out, fxFrame);
  return withHead(toRows(out), frame.head);
}

const fr = (opts, ms, dy = 0) => ({ g: F(opts), ms, dy });

// A six-frame walk: contact, lift, pass on each side. The body dips on contact and rises as a
// foot passes, the arms swing against the legs, the leaf lags behind, and the eyes look ahead.
const WALK = (extra = {}) => {
  const base = { face: 'idle', shiftX: 1, ...extra };
  const arms = k => (extra.arm ? {} : { arm: k });
  return [
    fr({ ...base, feet: 'reachL', squash: 1, leaf: 'down', ...arms('rest') }, 110, 0),
    fr({ ...base, feet: 'liftL', leaf: 'rest', ...arms('swingB') }, 110, -1),
    fr({ ...base, feet: 'stepL', leaf: 'up', ...arms('swingB') }, 110, -1),
    fr({ ...base, feet: 'reachR', squash: 1, leaf: 'down', ...arms('rest') }, 110, 0),
    fr({ ...base, feet: 'liftR', leaf: 'rest', ...arms('swingA') }, 110, -1),
    fr({ ...base, feet: 'stepR', leaf: 'flutter', ...arms('swingA') }, 110, -1),
  ];
};

Object.assign(ANIMS, {
  walk: { label: 'Walk cycle (scene entrances)', btn: 'Walk', frames: WALK() },
  search: {
    label: 'Search with a magnifier (404)', btn: '404 → Search', frames: [
      fr({ face: 'curious', arm: 'lens', prop: 'magnifier', propArg: [0, 0], leaf: 'rest' }, 260),
      fr({ face: 'curious', arm: 'lens', prop: 'magnifier', propArg: [0, 1], shiftX: 1, leaf: 'flutter' }, 220),
      fr({ face: 'curious', arm: 'lens', prop: 'magnifier', propArg: [1, 1], shiftX: 1, bodyDx: 1, leaf: 'up' }, 260),
      fr({ face: 'blink', arm: 'lens', prop: 'magnifier', propArg: [1, 1], bodyDx: 1, leaf: 'rest' }, 110),
      fr({ face: 'curious', arm: 'lens', prop: 'magnifier', propArg: [0, 0], shiftX: -1, leaf: 'tiltL' }, 260),
      fr({ face: 'curious', arm: 'lens', prop: 'magnifier', propArg: [-1, 0], shiftX: -1, bodyDx: -1, leaf: 'tiltL' }, 260),
      fr({ face: 'curious', arm: 'lens', prop: 'magnifier', propArg: [0, 0], leaf: 'rest', fx: 'qmark' }, 420),
      fr({ face: 'nervous', arm: 'rest', leaf: 'down', fx: 'qmark' }, 360),
    ]
  },
  knock: {
    label: 'Knocks on the door (403)', btn: '403 → Knock', frames: [
      fr({ face: 'determined', arm: 'knockB', leaf: 'rest' }, 220),
      fr({ face: 'determined', arm: 'knockA', leaf: 'flutter', fx2: 'knock' }, 120),
      fr({ face: 'determined', arm: 'knockB', leaf: 'rest' }, 160),
      fr({ face: 'determined', arm: 'knockA', leaf: 'up', fx2: 'knock' }, 120),
      fr({ face: 'determined', arm: 'knockB', leaf: 'rest' }, 160),
      fr({ face: 'determined', arm: 'knockA', leaf: 'flutter', fx2: 'knock' }, 120),
      fr({ face: 'curious', arm: 'rest', leaf: 'rest' }, 520),
    ]
  },
  shakeNo: {
    label: 'Shakes head (denied)', btn: 'Denied → No', frames: [
      fr({ face: 'sad', bodyDx: -1, shiftX: -1, leaf: 'tiltL' }, 140),
      fr({ face: 'sad', bodyDx: 1, shiftX: 1, leaf: 'flutter' }, 140),
      fr({ face: 'sad', bodyDx: -1, shiftX: -1, leaf: 'tiltL' }, 140),
      fr({ face: 'sad', bodyDx: 1, shiftX: 1, leaf: 'flutter' }, 140),
      fr({ face: 'sad', arm: 'shrug', leaf: 'droop' }, 600),
      fr({ face: 'idle', leaf: 'rest' }, 300),
    ]
  },
  wake: {
    label: 'Wakes up: yawn and stretch', btn: 'Wake up', frames: [
      fr({ face: 'sleep', leaf: 'droop', zzz: 2 }, 500),
      fr({ face: 'sleepBreath', squash: 1, leaf: 'droop', zzz: 3 }, 500),
      fr({ face: 'yawn', arm: 'tuck', squash: -1, leaf: 'down' }, 260),
      fr({ face: 'yawn', arm: 'cheerWide', leaf: 'up' }, 520, -1),
      fr({ face: 'blink', arm: 'cheer', leaf: 'flutter' }, 120, -1),
      fr({ face: 'halfBlink', arm: 'rest', leaf: 'rest' }, 140),
      fr({ face: 'idle', arm: 'rest', leaf: 'rest', gleam: 2 }, 600),
    ]
  },
  ping: {
    label: 'Rings a bell (new notification)', btn: 'Notify → Ping', frames: [
      fr({ face: 'happy', arm: 'holdUp', prop: 'bell', propArg: [0], leaf: 'up', fx2: 'ring', fxFrame: 0 }, 160, -1),
      fr({ face: 'happy', arm: 'holdUp', prop: 'bell', propArg: [1], leaf: 'flutter', fx2: 'ring', fxFrame: 1 }, 160),
      fr({ face: 'happy', arm: 'holdUp', prop: 'bell', propArg: [-1], leaf: 'up', fx2: 'ring', fxFrame: 0 }, 160, -1),
      fr({ face: 'happy', arm: 'holdUp', prop: 'bell', propArg: [1], leaf: 'flutter', fx2: 'ring', fxFrame: 1 }, 160),
      fr({ face: 'idle', arm: 'holdUp', prop: 'bell', propArg: [0], leaf: 'rest' }, 520),
    ]
  },
  carry: {
    label: 'Carries a parcel (goods received)', btn: 'Goods → Carry',
    frames: WALK({ arm: 'carry', prop: 'box', face: 'determined' }),
  },
  peek: {
    label: 'Peeks in the box (empty list)', btn: 'Empty → Peek', frames: [
      fr({ face: 'curious', bodyDx: 1, shiftX: 1, leaf: 'rest' }, 300),
      fr({ face: 'down', bodyDx: 2, shiftX: 2, squash: 1, leaf: 'tiltL' }, 520, 1),
      fr({ face: 'blink', bodyDx: 2, shiftX: 2, squash: 1, leaf: 'tiltL' }, 110, 1),
      fr({ face: 'down', bodyDx: 2, shiftX: 2, squash: 1, leaf: 'tiltL' }, 420, 1),
      fr({ face: 'curious', bodyDx: 1, shiftX: 1, leaf: 'flutter', fx: 'qmark' }, 520),
      fr({ face: 'nervous', arm: 'shrug', leaf: 'down' }, 600),
    ]
  },
  plug: {
    label: 'Holds an unplugged cable (offline)', btn: 'Offline → Plug', frames: [
      fr({ face: 'surprised', arm: 'plug', prop: 'plug', fx2: 'spark', fxFrame: 0, leaf: 'up' }, 200),
      fr({ face: 'nervous', arm: 'plug', prop: 'plug', fx2: 'spark', fxFrame: 1, leaf: 'flutter', fx: 'sweat' }, 200),
      fr({ face: 'surprised', arm: 'plug', prop: 'plug', fx2: 'spark', fxFrame: 0, leaf: 'up' }, 200),
      fr({ face: 'nervous', arm: 'plug', prop: 'plug', leaf: 'rest', fx: 'sweat' }, 420),
    ]
  },
  love: {
    label: 'Thanks you (feedback sent)', btn: 'Thanks → Heart', frames: [
      fr({ face: 'happy', arm: 'tuck', squash: -1, leaf: 'down' }, 160),
      fr({ face: 'happy', arm: 'rest', leaf: 'up', fx2: 'heart' }, 260, -1),
      fr({ face: 'wink', arm: 'rest', leaf: 'flutter', fx2: 'heart' }, 420),
      fr({ face: 'happy', arm: 'thumbsUp', leaf: 'rest' }, 520),
    ]
  },
});
ANIMS.walkPlug = { label: 'walk with plug', hidden: true, frames: WALK({ arm: 'plug', prop: 'plug', face: 'determined' }) };

// -------------------------------------------------------------------- scenes
const SW = 80, SH = 44;
const SPAL = Object.assign({}, ORIG_SCENES.scenePal, {
  a: '#9b97b8', b: '#5d587c', c: '#b8a2f5', d: '#8fd9cc', e: '#ffc061', f: '#f3f0fa', g: '#4bd18a',
  h: '#3a3550', i: '#e6e2f2', k: '#6d3fd6', l: '#ffd35a', m: '#2fb36b', p: '#8f68ea', s: '#ffe066', x: '#d8d3ea', y: '#7d76a6'
});

function sceneCanvas() { return Array.from({ length: SH }, () => Array(SW).fill('.')); }
function sput(g, x, y, c) { if (x >= 0 && x < SW && y >= 0 && y < SH) g[y][x] = c; }
function srect(g, x0, y0, x1, y1, c) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) sput(g, x, y, c); }
function soutline(g) {
  const out = g.map(r => r.slice());
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++)
    if (g[y][x] === '.' && [[1,0],[-1,0],[0,1],[0,-1]].some(([a, b]) => { const v = g[y + b] && g[y + b][x + a]; return v && v !== '.'; })) out[y][x] = 'o';
  return out;
}
function withFloor(objects) {
  const g = soutline(objects);
  srect(g, 0, 37, SW - 1, SH - 1, 'F');
  for (let x = 0; x < SW; x++) if (g[36][x] === '.') g[36][x] = 'D';
  for (let x = 0; x < SW; x += 13) { sput(g, x, 40, 'D'); sput(g, x + 4, 40, 'D'); }
  return g.map(r => r.join(''));
}

function drawShelf() {
  const g = sceneCanvas();
  srect(g, 46, 4, 47, 35, 'b'); srect(g, 76, 4, 77, 35, 'b');
  [12, 22, 32].forEach(y => { srect(g, 46, y, 77, y, 'a'); srect(g, 46, y + 1, 77, y + 1, 'b'); });
  const bins = [[49, 6, 'c'], [56, 6, 'd'], [63, 6, 'e'], [70, 6, 'c'], [49, 16, 'e'], [70, 16, 'd'], [49, 26, 'd'], [56, 26, 'c'], [63, 26, 'e'], [70, 26, 'c']];
  bins.forEach(([x, y, c]) => { srect(g, x, y, x + 5, y + 5, c); srect(g, x + 1, y + 2, x + 3, y + 2, 'w'); });
  return withFloor(g);
}
function drawLockedDoor() {
  const g = sceneCanvas();
  srect(g, 54, 3, 73, 35, 'J'); srect(g, 56, 5, 71, 35, 'H'); srect(g, 57, 6, 70, 35, 'I');
  srect(g, 58, 20, 69, 31, 'H'); srect(g, 59, 21, 68, 30, 'I');
  srect(g, 61, 9, 66, 14, 'X'); srect(g, 62, 8, 65, 15, 'X'); srect(g, 62, 11, 65, 12, 'w');
  srect(g, 58, 18, 59, 19, 'A');
  srect(g, 75, 17, 78, 26, 'M'); srect(g, 76, 18, 77, 19, 'R');
  [[76, 21], [77, 21], [76, 23], [77, 23]].forEach(([x, y]) => srect(g, x, y, x, y, 'N'));
  return withFloor(g);
}
function drawSocket() {
  const g = sceneCanvas();
  srect(g, 64, 22, 71, 30, 'i'); srect(g, 66, 25, 66, 27, 'J'); srect(g, 69, 25, 69, 27, 'J');
  return withFloor(g);
}
function drawCalendar() {
  const g = sceneCanvas();
  srect(g, 44, 4, 77, 31, 'w'); srect(g, 44, 4, 77, 9, 'k');
  [48, 56, 65, 73].forEach(x => { srect(g, x, 2, x, 5, 'J'); });
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) {
    const x = 46 + c * 6, y = 11 + r * 5;
    srect(g, x, y, x + 4, y + 3, r === 2 && c === 2 ? 'l' : 'x');
  }
  return withFloor(g);
}
function drawProgress() {
  const g = sceneCanvas();
  srect(g, 40, 18, 77, 27, 'J'); srect(g, 41, 19, 76, 26, 'f');
  srect(g, 52, 10, 65, 15, 'y'); srect(g, 53, 11, 64, 14, 'C');
  srect(g, 57, 15, 60, 17, 'y');
  return withFloor(g);
}
function drawInbox() {
  const g = sceneCanvas();
  srect(g, 50, 27, 75, 35, 'p'); srect(g, 52, 27, 73, 29, 'k'); srect(g, 50, 33, 75, 35, 'k');
  return withFloor(g);
}
function drawNap() {
  const g = sceneCanvas();
  // A desk with a monitor, a mug and a wall clock.
  srect(g, 42, 24, 77, 25, 'T'); srect(g, 42, 26, 77, 26, 'U');
  srect(g, 45, 27, 46, 35, 'Y'); srect(g, 73, 27, 74, 35, 'Y');
  srect(g, 50, 9, 69, 21, 'J'); srect(g, 52, 11, 67, 19, 'R');
  srect(g, 58, 22, 61, 23, 'J'); srect(g, 55, 23, 64, 23, 'J');
  srect(g, 71, 19, 74, 23, 'w'); srect(g, 75, 20, 75, 22, 'w');
  srect(g, 71, 2, 77, 8, 'w'); srect(g, 72, 1, 76, 9, 'w'); srect(g, 70, 3, 78, 7, 'w');
  sput(g, 74, 5, 'J');
  return withFloor(g);
}
function drawDock() {
  const g = sceneCanvas();
  srect(g, 62, 24, 77, 35, 'B'); srect(g, 62, 24, 77, 25, 'E'); srect(g, 69, 24, 70, 35, 'E');
  srect(g, 64, 28, 67, 31, 'w');
  srect(g, 66, 14, 76, 23, 'b'); srect(g, 66, 14, 76, 14, 'B'); srect(g, 70, 14, 71, 23, 'B');
  return withFloor(g);
}

const BASE = {
  shelf: drawShelf(), door: drawLockedDoor(), socket: drawSocket(), calendar: drawCalendar(),
  progress: drawProgress(), nap: drawNap(), inbox: drawInbox(), dock: drawDock(),
  rack: ORIG_SCENES.scenes.serverError.rows, box: ORIG_SCENES.scenes.empty.rows, signIn: ORIG_SCENES.scenes.signIn.rows,
};

/** Scene overlays: animated pixels drawn over the background on each tick. state = { tick, flags, ax } */
const OVER = {
  shelf({ tick }) {
    // The empty slot holds a blinking question mark.
    if (tick % 4 < 2) return [[60, 15, 'k'], [61, 15, 'k'], [62, 15, 'k'], [62, 16, 'k'], [61, 17, 'k'], [61, 19, 'k']];
    return [];
  },
  door({ tick }) { const c = tick % 2 ? 'X' : 'R'; return [[76, 18, c], [77, 18, c], [76, 19, c], [77, 19, c]]; },
  rack({ tick }) {
    const px = [];
    const sc = BASE.rack;
    const lift = tick % 4;
    sc.forEach((row, y) => [...row].forEach((c, x) => {
      if (c === 'K' && y - lift >= 0) px.push([x, y - lift, 'K']);
      if (c === 'X' && tick % 2 === 0) px.push([x, y, 'X']);
    }));
    if (tick % 6 === 0) px.push([50, 24, 's'], [49, 23, 's'], [50, 22, 's']);
    return px;
  },
  box({ tick }) { return tick % 4 === 1 ? [[63, 16, 'K'], [65, 15, 'K'], [68, 16, 'K']] : []; },
  signIn({ tick }) { return tick % 2 ? [[59, 28, 'O'], [60, 28, 'O'], [61, 28, 'O'], [58, 29, 'O'], [62, 29, 'O']] : []; },
  socket({ tick, flags, ax }) {
    const px = [];
    const led = flags.plugged ? 'g' : (tick % 2 ? 'X' : 'R');
    px.push([67, 23, led], [68, 23, led]);
    const cable = (x0, y0) => {
      for (let y = y0; y <= 35; y++) px.push([x0, y, 'h']);
      const xa = Math.min(x0, 63), xb = Math.max(x0, 63);
      for (let x = xa; x <= xb; x++) px.push([x, 35, 'h']);
      for (let y = 31; y <= 35; y++) px.push([63, y, 'h']);
    };
    if (flags.plugged) { px.push([65, 26, 'H'], [66, 26, 'H'], [67, 26, 'H']); for (let y = 27; y <= 35; y++) px.push([63, y, 'h']); for (let x = 63; x <= 66; x++) px.push([x, 27, 'h']); for (let x = 0; x <= 63; x++) px.push([x, 35, 'h']); }
    else cable(ax + 30, 29);
    return px;
  },
  calendar({ tick, flags }) {
    if (!flags.checked) return [];
    const tickPx = [[59, 23], [60, 24], [61, 23], [62, 22], [63, 21]];
    return tickPx.slice(0, Math.min(tickPx.length, flags.checked)).map(([x, y]) => [x, y, 'm']);
  },
  progress({ tick }) {
    const px = []; const n = tick % 12;
    for (let i = 0; i < Math.min(n, 10); i++) for (let y = 20; y <= 25; y++) for (let x = 42 + i * 3.5 | 0; x <= (42 + i * 3.5 | 0) + 2; x++) px.push([x, y, 'p']);
    if (tick % 2) px.push([55, 12, 'w'], [56, 12, 'w'], [57, 12, 'w']); else px.push([58, 12, 'w'], [59, 12, 'w'], [60, 12, 'w']);
    return px;
  },
  inbox({ tick }) {
    const px = []; const t = tick % 8;
    const env = (x, y) => { for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) px.push([x + i, y + j, 'w']); px.push([x + 1, y + 1, 'k'], [x + 2, y + 2, 'k'], [x + 3, y + 2, 'k'], [x + 4, y + 1, 'k']); };
    env(54, 26 - Math.min(t, 6)); if (t > 3) env(64, 26 - Math.min(t - 3, 4));
    if (t >= 6) px.push([74, 22, 'x'], [75, 22, 'x'], [74, 23, 'x'], [75, 23, 'x']);
    return px;
  },
  nap({ tick, flags }) {
    const px = [];
    // Clock hands: the minute hand goes round.
    const hands = [[74, 4], [75, 4], [75, 5], [75, 6], [74, 6], [73, 6], [73, 5], [73, 4]];
    px.push([74, 3, 'J'], hands[tick % 8].concat('J'));
    // Mug steam.
    if (tick % 2) px.push([72, 17, 'K'], [73, 16, 'K']); else px.push([73, 17, 'K'], [72, 16, 'K']);
    if (flags.awake) {
      for (let y = 11; y <= 19; y++) for (let x = 52; x <= 67; x++) px.push([x, y, 'C']);
      for (let x = 54; x <= 62; x++) px.push([x, 13, 'w']);
      for (let x = 54; x <= 65; x++) px.push([x, 15, 'w']);
      for (let x = 54; x <= 59; x++) px.push([x, 17, 'w']);
    } else {
      // Screen saver: a dot drifts across the dark screen.
      const path = [[54, 12], [57, 14], [60, 16], [63, 18], [65, 15], [62, 13], [58, 17], [55, 15]];
      const [x, y] = path[tick % path.length];
      px.push([x, y, 'p'], [x + 1, y, 'p']);
    }
    return px;
  },
  dock({ flags }) {
    if (!flags.dropped) return [];
    const px = [];
    for (let y = 30; y <= 35; y++) for (let x = 40; x <= 52; x++) px.push([x, y, y === 30 || y === 35 ? 'E' : 'B']);
    for (let y = 30; y <= 35; y++) { px.push([46, y, 'E']); }
    return px;
  },
};

// Scene scripts: segments the actor plays in order, then the loop starts again.
// { anim, loops, x: [from, to] (walk), flags: {...} set while the segment plays }
const SCENES2 = [
  { id: 'notFound', title: '404 · Page not found', where: 'Unknown route', bg: 'shelf', y: 7,
    script: [{ anim: 'walk', x: [-26, 10] }, { anim: 'search', loops: 2, x: [10, 10] }, { anim: 'look', x: [10, 10] }] },
  { id: 'forbidden', title: '403 · No access', where: 'Pages you are not allowed to open', bg: 'door', y: 7,
    script: [{ anim: 'walk', x: [-26, 22] }, { anim: 'knock', loops: 2, x: [22, 22] }, { anim: 'shakeNo', x: [22, 22] }, { anim: 'idle', x: [22, 22] }] },
  { id: 'serverError', title: '500 · Something broke', where: 'Server errors', bg: 'rack', y: 7,
    script: [{ anim: 'oops', x: [12, 12] }, { anim: 'signature', x: [12, 12] }, { anim: 'working', loops: 2, x: [12, 12] }] },
  { id: 'empty', title: 'Empty list', where: 'Tables and lists with no rows', bg: 'box', y: 7,
    script: [{ anim: 'look', x: [8, 8] }, { anim: 'peek', x: [8, 8] }] },
  { id: 'loading', title: 'Loading · Syncing', where: 'App start, route loading, imports', bg: 'progress', y: 7,
    script: [{ anim: 'working', loops: 4, x: [6, 6] }] },
  { id: 'booked', title: 'Booking confirmed', where: 'Bench, room or equipment booked', bg: 'calendar', y: 7,
    script: [{ anim: 'walk', x: [-26, 8] }, { anim: 'signature', x: [8, 8], flags: { checked: 2 } }, { anim: 'cheer', x: [8, 8], flags: { checked: 5 } }] },
  { id: 'received', title: 'Goods received', where: 'Requisitions and store deliveries', bg: 'dock', y: 7,
    script: [{ anim: 'carry', x: [-26, 14] }, { anim: 'idle', x: [14, 14], flags: { dropped: true }, frames: 4 }, { anim: 'cheer', x: [14, 14], flags: { dropped: true } }] },
  { id: 'notify', title: 'New notification', where: 'Inbox, ticket replies, approvals', bg: 'inbox', y: 7,
    script: [{ anim: 'ping', loops: 2, x: [10, 10] }, { anim: 'idle', x: [10, 10] }] },
  { id: 'signIn', title: 'Sign-in', where: 'Login and redirect', bg: 'signIn', y: 7,
    script: [{ anim: 'walk', x: [-26, 8] }, { anim: 'wave', x: [8, 8] }, { anim: 'idle', x: [8, 8] }] },
  { id: 'sleep', title: 'Quiet for 2 minutes', where: 'Corner buddy naps at the desk, wakes when you move or type', bg: 'nap', y: 7,
    script: [{ anim: 'sleep', loops: 3, x: [8, 8] }, { anim: 'wake', x: [8, 8], flags: { awake: true } }, { anim: 'idle', x: [8, 8], flags: { awake: true } }] },
];

/** Expands a script into a flat list of steps: frame, actor x, flags. */
function expandScript(scene) {
  const steps = [];
  scene.script.forEach(seg => {
    // Segments before the one marked loop play once as an intro; the rest repeat.
    if (seg.loop) steps.loopStart = steps.length;
    const frames = ANIMS[seg.anim].frames;
    const flags = seg.flags || {};
    if (seg.path) {
      // Hop or climb along a list of [x, y offset] points.
      seg.path.forEach(([x, yo], k) => steps.push({ f: frames[k % frames.length], x, yo, k, flags, ms: 90 }));
      return;
    }
    const [x0, x1] = seg.x || [0, 0];
    const yo = seg.yo || 0;
    if (x0 !== x1) {
      const n = Math.abs(x1 - x0), dir = Math.sign(x1 - x0);
      for (let i = 0; i <= n; i++) steps.push({ f: frames[i % frames.length], x: x0 + dir * i, yo, k: i, flags, ms: 85 });
    } else {
      const loops = seg.loops || 1;
      const list = seg.frames ? frames.slice(0, seg.frames) : frames;
      let k = 0;
      for (let l = 0; l < loops; l++) list.forEach(f => steps.push({ f, x: x0, yo, k: k++, n: loops * list.length, flags, ms: f.ms }));
    }
  });
  return steps;
}

function charRects(f, x, y) { return rects(f.g, PAL, x, y + (f.dy || 0)); }

function sceneSvg(scene, step, tick, s) {
  const bgKey = scene.bg;
  let skip = null;
  if (bgKey === 'rack') skip = k => k !== 'K' && k !== 'X';
  let svg = rects(BASE[bgKey], SPAL, 0, 0, skip);
  const over = (OVER[bgKey] || (() => []))({ tick, flags: step.flags, ax: step.x, ay: scene.y + (step.yo || 0), k: step.k || 0, n: step.n || 1 });
  const behind = over;
  svg += behind.map(([x, y, c]) => `<rect x="${x}" y="${y}" width="1" height="1" fill="${SPAL[c]}"/>`).join('');
  svg += charRects(step.f, step.x, scene.y + (step.yo || 0));
  if (OVER_FRONT[bgKey]) svg += OVER_FRONT[bgKey]({ tick, flags: step.flags, ax: step.x, k: step.k || 0, n: step.n || 1 }).map(([x, y, c]) => `<rect x="${x}" y="${y}" width="1" height="1" fill="${SPAL[c]}"/>`).join('');
  return `<svg class="px" width="${SW * s}" height="${SH * s}" viewBox="0 0 ${SW} ${SH}">${svg}</svg>`;
}

// ===================================================================================
// More scenes: connection states, lab operations, waiting and moments.
// ===================================================================================
const OVER_FRONT = {
  // The tossed file flies from the hand into the importer slot.
  importer({ flags, k }) {
    if (flags.done) return [];
    const phase = k % 5;
    const at = [null, null, [52, 8], [58, 6], [64, 13]][phase];
    if (!at) return [];
    const [x, y] = at, px = [];
    for (let j = -1; j <= 5; j++) for (let i = -1; i <= 4; i++) {
      const edge = i === -1 || i === 4 || j === -1 || j === 5;
      px.push([x + i, y + j, edge ? 'o' : (j === 1 || j === 3) && i < 3 ? 'x' : 'w']);
    }
    return px;
  },
};

Object.assign(PROPS, {
  key(g, tilt = 0) {
    const ox = 24 + tilt;
    [' yyy ', 'y   y', ' yyy ', '  Y  ', '  YY ', '  Y  ', '  YY '].forEach((r, j) =>
      [...r].forEach((c, i) => c !== ' ' && put(g, ox + i, 6 + j, c)));
    put(g, 25 + tilt, 5, 'c'); put(g, 26 + tilt, 5, 'c'); put(g, 27 + tilt, 5, 'c');
  },
  doc(g) {
    rect(g, 24, 6, 29, 12, 'w');
    rect(g, 25, 8, 28, 8, 'h'); rect(g, 25, 10, 27, 10, 'h');
    put(g, 29, 6, 'h');
  },
  wrench(g, tilt = 0) {
    const rows = tilt ? ['h h ', ' hhh', '  h ', ' h  ', 'h   '] : ['h h', 'hhh', ' h ', ' h ', ' h '];
    rows.forEach((r, j) => [...r].forEach((c, i) => c !== ' ' && put(g, 28 + i, 13 + j, c === 'h' ? (j < 2 ? 'h' : 'H') : c)));
  },
});

Object.assign(FX, {
  steam(out, f) { (f % 2 ? [[29,4],[30,3]] : [[30,4],[29,3]]).forEach(([x, y]) => put(out, x, y, 'h')); },
});

Object.assign(ANIMS, {
  keyGrab: {
    label: 'Takes a key off the hook', btn: 'Keys → Take key', frames: [
      fr({ face: 'determined', arm: 'holdUp', leaf: 'up' }, 260, -1),
      fr({ face: 'happy', arm: 'holdUp', prop: 'key', propArg: [0], leaf: 'flutter' }, 220, -1),
      fr({ face: 'happy', arm: 'holdUp', prop: 'key', propArg: [1], leaf: 'rest', fx: 'ok' }, 180),
      fr({ face: 'happy', arm: 'holdUp', prop: 'key', propArg: [-1], leaf: 'up' }, 180),
      fr({ face: 'wink', arm: 'holdUp', prop: 'key', propArg: [0], leaf: 'rest' }, 520),
    ]
  },
  toss: {
    label: 'Drops a file into the importer', btn: 'Import → Toss', frames: [
      fr({ face: 'determined', arm: 'holdUp', prop: 'doc', leaf: 'rest' }, 220),
      fr({ face: 'determined', arm: 'holdUp', prop: 'doc', squash: 1, leaf: 'down' }, 160),
      fr({ face: 'happy', arm: 'waveFar', leaf: 'up' }, 160, -1),
      fr({ face: 'happy', arm: 'waveLow', leaf: 'flutter' }, 200),
      fr({ face: 'idle', arm: 'rest', leaf: 'rest' }, 260),
    ]
  },
  fix: {
    label: 'Fixes equipment with a wrench', btn: 'Repair → Fix', frames: [
      fr({ face: 'determined', arm: 'knockB', prop: 'wrench', propArg: [0], goggles: 'down', leaf: 'rest' }, 180),
      fr({ face: 'determined', arm: 'knockA', prop: 'wrench', propArg: [1], goggles: 'down', leaf: 'flutter', fx2: 'spark', fxFrame: 0 }, 140),
      fr({ face: 'determined', arm: 'knockB', prop: 'wrench', propArg: [0], goggles: 'down', leaf: 'rest' }, 180),
      fr({ face: 'determined', arm: 'knockA', prop: 'wrench', propArg: [1], goggles: 'down', leaf: 'up', fx2: 'spark', fxFrame: 1 }, 140),
    ]
  },
  tapFoot: {
    label: 'Taps a foot, waiting', btn: 'Timeout → Tap foot', frames: [
      fr({ face: 'determined', arm: 'tuck', feet: 'stand', leaf: 'rest' }, 200),
      fr({ face: 'determined', arm: 'tuck', feet: 'liftR', leaf: 'down' }, 140),
      fr({ face: 'determined', arm: 'tuck', feet: 'stand', leaf: 'rest' }, 200),
      fr({ face: 'determined', arm: 'tuck', feet: 'liftR', leaf: 'down' }, 140),
      fr({ face: 'curious', arm: 'tuck', feet: 'stand', shiftX: 1, leaf: 'rest' }, 420),
      fr({ face: 'blink', arm: 'tuck', feet: 'stand', shiftX: 1, leaf: 'rest' }, 120),
    ]
  },
  point: {
    label: 'Points at an alarm', btn: 'Alert → Point', frames: [
      fr({ face: 'surprised', arm: 'plug', leaf: 'up', fx2: 'excl' }, 260, -1),
      fr({ face: 'surprised', arm: 'plug', leaf: 'flutter' }, 200),
      fr({ face: 'surprised', arm: 'plug', leaf: 'up', fx2: 'excl' }, 260, -1),
      fr({ face: 'nervous', arm: 'plug', leaf: 'rest', fx: 'sweat' }, 420),
    ]
  },
  plugLook: { label: 'plug look', hidden: true, frames: [
    fr({ face: 'curious', shiftX: -1, arm: 'plug', prop: 'plug', leaf: 'tiltL' }, 520),
    fr({ face: 'blink', shiftX: 0, arm: 'plug', prop: 'plug', leaf: 'rest' }, 120),
    fr({ face: 'curious', shiftX: 1, arm: 'plug', prop: 'plug', leaf: 'flutter', fx: 'qmark' }, 620),
    fr({ face: 'sad', arm: 'plug', prop: 'plug', leaf: 'droop', fx: 'sweat' }, 520),
  ] },
  reachPlug: { label: 'reach', hidden: true, frames: [
    fr({ face: 'determined', arm: 'plug', leaf: 'rest' }, 260),
  ] },
  tug: { label: 'Tugs the plug out', btn: 'Offline → Unplug', frames: [
    fr({ face: 'determined', arm: 'plug', bodyDx: -1, leaf: 'flutter' }, 170),
    fr({ face: 'blink', arm: 'plug', bodyDx: -2, squash: 1, leaf: 'down', fx: 'sweat' }, 200),
    fr({ face: 'determined', arm: 'plug', bodyDx: -1, leaf: 'up' }, 150),
    fr({ face: 'blink', arm: 'plug', bodyDx: -2, squash: 1, leaf: 'down', fx: 'sweat' }, 240),
  ] },
  stumbleBack: { label: 'stumble back', hidden: true, frames: [
    fr({ face: 'surprised', arm: 'plug', prop: 'plug', feet: 'jump', leaf: 'up' }, 90),
    fr({ face: 'surprised', arm: 'plug', prop: 'plug', feet: 'jump', leaf: 'flutter' }, 90),
    fr({ face: 'surprised', arm: 'plug', prop: 'plug', feet: 'jump', leaf: 'up' }, 90),
    fr({ face: 'surprised', arm: 'plug', prop: 'plug', feet: 'jump', leaf: 'flutter' }, 90),
    fr({ face: 'surprised', arm: 'plug', prop: 'plug', feet: 'jump', leaf: 'rest' }, 90),
    fr({ face: 'nervous', arm: 'plug', prop: 'plug', feet: 'wide', squash: -1, leaf: 'down' }, 260),
  ] },
  noticePlug: { label: 'notice with plug', hidden: true, frames: [
    fr({ face: 'nervous', arm: 'plug', prop: 'plug', leaf: 'rest' }, 300),
    fr({ face: 'curious', shiftX: 1, arm: 'plug', prop: 'plug', leaf: 'rest' }, 420),
    fr({ face: 'surprised', shiftX: 1, arm: 'plug', prop: 'plug', leaf: 'up', fx2: 'excl' }, 460, -1),
    fr({ face: 'down', arm: 'plug', prop: 'plug', leaf: 'down', fx: 'sweat' }, 520),
  ] },
  pushIn: { label: 'push in', hidden: true, frames: [
    fr({ face: 'determined', arm: 'plug', prop: 'plug', leaf: 'rest' }, 220),
    fr({ face: 'determined', arm: 'plug', squash: 1, leaf: 'down' }, 200),
  ] },
  trip: { label: 'Trips over a cable', hidden: true, frames: [
    fr({ face: 'idle', shiftX: 1, feet: 'liftR', arm: 'swingA', leaf: 'rest' }, 130),
    fr({ face: 'surprised', feet: 'liftR', arm: 'cheerWide', bodyDx: 1, leaf: 'up' }, 140, -1),
    fr({ face: 'surprised', feet: 'jump', arm: 'cheer', bodyDx: 2, leaf: 'flutter', fx: 'sweat' }, 150, -2),
    fr({ face: 'surprised', feet: 'jump', arm: 'cheerWide', bodyDx: 1, leaf: 'up' }, 150, -2),
    fr({ face: 'nervous', feet: 'wide', arm: 'tuck', squash: -1, leaf: 'down' }, 220, 0),
    fr({ face: 'nervous', feet: 'stand', arm: 'rest', leaf: 'rest' }, 240),
  ] },
  notice: { label: 'Notices what happened', hidden: true, frames: [
    fr({ face: 'curious', shiftX: 1, leaf: 'rest' }, 420),
    fr({ face: 'surprised', shiftX: 1, leaf: 'up', fx2: 'excl' }, 420, -1),
    fr({ face: 'down', leaf: 'down' }, 480),
  ] },
  pickUp: { label: 'Picks up the plug', hidden: true, frames: [
    fr({ face: 'down', arm: 'tuck', squash: 1, leaf: 'down' }, 260, 1),
    fr({ face: 'nervous', arm: 'plug', prop: 'plug', leaf: 'rest', fx: 'sweat' }, 420),
  ] },
  hop: { label: 'hop', hidden: true, frames: [fr({ face: 'happy', arm: 'cheer', feet: 'jump', leaf: 'down' }, 90)] },
});

// ------------------------------------------------------------------ backgrounds
Object.assign(SPAL, { u: '#ffe9a8', v: '#c8c1e3', z: '#ff9fb0' });

function drawRouter() {
  const g = sceneCanvas();
  srect(g, 48, 28, 77, 29, 'T'); srect(g, 48, 30, 77, 30, 'U');
  srect(g, 50, 31, 51, 35, 'Y'); srect(g, 74, 31, 75, 35, 'Y');
  srect(g, 56, 22, 71, 27, 'M'); srect(g, 56, 22, 71, 22, 'N');
  srect(g, 58, 16, 58, 21, 'J'); srect(g, 69, 16, 69, 21, 'J');
  srect(g, 57, 24, 58, 25, 'J');
  srect(g, 1, 25, 6, 31, 'i'); srect(g, 3, 27, 4, 29, 'J');
  return withFloor(g);
}
function drawKeys() {
  const g = sceneCanvas();
  srect(g, 46, 3, 77, 31, 'b'); srect(g, 48, 5, 75, 29, 'f');
  srect(g, 48, 16, 75, 16, 'v');
  [51, 58, 65, 72].forEach(x => { sput(g, x, 6, 'J'); sput(g, x, 18, 'J'); });
  srect(g, 59, 31, 64, 35, 'b');
  return withFloor(g);
}
function drawImport() {
  const g = sceneCanvas();
  srect(g, 54, 20, 77, 35, 'p'); srect(g, 56, 20, 75, 23, 'k');
  srect(g, 58, 26, 73, 30, 'f');
  srect(g, 64, 4, 67, 8, 'w'); srect(g, 62, 8, 69, 8, 'w'); srect(g, 63, 9, 68, 9, 'w'); srect(g, 64, 10, 67, 10, 'w'); srect(g, 65, 11, 66, 11, 'w');
  return withFloor(g);
}
function drawPodium() {
  const g = sceneCanvas();
  srect(g, 37, 32, 49, 35, 'v'); srect(g, 50, 29, 63, 35, 'l'); srect(g, 64, 33, 76, 35, 'd');
  // 1, 2, 3 on the fronts
  srect(g, 56, 31, 56, 34, 'w'); sput(g, 55, 32, 'w');
  srect(g, 42, 33, 44, 33, 'w'); sput(g, 44, 34, 'w'); srect(g, 42, 35, 44, 35, 'w');
  srect(g, 69, 34, 71, 34, 'w'); sput(g, 71, 35, 'w');
  // A trophy on a little stand to the right
  srect(g, 70, 20, 74, 22, 'l'); srect(g, 71, 23, 73, 23, 'l'); srect(g, 72, 24, 72, 25, 'Y'); srect(g, 70, 26, 74, 27, 'Y');
  sput(g, 69, 21, 'l'); sput(g, 75, 21, 'l');
  return withFloor(g);
}
function drawBench() {
  const g = sceneCanvas();
  srect(g, 44, 26, 77, 27, 'T'); srect(g, 44, 28, 77, 28, 'U');
  srect(g, 46, 29, 47, 35, 'Y'); srect(g, 74, 29, 75, 35, 'Y');
  srect(g, 54, 12, 74, 25, 'M'); srect(g, 56, 14, 66, 23, 'R');
  srect(g, 58, 16, 64, 16, 'A'); srect(g, 58, 19, 62, 19, 'C'); srect(g, 58, 21, 64, 21, 'P');
  srect(g, 68, 15, 72, 17, 'N');
  srect(g, 50, 14, 52, 25, 'N');
  return withFloor(g);
}
function drawHourglass() {
  const g = sceneCanvas();
  srect(g, 54, 5, 70, 6, 'b'); srect(g, 54, 34, 70, 35, 'b');
  srect(g, 55, 7, 55, 33, 'Y'); srect(g, 69, 7, 69, 33, 'Y');
  for (let y = 7; y <= 33; y++) {
    const half = y <= 20 ? Math.max(1, 6 - Math.floor((y - 7) / 2.4)) : Math.max(1, 6 - Math.floor((33 - y) / 2.4));
    srect(g, 62 - half, y, 62 + half, y, 'q');
  }
  return withFloor(g);
}
function drawGauge() {
  const g = sceneCanvas();
  srect(g, 62, 3, 66, 26, 'w'); srect(g, 60, 26, 68, 32, 'w');
  for (let y = 6; y <= 24; y += 3) srect(g, 68, y, 70, y, 'J');
  srect(g, 69, 6, 71, 7, 'X');
  srect(g, 50, 12, 56, 16, 'M'); srect(g, 52, 8, 54, 11, 'R');
  srect(g, 53, 17, 53, 35, 'J');
  return withFloor(g);
}

Object.assign(BASE, {
  router: drawRouter(), keys: drawKeys(), importer: drawImport(), podium: drawPodium(),
  bench: drawBench(), hourglass: drawHourglass(), gauge: drawGauge(),
});

// ------------------------------------------------------------------ animated overlays
const box = (x0, y0, x1, y1, c, px) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) px.push([x, y, c]); };

Object.assign(OVER, {
  socket({ tick, flags, ax, k }) {
    const px = [];
    const plugged = flags.cable === 'in';
    const led = plugged ? 'g' : (tick % 2 ? 'X' : 'R');
    px.push([67, 23, led], [68, 23, led]);
    if (plugged) {
      // The plug sits in the socket and its cable drops to the floor, then runs off to the left.
      box(65, 24, 70, 28, 'N', px); box(65, 28, 70, 28, 'M', px);
      for (let y = 29; y <= 35; y++) px.push([67, y, 'h']);
      for (let xx = 0; xx <= 67; xx++) px.push([xx, 35, 'h']);
    } else {
      // Unplugged: the socket is empty, the cable runs from the left edge up to the plug in the hand.
      const hx = ax + 30;
      for (let y = 29; y <= 35; y++) px.push([hx, y, 'h']);
      for (let xx = 0; xx <= hx; xx++) px.push([xx, 35, 'h']);
    }
    if (flags.spark && k < 3) [[63, 23], [62, 25], [72, 24], [73, 22], [64, 21], [71, 21]].forEach(([a, b]) => px.push([a, b, 's']));
    if (flags.online && tick % 2) [[63, 21], [72, 21], [62, 24], [73, 24]].forEach(([a, b]) => px.push([a, b, 'g']));
    return px;
  },
  router({ tick, flags, k, n, ax }) {
    const px = [];
    const state = flags.cable === 'pop' ? (k < 2 ? 'online' : 'offline') : (flags.state || 'offline');
    // The network cable runs from the wall jack on the left. Offline, its plug is out of the
    // router and in the mango's hand; back online, it is pushed into the router's port.
    const cable = (pts) => pts.forEach(([x0, y0, x1, y1]) => box(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1), 'h', px));
    const line = (x0, y0, x1, y1) => {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
      for (let i = 0; i <= n; i++) px.push([Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 'h']);
    };
    // Along the floor the cable has a small loop, the snag the mango trips on.
    const floorRun = (xEnd) => {
      cable([[4, 30, 4, 35]]);
      for (let xx = 4; xx <= xEnd; xx++) {
        if (xx >= 34 && xx <= 37 && xEnd > 37) px.push([xx, xx === 34 || xx === 37 ? 35 : 34, 'h']);
        else px.push([xx, 35, 'h']);
      }
    };
    const plugAt = (x0, y0) => box(x0, y0, x0 + 2, y0 + 1, 'N', px);
    const ARC = [[53, 20], [50, 17], [47, 19], [45, 25], [43, 33]];
    let mode = flags.cable;
    if (mode === 'pop') mode = k < 2 ? 'in' : 'fly';
    if (mode === 'pick') mode = k < 1 ? 'floor' : 'hand';
    if (mode === 'in') {
      plugAt(54, 24); px.push([57, 24, 'h'], [57, 25, 'h']);
      floorRun(47); cable([[47, 25, 47, 35], [47, 25, 53, 25]]);
    } else if (mode === 'fly') {
      const [fx, fy] = ARC[Math.min(k - 2, ARC.length - 1)];
      floorRun(40); line(40, 35, fx, fy + 1); plugAt(fx, fy);
      if (k <= 3) px.push([57, 22, 's'], [58, 21, 's'], [56, 21, 's'], [59, 23, 's']);
    } else if (mode === 'floor') {
      floorRun(42); plugAt(43, 34);
    } else if (mode === 'hand') {
      const hx = ax + 29;
      cable([[hx, 29, hx, 35], [4, 35, hx, 35], [4, 30, 4, 35]]);
    }
    const bars = [[62, 13, 15], [65, 11, 15], [68, 9, 15]];
    let lit = 0, col = 'p';
    if (state === 'offline') { lit = Math.min(3, tick % 6); col = 'p'; }
    else if (state === 'connecting') { lit = Math.min(3, Math.floor((k / Math.max(1, n - 1)) * 3.99)); col = 'l'; }
    else { lit = 3; col = 'g'; }
    bars.forEach(([x, y0, y1], i) => box(x, y0, x + 1, y1, i < lit ? col : 'x', px));
    if (state === 'offline' && tick % 6 >= 4) {
      [[71, 9], [72, 10], [73, 11], [73, 9], [71, 11]].forEach(([x, y]) => px.push([x, y, 'X']));
    }
    const led = state === 'online' ? 'g' : state === 'connecting' ? (tick % 2 ? 'l' : 'x') : (tick % 2 ? 'X' : 'R');
    px.push([59, 25, 'g'], [60, 25, 'g'], [63, 25, led], [64, 25, led], [67, 25, state === 'online' ? 'g' : 'R'], [68, 25, state === 'online' ? 'g' : 'R']);
    if (state === 'online' && tick % 2) px.push([57, 15, 's'], [70, 15, 's'], [56, 14, 's'], [71, 14, 's']);
    return px;
  },
  keys({ flags }) {
    const px = [];
    const tags = ['c', 'd', 'e', 'l', 'd', 'c', 'l', 'e'];
    [51, 58, 65, 72].forEach((x, i) => [6, 18].forEach((y, r) => {
      if (flags.taken && r === 0 && i === 0) return;
      const t = tags[i + r * 4];
      box(x - 1, y + 1, x + 1, y + 2, t, px);
      px.push([x, y + 3, 'H'], [x, y + 4, 'H'], [x + 1, y + 4, 'H'], [x, y + 5, 'H'], [x + 1, y + 6, 'H'], [x, y + 6, 'H']);
    }));
    return px;
  },
  importer({ tick, flags, k, n }) {
    const px = [];
    if (flags.busy) {
      // A segment runs along the slot: working, with no claim about how far along.
      const at = 59 + ((k * 2) % 11);
      box(at, 27, at + 3, 29, 'k', px);
    } else {
      const pct = flags.done ? 1 : (k / Math.max(1, n));
      box(59, 27, 59 + Math.round(13 * pct), 29, flags.done ? 'g' : 'k', px);
    }
    if (flags.done) [[63, 14], [64, 15], [65, 16], [66, 15], [67, 14], [68, 13]].forEach(([x, y]) => px.push([x, y, 'm']));
    else if (tick % 2) px.push([65, 12, 'w'], [66, 12, 'w']);
    return px;
  },
  podium({ tick, flags }) {
    if (!flags.won) return [];
    const px = [];
    const cols = ['l', 'c', 'd', 'e', 'z', 'k'];
    for (let i = 0; i < 18; i++) {
      const x = (i * 13 + 7) % 78 + 1, y = (i * 7 + tick * 2) % 30;
      px.push([x, y, cols[i % cols.length]]);
    }
    return px;
  },
  bench({ tick, flags }) {
    const px = [];
    const led = flags.fixed ? 'g' : (tick % 2 ? 'X' : 'R');
    box(69, 19, 71, 20, led, px);
    if (flags.fixing && tick % 3 === 0) px.push([53, 18, 's'], [52, 17, 's'], [53, 20, 's']);
    if (!flags.fixed) px.push([57 + (tick % 8), 15, 'K']);
    return px;
  },
  hourglass({ tick }) {
    const px = [];
    const t = tick % 26;
    // Sand: the top empties while the bottom fills, with a falling stream.
    for (let y = 9 + Math.floor(t / 2.2); y <= 18; y++) {
      const half = Math.max(0, 5 - Math.floor((y - 7) / 2.4));
      box(62 - half, y, 62 + half, y, 'A', px);
    }
    for (let y = 33 - Math.floor(t / 2.6); y <= 33; y++) {
      const half = Math.max(0, 5 - Math.floor((33 - y) / 2.4));
      box(62 - half, y, 62 + half, y, 'A', px);
    }
    if (t < 24) for (let y = 19; y <= 32 - Math.floor(t / 2.6); y++) if ((y + tick) % 2) px.push([62, y, 'A']);
    return px;
  },
  gauge({ tick }) {
    const px = [];
    const level = 24 - (tick % 14) - 4;
    box(63, Math.max(5, level), 65, 27, 'X', px);
    box(61, 27, 67, 31, 'X', px);
    const on = tick % 2;
    box(52, 8, 54, 11, on ? 'X' : 'R', px);
    if (on) [[50, 8], [49, 7], [56, 8], [57, 7], [50, 10], [56, 10]].forEach(([x, y]) => px.push([x, y, 's']));
    return px;
  },
});

// The old socket scene loops while the device is unplugged; it is no longer "fixed" in the loop.
// ------------------------------------------------------------------ scenes
const hopPath = (x0, x1, yEnd, height) => {
  const pts = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([Math.round(x0 + (x1 - x0) * t), Math.round(yEnd * t - height * Math.sin(Math.PI * t))]);
  }
  return pts;
};

SCENES2.forEach(s => {
  s.cat = { notFound: 'errors', forbidden: 'errors', serverError: 'errors', empty: 'waiting', loading: 'waiting',
    booked: 'ops', received: 'ops', notify: 'moments', signIn: 'moments', sleep: 'waiting' }[s.id];
});

SCENES2.push(
  { id: 'offline', cat: 'errors', title: 'Offline · Connection lost', where: 'Intro once: the mango walks to the wall socket and tugs the plug out; the light goes red. Then it loops holding the loose plug for as long as the app is offline.', bg: 'socket', y: 7,
    script: [
      { anim: 'walk', x: [-26, 36], flags: { cable: 'in' } },
      { anim: 'reachPlug', x: [36, 36], flags: { cable: 'in' } },
      { anim: 'tug', x: [36, 36], flags: { cable: 'in' } },
      { anim: 'stumbleBack', path: [[34, -2], [31, -3], [28, -3], [25, -2], [23, -1], [22, 0]], flags: { cable: 'hand', spark: true } },
      { anim: 'noticePlug', x: [22, 22], flags: { cable: 'hand' } },
      { anim: 'plug', loops: 2, x: [22, 22], flags: { cable: 'hand' }, loop: true },
      { anim: 'plugLook', x: [22, 22], flags: { cable: 'hand' } },
    ] },
  { id: 'backOnline', cat: 'errors', title: 'Back online', where: 'Plays once when the connection returns: the mango pushes the plug back into the socket, the light turns green, and it cheers.', bg: 'socket', y: 7,
    script: [
      { anim: 'plug', x: [22, 22], flags: { cable: 'hand' } },
      { anim: 'walkPlug', x: [22, 36], flags: { cable: 'hand' } },
      { anim: 'pushIn', x: [36, 36], flags: { cable: 'in' } },
      { anim: 'cheer', path: [[35, 0], [34, 0], [33, 0], [32, 0], [31, 0], [30, 0], [30, 0], [30, 0]], flags: { cable: 'in', online: true } },
      { anim: 'idle', x: [30, 30], flags: { cable: 'in', online: true } },
    ] },
  { id: 'session', cat: 'errors', title: 'Session expired', where: 'Signed out after a long break; asks you to sign in again.', bg: 'hourglass', y: 7,
    script: [{ anim: 'tapFoot', loops: 3, x: [14, 14] }, { anim: 'look', x: [14, 14] }] },
  { id: 'deviceOffline', cat: 'ops', title: 'Equipment not reporting', where: 'Lab monitoring: a device stopped sending data. The cable is loose; the light stays red.', bg: 'socket', y: 7,
    script: [{ anim: 'plug', loops: 3, x: [10, 10], flags: { cable: 'hand' } }, { anim: 'look', x: [10, 10], flags: { cable: 'hand' } }] },
  { id: 'alert', cat: 'ops', title: 'Monitoring alert', where: 'A sensor is over its limit: temperature climbing, beacon flashing.', bg: 'gauge', y: 7,
    script: [{ anim: 'oops', x: [16, 16] }, { anim: 'point', loops: 3, x: [16, 16] }] },
  { id: 'maintenance', cat: 'ops', title: 'Repair done', where: 'Service desk: a maintenance ticket closed. The mango fixes the unit and the light turns green.', bg: 'bench', y: 7,
    script: [{ anim: 'walk', x: [-26, 22] }, { anim: 'fix', loops: 3, x: [22, 22], flags: { fixing: true } }, { anim: 'cheer', x: [22, 22], flags: { fixed: true } }, { anim: 'idle', x: [22, 22], flags: { fixed: true } }] },
  { id: 'keys', cat: 'ops', title: 'Key handed out', where: 'Key locker: a key is checked out to you.', bg: 'keys', y: 7,
    script: [{ anim: 'walk', x: [-26, 20] }, { anim: 'keyGrab', x: [20, 20], flags: { taken: true } }, { anim: 'idle', x: [20, 20], flags: { taken: true } }] },
  // Shown while a real import runs, next to the real progress bar, so the machine's own bar only
  // shows activity (a moving segment), never a made-up percentage.
  { id: 'import', cat: 'waiting', title: 'Importing a workbook', where: 'Data import, while the import runs: files go into the machine.', bg: 'importer', y: 7,
    script: [{ anim: 'toss', loops: 2, x: [22, 22], flags: { busy: true } }] },
  { id: 'imported', cat: 'waiting', title: 'Workbook imported', where: 'Data import, once the rows are saved: a tick on the machine and a cheer.', bg: 'importer', y: 7,
    script: [{ anim: 'cheer', x: [22, 22], flags: { done: true } }] },
  { id: 'leaderboard', cat: 'moments', title: 'Top of the leaderboard', where: 'Leaderboard and games: you reached first place.', bg: 'podium', y: 7,
    script: [{ anim: 'walk', x: [-26, 10] }, { anim: 'hop', path: hopPath(10, 41, -8, 6) }, { anim: 'cheer', loops: 2, x: [41, 41], yo: -8, flags: { won: true } }, { anim: 'idle', x: [41, 41], yo: -8, flags: { won: true } }] },
);

const CATS = [
  ['errors', 'Errors and connection'],
  ['ops', 'Lab operations'],
  ['waiting', 'Waiting and empty'],
  ['moments', 'Moments'],
];


// ===================================================================================
// Sign-in: the door starts closed. Pressing Log In plays signingIn: the mango taps its badge on
// the reader, the light turns green, the door swings open and the mango waves you in.
// ===================================================================================
Object.assign(PROPS, {
  // An ID badge held up in the forward hand (arm 'knockA').
  badge(g) {
    for (let y = 13; y <= 19; y++) for (let x = 27; x <= 31; x++) {
      const edge = x === 27 || x === 31 || y === 13 || y === 19;
      put(g, x, y, edge ? 'o' : y === 14 ? 'v' : 'w');
    }
    put(g, 29, 16, 'S'); put(g, 29, 17, 'S'); put(g, 28, 18, 'l'); put(g, 30, 18, 'l');
  },
});
Object.assign(ANIMS, {
  badgeTap: { label: 'Taps a badge on the reader', btn: 'Sign in → Badge', frames: [
    fr({ face: 'determined', arm: 'knockB', leaf: 'rest' }, 200),
    fr({ face: 'determined', arm: 'knockA', prop: 'badge', leaf: 'flutter' }, 420),
  ] },
  badgeOk: { label: 'badge accepted', hidden: true, frames: [
    fr({ face: 'happy', arm: 'knockA', prop: 'badge', leaf: 'up' }, 420, -1),
  ] },
  standHappy: { label: 'stands, pleased', hidden: true, frames: [
    fr({ face: 'happy', arm: 'rest', leaf: 'rest' }, 200),
  ] },
});

// The closed door: the open sign-in picture with the leaf shut, no light on the floor, reader off.
const DOOR = { x0: 54, x1: 75, y0: 5, y1: 35 };
function drawLeaf(px, from) {
  for (let y = DOOR.y0; y <= DOOR.y1; y++) for (let x = from; x <= DOOR.x1; x++) {
    const w = DOOR.x1 - from;
    const inset = w > 8 && x > from + 2 && x < DOOR.x1 - 2 && ((y >= 8 && y <= 18) || (y >= 22 && y <= 32));
    const insetEdge = inset && (x === from + 3 || x === DOOR.x1 - 3 || y === 8 || y === 18 || y === 22 || y === 32);
    px.push([x, y, x === from ? 'H' : insetEdge ? 'H' : inset ? 'T' : 'I']);
  }
  if (DOOR.x1 - from > 4) px.push([from + 2, 20, 'A'], [from + 2, 21, 'A']);
}
BASE.gate = (() => {
  const g = BASE.signIn.map((r) => [...r]);
  const px = []; drawLeaf(px, DOOR.x0);
  px.forEach(([x, y, c]) => { g[y][x] = c; });
  for (let y = 37; y < SH; y++) for (let x = 0; x < SW; x++) if (g[y][x] === 'O') g[y][x] = 'F';
  for (let x = 45; x <= 47; x++) g[21][x] = 'M';
  return g.map((r) => r.join(''));
})();
OVER.gate = ({ tick, flags }) => {
  const px = [];
  const open = flags.open || 0;
  if (open) {
    // Reveal the lit doorway from the latch side; the leaf narrows towards its hinge.
    const reveal = [0, 6, 12, 22][open];
    const orig = BASE.signIn;
    for (let y = DOOR.y0; y <= DOOR.y1; y++) for (let x = DOOR.x0; x < DOOR.x0 + reveal; x++) px.push([x, y, orig[y][x]]);
    if (open < 3) drawLeaf(px, DOOR.x0 + reveal);
    else for (let y = DOOR.y0; y <= DOOR.y1; y++) for (let x = DOOR.x0; x <= DOOR.x1; x++) px.push([x, y, orig[y][x]]);
    // Light spills onto the floor as the door opens.
    for (let y = 37; y < SH; y++) for (let x = 0; x < SW; x++) if (orig[y][x] === 'O' && (open === 3 || x < DOOR.x0 + reveal)) px.push([x, y, 'O']);
  }
  // Reader light: a slow amber blink while waiting, green once the badge is read.
  const led = flags.granted ? 'Z' : tick % 4 < 2 ? 'A' : 'M';
  for (let x = 45; x <= 47; x++) px.push([x, 21, led]);
  // Beep: short green rays above the reader.
  if (flags.beep) px.push([46, 16, 'Z'], [46, 17, 'Z'], [42, 17, 'Z'], [43, 18, 'Z'], [50, 17, 'Z'], [49, 18, 'Z']);
  return px;
};
{
  const signIn = SCENES2.find((sc) => sc.id === 'signIn');
  signIn.bg = 'gate';
  signIn.where = 'Login page, before Log In';
  const open = (n) => ({ granted: true, open: n });
  SCENES2.push({ id: 'signingIn', title: 'Signing in', where: 'Login page, after Log In', bg: 'gate', y: 7,
    script: [
      { anim: 'walk', x: [8, 15] },
      { anim: 'badgeTap', x: [15, 15] },
      { anim: 'badgeOk', x: [15, 15], flags: { granted: true, beep: true } },
      { anim: 'standHappy', x: [15, 15], flags: open(1) },
      { anim: 'standHappy', x: [15, 15], flags: open(2) },
      { anim: 'standHappy', x: [15, 15], flags: open(3) },
      { anim: 'cheer', x: [15, 15], flags: open(3) },
      { anim: 'wave', x: [15, 15], flags: open(3) },
      { anim: 'idle', x: [15, 15], flags: open(3) },
    ] });
}

export { PAL, SPAL, ANIMS, SCENES2, BASE, OVER, OVER_FRONT, expandScript };
