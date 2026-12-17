type Point = { x: number; y: number };
const order = [5, 14, 2, 11, 0, 9, 7, 12, 3, 10, 4, 15, 1, 8, 6, 13];
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const ease = (value: number) => { const p = clamp(value); return p * p * (3 - 2 * p); };
export const SHOT_INTERVAL = .68;
export const FIRE_TIME = .34;

export function gridPoint(cell: number): Point {
  return { x: cell % 4 / 3, y: Math.floor(cell / 4) / 3 };
}

export function getDrillState(seconds: number) {
  const turn = Math.floor(Math.max(0, seconds) / SHOT_INTERVAL);
  const phase = Math.max(0, seconds) % SHOT_INTERVAL;
  const cell = (offset: number) => order[(turn + offset + order.length) % order.length];
  const target = gridPoint(cell(0));
  const origin = gridPoint(cell(-1));
  const progress = ease(phase / .26);
  const targets = [{ cell: cell(1), scale: 1 }, { cell: cell(2), scale: 1 }];
  if (phase < FIRE_TIME) targets.push({ cell: cell(0), scale: 1 });
  else if (phase >= FIRE_TIME + .08) targets.push({ cell: cell(3), scale: ease((phase - FIRE_TIME - .08) / .12) });
  return {
    targets, target, phase, turn,
    previous: gridPoint(cell(-1)),
    cursor: { x: origin.x + (target.x - origin.x) * progress, y: origin.y + (target.y - origin.y) * progress },
  };
}

function polygon(ctx: CanvasRenderingContext2D, points: Point[], fill: string) {
  ctx.beginPath();
  points.forEach((point, index) => index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y));
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

function surface(ctx: CanvasRenderingContext2D, corners: Point[], columns: number, rows: number, colors: string[]) {
  const project = (u: number, v: number) => ({
    x: (1 - v) * ((1 - u) * corners[0].x + u * corners[1].x) + v * ((1 - u) * corners[3].x + u * corners[2].x),
    y: (1 - v) * ((1 - u) * corners[0].y + u * corners[1].y) + v * ((1 - u) * corners[3].y + u * corners[2].y),
  });
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      polygon(ctx, [project(col / columns, row / rows), project((col + 1) / columns, row / rows),
        project((col + 1) / columns, (row + 1) / rows), project(col / columns, (row + 1) / rows)], colors[(row + col) % 2]);
    }
  }
}

export function drawRoom(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.clip();
  const p = (a: number, b: number) => ({ x: x + a * w, y: y + b * h });
  const a = p(.14, .16), b = p(.86, .16), c = p(.86, .76), d = p(.14, .76);
  surface(ctx, [p(0, 0), p(1, 0), b, a], 14, 5, ["#4c565d", "#465158"]);
  surface(ctx, [p(0, 0), a, d, p(0, 1)], 4, 10, ["#343f48", "#303b44"]);
  surface(ctx, [b, p(1, 0), p(1, 1), c], 4, 10, ["#303b44", "#2c3740"]);
  surface(ctx, [a, b, c, d], 14, 8, ["#45515b", "#404c56"]);
  surface(ctx, [d, c, p(1, 1), p(0, 1)], 14, 6, ["#60686b", "#545e63"]);
  const shade = ctx.createRadialGradient(x + w * .5, y + h * .35, 0, x + w * .5, y + h * .5, w * .64);
  shade.addColorStop(0, "#10202b00"); shade.addColorStop(1, "#07121b70");
  ctx.fillStyle = shade; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#b4d3e51a"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(c.x, c.y); ctx.stroke();
  ctx.restore();
}

function sphere(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, floor: number) {
  ctx.save();
  const shadow = ctx.createRadialGradient(x + radius * .4, floor, 0, x + radius * .4, floor, radius * 2);
  shadow.addColorStop(0, "#06101970"); shadow.addColorStop(1, "#06101900");
  ctx.fillStyle = shadow; ctx.beginPath(); ctx.ellipse(x + radius * .4, floor, radius * 2, radius * .42, 0, 0, Math.PI * 2); ctx.fill();
  const fill = ctx.createRadialGradient(x - radius * .35, y - radius * .38, 0, x, y, radius);
  fill.addColorStop(0, "#bfffff"); fill.addColorStop(.24, "#4ce9f0"); fill.addColorStop(.7, "#13c5d8"); fill.addColorStop(1, "#087e96");
  ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function crosshair(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); ctx.lineCap = "round";
  for (const [color, width] of [["#05131c", 3.2], ["#f1ffff", 1.2]] as const) {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    for (const [a, b, c, d] of [[-9, 0, -3, 0], [3, 0, 9, 0], [0, -9, 0, -3], [0, 3, 0, 9]]) {
      ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke();
    }
  }
  ctx.fillStyle = "#fff"; ctx.fillRect(-.7, -.7, 1.4, 1.4); ctx.restore();
}

