"use strict";

// The moving pictures out of dots, as in the app: lib/dots of the app has
// more of them. Every movement follows from the time in seconds.

const [INK, MAIN, LIGHT, SUN, PALE] = [1, 2, 3, 4, 5];
const TURN = 2 * Math.PI;
const { sin, cos, abs, max, min, floor, trunc, round, hypot, ceil } = Math;

const mod = (value, by) => ((value % by) + by) % by;
const loop = (time, period, shift = 0) => mod((time + shift) / period, 1);
const part = (value, from, to) => min(1, max(0, (value - from) / (to - from)));
const soft = (value) => value * value * (3 - 2 * value);
const thrown = (value) => 4 * value * (1 - value);
const bounce = (time) => abs(sin(time));
const each = (count, draw) => { for (let i = 0; i < count; i++) draw(i); };

/** A sheet of dots that a scene is drawn on. Whatever falls beside it is left out. */
class DotGrid {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.dots = new Uint8Array(width * height);
    this.ground = height - 4;
    this.middle = width / 2;
    this.sky = 0;
  }

  dot(x, y, color) {
    const column = round(x);
    const row = round(y);
    if (column >= 0 && column < this.width && row >= 0 && row < this.height) this.dots[row * this.width + column] = color;
  }

  line(x0, y0, x1, y1, color, thick = 1) {
    const steps = max(1, ceil(hypot(x1 - x0, y1 - y0) * 1.5));
    for (let step = 0; step <= steps; step++) {
      const x = x0 + (x1 - x0) * step / steps;
      const y = y0 + (y1 - y0) * step / steps;
      this.dot(x, y, color);
      if (thick > 1) { this.dot(x + 1, y, color); this.dot(x, y + 1, color); }
      if (thick > 2) { this.dot(x - 1, y, color); this.dot(x, y - 1, color); }
    }
  }

  disc(x, y, radius, color) {
    for (let j = -radius; j <= radius; j++) for (let i = -radius; i <= radius; i++) {
      if (i * i + j * j <= radius * (radius + 0.4)) this.dot(x + i, y + j, color);
    }
  }

  rect(x, y, width, height, color) {
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) this.dot(x + i, y + j, color);
  }

  box(x, y, width, height, color) {
    this.line(x, y, x + width, y, color);
    this.line(x, y + height, x + width, y + height, color);
    this.line(x, y, x, y + height, color);
    this.line(x + width, y, x + width, y + height, color);
  }

  /** The ground, which slips away under somebody who is on the move. */
  floor(moved = 0) {
    each(this.width, (x) => {
      this.dot(x, this.ground + 1, LIGHT);
      if ((x + trunc(moved)) % 9 === 0) this.dot(x, this.ground + 3, PALE);
    });
  }

  stars(time) {
    each(trunc(this.width / 4), (i) => {
      if (sin(time * 1.4 + i * 1.7) <= -0.35) return;
      this.dot((i * 37 + 11) % this.width, (i * i * 7 + i * 5 + 3) % max(8, this.height - 24), i % 5 === 0 ? SUN : LIGHT);
    });
  }

  cloud(x, y) {
    this.disc(x, y, 3, PALE);
    this.disc(x + 5, y - 1, 4, PALE);
    this.disc(x + 10, y, 3, PALE);
  }

  /** The sky and what is far behind: sunny, night or rain. */
  day(time) {
    if (this.sky === 1) {
      this.stars(time);
      const [x, y] = [this.width - 16, 9];
      for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
        if (i * i + j * j <= 27 && (i - 3) ** 2 + (j + 2) ** 2 > 20) this.dot(x + i, y + j, SUN);
      }
      return;
    }
    each(3, (i) => this.cloud(mod(i * (this.width + 30) / 3 - time * (2 + i * 0.6), this.width + 30) - 15, 7 + i * 5));
    if (this.sky === 2) {
      each(trunc(this.width / 3), (i) => {
        const x = (i * 13 + 5) % this.width;
        const y = mod(i * 29 + time * 34, this.ground);
        this.line(x, y, x - 1, y + 2, LIGHT);
      });
      return;
    }
    const [x, y] = [this.width - 18, 10];
    this.disc(x, y, 4, SUN);
    each(8, (ray) => {
      const angle = ray * TURN / 8 + time * 0.25;
      const far = 7 + sin(time * 2 + ray) * 0.8;
      this.dot(x + cos(angle) * far, y + sin(angle) * far, SUN);
      this.dot(x + cos(angle) * (far + 1.4), y + sin(angle) * (far + 1.4), SUN);
    });
  }

  tree(x, time) {
    this.line(x, this.ground, x, this.ground - 8, INK, 2);
    const sway = sin(time * 1.3 + x) * 0.8;
    this.disc(x + sway, this.ground - 12, 5, LIGHT);
    this.disc(x + sway - 3, this.ground - 9, 3, LIGHT);
  }

  passingTrees(moved, time, apart = 40) {
    const count = trunc(this.width / apart) + 2;
    each(count, (i) => this.tree(mod(i * apart - moved, count * apart) - 14, time));
  }

  grass(time) {
    for (let x = 3; x < this.width; x += 11) {
      this.dot(x, this.ground, LIGHT);
      this.dot(x + 1 + sin(time * 2 + x) * 0.6, this.ground - 1, LIGHT);
    }
  }

  /** Somebody with their feet at x, y. A limb is [angle at the top, bend in the middle]. Returns the front hand. */
  person(x, y, size, { frontLeg = [0.08, 0], backLeg = [-0.08, 0], frontArm = [0.2, 0.3], backArm = [-0.2, 0.2], lean = 0, facing = 1, shirt = MAIN }, hip = size * 0.48) {
    const limb = (x0, y0, [angle, bend], length, color, thick) => {
      const x1 = x0 + facing * sin(angle) * length;
      const y1 = y0 + cos(angle) * length;
      const x2 = x1 + facing * sin(angle + bend) * length;
      const y2 = y1 + cos(angle + bend) * length;
      this.line(x0, y0, x1, y1, color, thick);
      this.line(x1, y1, x2, y2, color, thick);
      return [x2, y2];
    };
    const hipY = y - hip;
    limb(x, hipY, backLeg, size * 0.24, INK, 2);
    limb(x, hipY, frontLeg, size * 0.24, INK, 2);
    const body = size * 0.31;
    const neckX = x + facing * sin(lean) * body;
    const neckY = hipY - cos(lean) * body;
    limb(neckX, neckY + 1, backArm, size * 0.19, shirt, 1);
    this.line(x, hipY, neckX, neckY, shirt, 3);
    const hand = limb(neckX, neckY + 1, frontArm, size * 0.19, INK, 2);
    const head = max(2, round(size * 0.12));
    this.disc(neckX + facing * (sin(lean) * head + 0.4), neckY - head - 1, head, INK);
    return hand;
  }

  /** Somebody on a chair. */
  sitting(x, size, frontArm, backArm, lean) {
    const seat = this.ground - size * 0.28;
    this.rect(x - 5, seat, 9, 1, LIGHT);
    this.line(x - 5, this.ground, x - 5, this.ground - size * 0.7, LIGHT);
    this.line(x + 3, this.ground, x + 3, seat, LIGHT);
    this.person(x, this.ground, size, { frontLeg: [1.45, -1.4], backLeg: [1.3, -1.3], frontArm, backArm, lean }, size * 0.32);
  }

  ring(x, y, radius, color) {
    const count = max(8, round(radius * 7));
    each(count, (i) => this.dot(x + radius * cos(i * TURN / count), y + radius * sin(i * TURN / count), color));
  }
}

