const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const resetButton = document.getElementById('reset');

const WIDTH = 12;
const DEPTH = 12;
const TILE_W = 64;
const TILE_H = 32;
const BLOCK_H = 24;
const ORIGIN_X = canvas.width / 2;
const ORIGIN_Y = 100;
const MAX_HEIGHT = 3;
const BOT_COUNT = 44;
const GROUND_COLOR = '#8bc34a';
const TYPE_COLORS = [
  { top: '#7ec850', left: '#5a9e36', right: '#478a2a' },
  { top: '#a0703c', left: '#7c5028', right: '#63401f' },
  { top: '#9aa0a6', left: '#747a80', right: '#5f656a' }
];
const BOT_COLORS = ['#ef5350', '#ab47bc', '#5c6bc0', '#29b6f6', '#26a69a', '#9ccc65', '#ffca28', '#ff7043'];

let world = [];
let player = { x: 5, y: 5 };
let bots = [];
let pickables = [];

function shuffled(cells) {
  const result = [...cells];
  let seed = 42;
  for (let i = result.length - 1; i > 0; i--) {
    seed = (seed * 16807) % 2147483647;
    const j = seed % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function createWorld() {
  world = Array.from({ length: DEPTH }, (_, y) =>
    Array.from({ length: WIDTH }, (_, x) => {
      let height = 0;
      if ((x * 7 + y * 11) % 17 === 0) height = 1;
      if ((x * 5 + y * 3) % 29 === 0) height = 2;
      return { x, y, height, type: (x + y) % 3 };
    })
  );
  for (let y = 4; y <= 6; y++) {
    for (let x = 4; x <= 6; x++) {
      world[y][x].height = 0;
    }
  }
  player = { x: 5, y: 5 };
  const candidates = world.flat().filter(cell =>
    cell.height === 0 && (cell.x !== player.x || cell.y !== player.y)
  );
  bots = shuffled(candidates).slice(0, BOT_COUNT).map((cell, index) => ({
    x: cell.x,
    y: cell.y,
    color: BOT_COLORS[index % BOT_COLORS.length]
  }));
}

function project(x, y, z) {
  return {
    x: ORIGIN_X + (x - y) * TILE_W / 2,
    y: ORIGIN_Y + (x + y) * TILE_H / 2 - z * BLOCK_H
  };
}

function polygon(points, fill, stroke = 'rgba(0, 0, 0, 0.12)') {
  ctx.beginPath();
  points.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function topPoints(cell, z) {
  const { x, y } = cell;
  return [project(x, y, z), project(x + 1, y, z), project(x + 1, y + 1, z), project(x, y + 1, z)];
}

function drawCell(cell) {
  const colors = TYPE_COLORS[cell.type];
  const top = topPoints(cell, cell.height);
  if (cell.height > 0) {
    const { x, y } = cell;
    const left = [project(x, y + 1, cell.height), project(x + 1, y + 1, cell.height), project(x + 1, y + 1, 0), project(x, y + 1, 0)];
    const right = [project(x + 1, y, cell.height), project(x + 1, y + 1, cell.height), project(x + 1, y + 1, 0), project(x + 1, y, 0)];
    polygon(left, colors.left);
    polygon(right, colors.right);
    pickables.push({ cell, points: left }, { cell, points: right });
  }
  polygon(top, cell.height > 0 ? colors.top : GROUND_COLOR);
  pickables.push({ cell, points: top });
}

function drawBot(bot) {
  const point = project(bot.x + 0.5, bot.y + 0.5, 0);
  ctx.fillStyle = bot.color;
  ctx.fillRect(point.x - 6, point.y - 24, 12, 12);
  ctx.fillStyle = '#263238';
  ctx.fillRect(point.x - 6, point.y - 12, 12, 12);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(point.x - 3, point.y - 21, 2, 2);
  ctx.fillRect(point.x + 1, point.y - 21, 2, 2);
}

function drawPlayer() {
  const point = project(player.x + 0.5, player.y + 0.5, 0);
  ctx.fillStyle = '#ffcc80';
  ctx.fillRect(point.x - 8, point.y - 30, 16, 16);
  ctx.fillStyle = '#3949ab';
  ctx.fillRect(point.x - 8, point.y - 14, 16, 14);
  ctx.fillStyle = '#111111';
  ctx.fillRect(point.x - 4, point.y - 26, 2, 2);
  ctx.fillRect(point.x + 2, point.y - 26, 2, 2);
}

function render() {
  pickables = [];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const cells = world.flat().sort((a, b) => (a.x + a.y) - (b.x + b.y) || a.x - b.x);
  cells.forEach(drawCell);
  bots.forEach(drawBot);
  drawPlayer();
  const blocks = world.flat().filter(cell => cell.height > 0).length;
  status.textContent = `Position: ${player.x}, ${player.y} | Blocks: ${blocks} | Bots: ${bots.length}`;
}

function pointInPolygon(point, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i];
    const b = points[j];
    const intersects = (a.y > point.y) !== (b.y > point.y) &&
      point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x;
    if (intersects) inside = !inside;
  }
  return inside;
}

function pickCell(event) {
  const rect = canvas.getBoundingClientRect();
  const point = {
    x: (event.clientX - rect.left) * canvas.width / rect.width,
    y: (event.clientY - rect.top) * canvas.height / rect.height
  };
  for (let i = pickables.length - 1; i >= 0; i--) {
    if (pointInPolygon(point, pickables[i].points)) return pickables[i].cell;
  }
  return null;
}

function botAt(x, y, except = null) {
  return bots.some(bot => bot !== except && bot.x === x && bot.y === y);
}

function moveBots() {
  const directions = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  bots.forEach(bot => {
    const [dx, dy] = directions[Math.floor(Math.random() * directions.length)];
    const x = bot.x + dx;
    const y = bot.y + dy;
    if (x < 0 || x >= WIDTH || y < 0 || y >= DEPTH) return;
    if (world[y][x].height !== 0) return;
    if (x === player.x && y === player.y) return;
    if (botAt(x, y, bot)) return;
    bot.x = x;
    bot.y = y;
  });
  render();
}

canvas.addEventListener('click', event => {
  const cell = pickCell(event);
  if (!cell || cell.height === 0) return;
  cell.height--;
  render();
});

canvas.addEventListener('contextmenu', event => {
  event.preventDefault();
  const cell = pickCell(event);
  if (!cell || cell.height >= MAX_HEIGHT) return;
  if (cell.x === player.x && cell.y === player.y) return;
  if (botAt(cell.x, cell.y)) return;
  cell.height++;
  render();
});

const moves = {
  arrowup: [0, -1],
  w: [0, -1],
  arrowdown: [0, 1],
  s: [0, 1],
  arrowleft: [-1, 0],
  a: [-1, 0],
  arrowright: [1, 0],
  d: [1, 0]
};

window.addEventListener('keydown', event => {
  const key = event.key.toLowerCase();
  if (key === 'r') {
    createWorld();
    render();
    return;
  }
  const move = moves[key];
  if (!move) return;
  event.preventDefault();
  const x = player.x + move[0];
  const y = player.y + move[1];
  if (x >= 0 && x < WIDTH && y >= 0 && y < DEPTH && world[y][x].height === 0 && !botAt(x, y)) {
    player.x = x;
    player.y = y;
    render();
  }
});

resetButton.addEventListener('click', () => {
  createWorld();
  render();
});

createWorld();
render();
setInterval(moveBots, 500);