export function drawShatter(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, age: number) {
  if (age < 0 || age > .48) return;
  const progress = age / .48;
  ctx.save(); ctx.globalAlpha *= 1 - ease((progress - .45) / .55);
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4 + .2;
    const distance = radius * (2.5 + i % 3 * .65) * progress;
    ctx.save(); ctx.translate(x + Math.cos(angle) * distance, y + Math.sin(angle) * distance - radius * progress + radius * 2.7 * progress * progress);
    ctx.rotate(angle + (i % 2 ? 1 : -1) * progress * 2.3);
    const size = radius * (.54 + i % 3 * .09) * (1 - progress * .25);
    const fill = ctx.createLinearGradient(-size, -size, size, size);
    fill.addColorStop(0, "#b5ffff"); fill.addColorStop(.3, "#38e6ef"); fill.addColorStop(1, "#078b9f");
    ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(-size * .3, -size * .3);
    ctx.quadraticCurveTo(size * .5, -size * 1.1, size * .8, -size * .1);
    ctx.quadraticCurveTo(size * .7, size * .5, -size * .5, size * .55); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#b6ffff80"; ctx.lineWidth = .8; ctx.stroke(); ctx.restore();
  }
  ctx.restore();
}

export function drawAimScene(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, seconds: number, mode: "flick" | "tracking" = "flick") {
  drawRoom(ctx, x, y, width, height);
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, width, height, 12); ctx.clip();
  const point = (p: Point) => ({ x: x + width * (.25 + p.x * .5), y: y + height * (.27 + p.y * .37) });
  const radius = Math.min(width * .029, height * .047);
  const floor = y + height * .86;
  if (mode === "tracking") {
    const target = point({ x: .5 + Math.sin(seconds * .85) * .46, y: .5 + Math.sin(seconds * 1.2) * .3 });
    sphere(ctx, target.x, target.y, radius, floor);
    crosshair(ctx, target.x, target.y, Math.max(.65, radius / 20));
  } else {
    const state = getDrillState(seconds);
    for (const item of state.targets) {
      const target = point(gridPoint(item.cell));
      if (item.scale > 0) sphere(ctx, target.x, target.y, radius * item.scale, floor);
    }
    const target = point(state.target), previous = point(state.previous), cursor = point(state.cursor);
    drawShatter(ctx, target.x, target.y, radius, state.phase - FIRE_TIME);
    if (state.turn > 0) drawShatter(ctx, previous.x, previous.y, radius, SHOT_INTERVAL + state.phase - FIRE_TIME);
    crosshair(ctx, cursor.x, cursor.y, Math.max(.65, radius / 20));
  }
  ctx.restore();
}

export function drawInteractiveDrill(ctx: CanvasRenderingContext2D, width: number, height: number, seconds: number, mode: "flick" | "tracking", cells: number[], cursor: Point | null, burst?: {cell:number;age:number},visual?:{reduced?:boolean;spawn?:{cell:number;age:number}}) {
  drawRoom(ctx,0,0,width,height);
  ctx.save();ctx.fillStyle="hsl(205 35% 78% / .14)";ctx.fillRect(0,0,width,height);ctx.restore();
  const position=(p:Point)=>({x:width*(.25+p.x*.5),y:height*(.27+p.y*.37)});
  const radius=Math.min(width*.029,height*.047);
  const targets=mode==="tracking"?[{x:.5+Math.sin(seconds*.85)*.46,y:.5+Math.sin(seconds*1.2)*.3}]:cells.map(gridPoint);
  ctx.save();ctx.strokeStyle='hsl(190 80% 80% / .32)';ctx.lineWidth=1;
  for(let i=0;i<=14;i++){ctx.beginPath();ctx.moveTo(width*(.14+i/14*.72),height*.76);ctx.lineTo(width*(i/14),height);ctx.stroke()}
  for(const depth of [.79,.84,.91,.99]){ctx.beginPath();ctx.moveTo(0,height*depth);ctx.lineTo(width,height*depth);ctx.stroke()}
  targets.forEach((p,index)=>{const target=position(p),scale=visual?.spawn?.cell===cells[index]&&!visual.reduced?ease(visual.spawn.age/.12):1;ctx.save();ctx.shadowColor='hsl(185 95% 65% / .8)';ctx.shadowBlur=16;sphere(ctx,target.x,target.y,radius*scale,height*.86);ctx.restore()});ctx.restore();
  if(burst&&!visual?.reduced){const target=position(gridPoint(burst.cell));drawShatter(ctx,target.x,target.y,radius,burst.age)}
  if(cursor)crosshair(ctx,cursor.x*width,cursor.y*height,Math.max(.65,radius/20));
}
export function hitTrainingTarget(cursor: Point, width: number, height: number, cell?:number, seconds=0) {
  const p=cell===undefined?{x:.5+Math.sin(seconds*.85)*.46,y:.5+Math.sin(seconds*1.2)*.3}:gridPoint(cell);
  const x=width*(.25+p.x*.5),y=height*(.27+p.y*.37);
  return Math.hypot(cursor.x*width-x,cursor.y*height-y)<=Math.min(width*.029,height*.047);
}