const scenes = [
  function classroom(g, time) {
    const { middle, ground } = g;
    g.floor();
    const x = middle - 20;
    const y = ground - 38;
    g.rect(x, y, 46, 23, INK);
    g.box(x - 1, y - 1, 48, 25, SUN);
    const written = loop(time, 6) * 1.3;
    each(3, (row) => each(trunc(part(written * 3, row, row + 1) * (34 - row * 7)), (i) => {
      if (i % 7 !== 5) g.dot(x + 6 + i, y + 5 + row * 6 + sin(i * 1.3 + row) * 1.2, 0);
    }));
    const [handX, handY] = g.person(middle - 32, ground, 28, { frontArm: [2 + sin(time * 5) * 0.15, 0.2], backArm: [-0.3, 0.5] });
    g.line(handX, handY, handX + 7, handY - 5, SUN);
    each(3, (i) => {
      const pupil = middle + 2 + i * 14;
      g.disc(pupil, ground - 11, 2, INK);
      g.line(pupil, ground - 8, pupil, ground - 2, i === 1 ? LIGHT : MAIN, 3);
      if (sin(time * 1.1 + i * 2.1) > 0.4) g.line(pupil + 2, ground - 7, pupil + 5, ground - 15, INK);
      g.rect(pupil - 5, ground - 3, 11, 1, INK);
    });
  },

  function treeReader(g, time) {
    const { middle, ground } = g;
    g.day(time);
    g.grass(time);
    g.floor();
    const x = middle + 12;
    g.line(x, ground, x, ground - 22, INK, 3);
    g.line(x, ground - 16, x + 8, ground - 24, INK, 2);
    const sway = sin(time * 1.1);
    for (const [dx, dy, size] of [[-10, -26, 7], [2, -32, 9], [14, -26, 7], [3, -23, 7]]) g.disc(x + dx + sway, ground + dy, size, LIGHT);
    each(5, (i) => {
      const fallen = loop(time, 6, i * 1.3);
      g.dot(x - 14 + i * 8 + sin(fallen * 9 + i) * 3, ground - 22 + fallen * 22, SUN);
    });
    g.person(x - 7, ground, 25, { frontLeg: [2.3, -2], backLeg: [1.6, -0.2], frontArm: [0.9, 1], backArm: [0.8, 1], lean: -0.12, facing: -1 }, 3);
    g.line(x - 15, ground - 10, x - 20, ground - 14, SUN, 2);
    g.line(x - 15, ground - 10, x - 13, ground - 15, SUN, 2);
  },

  function schoolBus(g, time) {
    const { middle, ground } = g;
    g.day(time);
    const moved = time * 14;
    g.passingTrees(moved * 0.6, time);
    g.floor(moved);
    const x = middle - 24;
    const y = ground - 6 - bounce(time * 7) * 0.8;
    g.rect(x, y - 19, 44, 20, SUN);
    g.rect(x + 44, y - 9, 7, 10, SUN);
    g.line(x, y - 5, x + 50, y - 5, INK);
    g.box(x, y - 19, 44, 20, INK);
    each(4, (i) => {
      const window = x + 4 + i * 10;
      g.rect(window, y - 15, 7, 7, PALE);
      g.disc(window + 3, y - 11 + bounce(time * 4 + i) * 1.2, 2, INK);
    });
    for (const wheel of [x + 10, x + 39]) {
      g.disc(wheel, ground - 4, 4, INK);
      g.disc(wheel, ground - 4, 1, PALE);
      g.dot(wheel + cos(moved / 4) * 3, ground - 4 + sin(moved / 4) * 3, LIGHT);
    }
  },

  function examHall(g, time) {
    const { middle, ground } = g;
    g.floor();
    g.ring(middle, ground - 36, 7, INK);
    g.line(middle, ground - 36, middle + sin(time * 0.2) * 3, ground - 36 - cos(time * 0.2) * 3, INK, 2);
    g.line(middle, ground - 36, middle + sin(time * 1.5) * 5, ground - 36 - cos(time * 1.5) * 5, SUN);
    each(3, (i) => {
      const x = middle - 34 + i * 27;
      g.sitting(x, 23, [1 + sin(time * 9 + i * 2) * 0.12, 0.5], [0.8, 0.7], 0.26);
      g.rect(x + 5, ground - 10, 13, 2, INK);
      g.line(x + 7, ground - 10, x + 7, ground, INK);
      g.line(x + 15, ground - 10, x + 15, ground, INK);
      g.rect(x + 8, ground - 12, 6, 1, SUN);
    });
  },

  function graduate(g, time) {
    const { middle, ground } = g;
    g.day(time);
    g.grass(time);
    g.floor();
    const at = loop(time, 2.8);
    const height = (shift) => thrown(part((at + shift) % 1, 0.15, 0.85));
    for (const [dx, shirt, shift] of [[-24, LIGHT, 0.15], [0, MAIN, 0], [24, LIGHT, 0.3]]) {
      const x = middle + dx;
      const high = height(shift);
      const size = dx === 0 ? 28 : 25;
      const cheer = 2.2 + min(1, high * 2) * 0.6;
      g.person(x, ground - high, size, { frontArm: [cheer, 0], backArm: [-cheer, 0], shirt });
      each(9, (i) => g.line(x - 1 - trunc(i / 3), ground - size * 0.55 + i, x + 2 + trunc(i / 3), ground - size * 0.55 + i, shirt));
      const capY = ground - size - 2 - high * 15;
      g.line(x - 5, capY, x + 6, capY, INK, 2);
      g.rect(x - 2, capY + 1, 5, 2, INK);
      g.line(x + 5, capY, x + 5, capY + 4, SUN);
    }
    each(14, (i) => g.dot((i * 23 + 5) % g.width, (i * 11 + time * 9) % ground, height(0) > 0.2 && i % 2 === 0 ? SUN : PALE));
  },

  function openBook(g, time) {
    const { middle, ground } = g;
    g.floor();
    const y = ground - 6;
    const arch = (i) => sin(i / 26 * Math.PI) * 4;
    for (const side of [-1, 1]) each(8, (row) => {
      for (let i = 0; i <= 26; i++) g.dot(middle + side * i, y - 3 + row - arch(i), row === 7 ? INK : PALE);
      if (row <= 5 && row % 2 === 1) for (let i = 5; i <= 21; i++) g.dot(middle + side * i, y - 3 + row - arch(i), LIGHT);
    });
    g.line(middle, y - 3, middle, y + 4, INK);
    const turned = part(loop(time, 4), 0.5, 0.8) * Math.PI;
    if (turned > 0 && turned < Math.PI) g.line(middle, y - 3, middle + cos(turned) * 24, y - 5 - sin(turned) * 18, MAIN, 2);
    const signs = [
      ["####", "  # ", " ## ", "# # ", "  # "],
      [" ## ", "#  #", "####", "#  #", "#  #"],
      ["### ", "#  #", "### ", "#  #", "### "],
      [" ###", "#   ", "#   ", "#   ", " ###"],
    ];
    each(7, (i) => {
      const risen = loop(time, 5, i * 0.72);
      const color = risen > 0.8 ? PALE : i % 2 === 0 ? MAIN : SUN;
      signs[i % 4].forEach((row, j) => [...row].forEach((sign, k) => {
        if (sign === "#") g.dot(middle - 28 + i * 8 + sin(risen * 6 + i) * 3 + k, y - 12 - risen * 26 + j, color);
      }));
    });
  },

  function rocket(g, time) {
    const { middle, ground, height } = g;
    g.stars(time);
    const at = loop(time, 7);
    const flown = part(at, 0.25, 0.9);
    const x = middle + (at > 0.12 && at < 0.3 ? sin(time * 40) * 0.7 : 0);
    const y = ground - flown * flown * (height + 24);
    g.floor();
    if (flown < 0.6) {
      g.line(middle + 15, ground, middle + 15, ground - 28, INK, 2);
      each(4, (i) => g.line(middle + 11, ground - 6 - i * 7, middle + 15, ground - 6 - i * 7, INK));
    }
    if (at > 0.12) {
      each(14, (i) => {
        const fire = loop(time, 0.6, i * 0.17);
        g.disc(x + sin(i * 2.4) * (1 + fire * 3), y + fire * 13, fire < 0.5 ? 1 : 0, i % 3 === 0 ? MAIN : SUN);
      });
      each(8, (i) => {
        const smoke = loop(time, 1.8, i * 0.4);
        if (flown < 0.5) g.disc(middle + (i % 2 === 0 ? 1 : -1) * (4 + smoke * 28), ground - 1 - smoke * 3, 2, PALE);
      });
    }
    each(8, (i) => g.line(x - trunc(i / 2), y - 30 + i, x + trunc(i / 2), y - 30 + i, MAIN));
    g.rect(x - 4, y - 22, 9, 18, PALE);
    g.box(x - 4, y - 22, 8, 18, INK);
    g.disc(x, y - 16, 2, SUN);
    each(6, (i) => {
      g.line(x - 5 - trunc(i / 2), y - 8 + i, x - 5, y - 8 + i, MAIN);
      g.line(x + 5, y - 8 + i, x + 5 + trunc(i / 2), y - 8 + i, MAIN);
    });
  },

  function robot(g, time) {
    const { middle, ground } = g;
    g.day(time);
    g.grass(time);
    g.floor();
    const beat = loop(time, 1.5);
    const kick = max(0, 1 - abs(beat < 0.5 ? beat : beat - 1) * 9);
    const x = middle - 9;
    const y = ground - bounce(time * TURN / 1.5) * 0.7;
    g.line(x - 4, y - 7, x - 4, ground, INK, 2);
    g.line(x + 4, y - 7, x + 5 + kick * 6, ground - kick * 5, INK, 2);
    g.rect(x - 7, y - 19, 15, 12, MAIN);
    g.rect(x - 3, y - 16, 7, 4, PALE);
    each(7, (i) => { if ((i + trunc(time * 6)) % 3 !== 0) g.dot(x - 3 + i, y - 14 - i % 2, SUN); });
    g.rect(x - 6, y - 30, 13, 9, INK);
    g.line(x, y - 31, x, y - 34, INK);
    g.disc(x, y - 35, 1, sin(time * 5) > 0 ? SUN : LIGHT);
    if (loop(time, 3.4) > 0.06) {
      g.rect(x - 3, y - 27, 2, 3, PALE);
      g.rect(x + 3, y - 27, 2, 3, PALE);
    }
    const wave = sin(time * 4) * 2;
    g.line(x - 8, y - 18, x - 12, y - 12 - wave, INK, 2);
    g.line(x + 8, y - 18, x + 13, y - 20 + wave, INK, 2);
    g.disc(x + 15, ground - 5 - 26 * thrown(beat), 3, SUN);
  },

  function train(g, time) {
    const { middle, ground } = g;
    g.day(time);
    const moved = time * 18;
    g.passingTrees(moved * 0.5, time);
    g.floor(moved);
    each(g.width, (x) => { if ((x + trunc(moved)) % 6 < 3) g.dot(x, ground + 2, INK); });
    const y = ground - 4;
    each(2, (car) => {
      const x = middle - 42 + car * 29;
      g.rect(x, y - 16, 26, 14, car === 0 ? LIGHT : MAIN);
      g.box(x, y - 16, 26, 14, INK);
      each(3, (window) => g.rect(x + 4 + window * 7, y - 13, 5, 5, (window + car + trunc(time * 0.7)) % 3 === 0 ? SUN : PALE));
      g.line(x + 27, y - 3, x + 29, y - 3, INK);
    });
    const x = middle + 16;
    g.rect(x, y - 20, 10, 18, INK);
    g.rect(x + 2, y - 17, 6, 6, PALE);
    g.rect(x + 10, y - 12, 15, 10, INK);
    g.rect(x + 18, y - 18, 4, 6, INK);
    g.line(x + 25, y - 2, x + 30, y + 2, SUN, 2);
    each(5, (i) => {
      const smoke = loop(time, 2, i * 0.4);
      g.disc(x + 20 - smoke * 34, y - 21 - smoke * 12, 1 + trunc(smoke * 3), PALE);
    });
    each(9, (i) => {
      const wheel = middle - 38 + i * 9.5;
      g.disc(wheel, ground - 2, 2, INK);
      g.dot(wheel + cos(moved / 2) * 1.5, ground - 2 + sin(moved / 2) * 1.5, SUN);
    });
  },
];

// Everything that moves goes by one clock, about 30 times a second, and only while the page is seen.

const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
const moving = new Set();
let lastMoment = 0;

function tick(now) {
  if (now - lastMoment >= 32) {
    lastMoment = now;
    for (const draw of moving) draw(now / 1000);
  }
  requestAnimationFrame(tick);
}
if (!isStill) requestAnimationFrame(tick);

/** Makes the canvas as sharp as the screen. Returns its size in CSS pixels, or null while it is not shown. */
function fit(canvas) {
  const { clientWidth: width, clientHeight: height } = canvas;
  if (!width || !height) return null;
  const sharp = min(2, devicePixelRatio || 1);
  if (canvas.width !== round(width * sharp) || canvas.height !== round(height * sharp)) {
    canvas.width = round(width * sharp);
    canvas.height = round(height * sharp);
  }
  canvas.getContext("2d").setTransform(sharp, 0, 0, sharp, 0, 0);
  return { width, height };
}

const styleOf = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const mix = (a, b, share) => `color-mix(in srgb, ${b} ${share * 100}%, ${a})`;
let colorsChanged = 0; // Goes up with every new colour of the page.

function dotColors(isLamp) {
  if (isLamp) return [0.09, 1, 0.7, 0.42, null, 0.24].map((alpha) => (alpha === null ? "#ffc94d" : `rgb(255 255 255 / ${alpha})`));
  const [main, soft, deep, back] = ["--main", "--soft", "--deep", "--page"].map(styleOf);
  return [mix(soft, main, 0.07), deep, main, mix(main, back, 0.5), "#f2a93b", mix(soft, main, 0.13)];
}

/**
 * Shows the scenes on a canvas. A click sends a ripple through the dots and brings the next one; after a
 * while it comes by itself. A lamp scene lies on the colour of the page.
 */
function dotScenes(canvas, { isLamp = false, first = 0 } = {}) {
  const NEXT_SECONDS = 14;
  let shown = first;
  let grid = null;
  let size = null;
  let pitch = 0;
  let colors = null;
  let seen = -1;
  let touch = null;
  let since = null;
  const off = document.createElement("canvas");

  function points(context, spots, color, thickness) {
    context.strokeStyle = color;
    context.lineWidth = pitch * thickness;
    context.lineCap = "round";
    context.beginPath();
    for (const index of spots) {
      const x = (index % grid.width + 0.5) * pitch;
      const y = (trunc(index / grid.width) + 0.5) * pitch;
      context.moveTo(x, y);
      context.lineTo(x + 0.01, y);
    }
    context.stroke();
  }

  function draw(now) {
    const next = fit(canvas);
    if (!next) return;
    if (!size || next.width !== size.width || next.height !== size.height || seen !== colorsChanged) {
      size = next;
      seen = colorsChanged;
      colors = dotColors(isLamp);
      pitch = min(max(size.width / 112, size.height / 58), size.width / 88, size.height / 42, 8);
      grid = new DotGrid(ceil(size.width / pitch), trunc(size.height / pitch));
      off.width = canvas.width;
      off.height = canvas.height;
      const context = off.getContext("2d");
      context.scale(canvas.width / size.width, canvas.height / size.height);
      points(context, grid.dots.keys(), colors[0], 0.4);
    }
    since ??= now;
    if (now - since > NEXT_SECONDS) turn(null, now);
    grid.dots.fill(0);
    grid.sky = shown % 3;
    scenes[shown % scenes.length](grid, now + 0.6);
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, size.width, size.height);
    context.drawImage(off, 0, 0, size.width, size.height);
    const spots = colors.map(() => []);
    const age = touch ? now - touch.time : Infinity;
    grid.dots.forEach((dot, index) => {
      const x = index % grid.width;
      const y = trunc(index / grid.width);
      let color = dot;
      // The new scene fills in dot by dot, while a ring runs away from the pointer.
      if (color && (x * 7 + y * 13) % 23 / 23 > 0.15 + age / 0.6) color = 0;
      if (!color && touch?.x !== undefined && age < 1.3 && abs(hypot(x - touch.x, y - touch.y) - age * 60) < 1.6) color = LIGHT;
      if (color) spots[color].push(index);
    });
    for (let color = 1; color < spots.length; color++) points(context, spots[color], colors[color], 0.86);
  }

  function turn(place, now) {
    shown++;
    since = now;
    touch = { time: now, ...place };
  }

  canvas.addEventListener("click", (event) => {
    if (!pitch) return;
    if (isStill) {
      shown++;
      draw(0);
      return;
    }
    turn({ x: event.offsetX / pitch, y: event.offsetY / pitch }, performance.now() / 1000);
  });
  moving.add(draw);
  if (isStill) new ResizeObserver(() => draw(0)).observe(canvas);
  return { redraw: () => { if (isStill) draw(0); } };
}
