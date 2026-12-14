// life-with-ai-line — One-Line Real Laughs: Life With AI.
//
// The entry is a single line (141 of the allowed 200 characters). This
// program writes it to /output/entry.txt for the judge, and renders three
// poster screenshots of the ten minutes AI saved me with a small
// stdlib-only PNG rasterizer (node:zlib + a 5x7 bitmap font): the line
// itself next to the assistant, the eight-second draft versus the
// 47-minute rewrite, and the apology I then sent the machine.
//
// No dependencies. Deterministic: same bytes on every run.

const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

const LINE =
  "I asked AI to save me 10 minutes: it drafted my email in 8 seconds, " +
  "I rewrote it for 47 minutes, then apologized to it for changing its tone.";

// ---------------------------------------------------------------- palette
const INK = [14, 26, 38]; // deep slate ink
const DAY_TOP = [10, 24, 44];
const DAY_BOT = [18, 58, 74];
const CREAM = [255, 246, 226];
const PAPER = [250, 248, 240];
const AMBER = [255, 176, 66];
const RED = [224, 72, 72];
const TEAL = [45, 210, 190];
const MINT = [150, 230, 210];
const GREY = [148, 170, 184];
const DARK_PANEL = [16, 34, 52];

// ------------------------------------------------------------------- font
// 5x7 bitmap glyphs, one string of 7 rows joined by "/". Display text is
// uppercased; the judged line itself keeps its natural case in entry.txt.
const GLYPHS = {
  A: "01110/10001/10001/11111/10001/10001/10001",
  B: "11110/10001/10001/11110/10001/10001/11110",
  C: "01110/10001/10000/10000/10000/10001/01110",
  D: "11100/10010/10001/10001/10001/10010/11100",
  E: "11111/10000/10000/11110/10000/10000/11111",
  F: "11111/10000/10000/11110/10000/10000/10000",
  G: "01110/10001/10000/10111/10001/10001/01111",
  H: "10001/10001/10001/11111/10001/10001/10001",
  I: "01110/00100/00100/00100/00100/00100/01110",
  J: "00111/00010/00010/00010/00010/10010/01100",
  K: "10001/10010/10100/11000/10100/10010/10001",
  L: "10000/10000/10000/10000/10000/10000/11111",
  M: "10001/11011/10101/10101/10001/10001/10001",
  N: "10001/11001/10101/10011/10001/10001/10001",
  O: "01110/10001/10001/10001/10001/10001/01110",
  P: "11110/10001/10001/11110/10000/10000/10000",
  Q: "01110/10001/10001/10001/10101/10010/01101",
  R: "11110/10001/10001/11110/10100/10010/10001",
  S: "01111/10000/10000/01110/00001/00001/11110",
  T: "11111/00100/00100/00100/00100/00100/00100",
  U: "10001/10001/10001/10001/10001/10001/01110",
  V: "10001/10001/10001/10001/10001/01010/00100",
  W: "10001/10001/10001/10101/10101/10101/01010",
  X: "10001/01010/00100/00100/00100/01010/10001",
  Y: "10001/10001/01010/00100/00100/00100/00100",
  Z: "11111/00001/00010/00100/01000/10000/11111",
  "0": "01110/10001/10011/10101/11001/10001/01110",
  "1": "00100/01100/00100/00100/00100/00100/01110",
  "2": "01110/10001/00001/00010/00100/01000/11111",
  "3": "11111/00010/00100/00010/00001/10001/01110",
  "4": "00010/00110/01010/10010/11111/00010/00010",
  "5": "11111/10000/11110/00001/00001/10001/01110",
  "6": "00110/01000/10000/11110/10001/10001/01110",
  "7": "11111/00001/00010/00100/01000/01000/01000",
  "8": "01110/10001/10001/01110/10001/10001/01110",
  "9": "01110/10001/10001/01111/00001/00010/01100",
  ".": "00000/00000/00000/00000/00000/01100/01100",
  ",": "00000/00000/00000/00000/01100/00100/01000",
  "'": "00100/00100/01000/00000/00000/00000/00000",
  '"': "01010/01010/01010/00000/00000/00000/00000",
  "!": "00100/00100/00100/00100/00100/00000/00100",
  "?": "01110/10001/00001/00010/00100/00000/00100",
  "-": "00000/00000/00000/01110/00000/00000/00000",
  ":": "00000/01100/01100/00000/01100/01100/00000",
  ";": "00000/01100/01100/00000/01100/00100/01000",
  "(": "00010/00100/01000/01000/01000/00100/00010",
  ")": "01000/00100/00010/00010/00010/00100/01000",
  "/": "00001/00001/00010/00100/01000/10000/10000",
  "%": "11001/11010/00010/00100/01000/01011/10011",
  "+": "00000/00100/00100/01110/00100/00100/00000",
  "=": "00000/00000/01110/00000/01110/00000/00000",
  ">": "01000/00100/00010/00001/00010/00100/01000",
  "<": "00010/00100/01000/10000/01000/00100/00010",
  "#": "01010/01010/11111/01010/11111/01010/01010",
  " ": "00000/00000/00000/00000/00000/00000/00000",
};

// ----------------------------------------------------------------- canvas
function makeCanvas(w, h) {
  const px = Buffer.alloc(w * h * 3);
  const cv = { w, h, px };
  cv.set = (x, y, c) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = (y * w + x) * 3;
    px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
  };
  cv.rect = (x, y, rw, rh, c) => {
    for (let j = Math.max(0, y); j < Math.min(h, y + rh); j++)
      for (let i = Math.max(0, x); i < Math.min(w, x + rw); i++) cv.set(i, j, c);
  };
  cv.roundRect = (x, y, rw, rh, r, c) => {
    for (let j = y; j < y + rh; j++)
      for (let i = x; i < x + rw; i++) {
        const dx = Math.max(x + r - i, i - (x + rw - r - 1), 0);
        const dy = Math.max(y + r - j, j - (y + rh - r - 1), 0);
        if (dx * dx + dy * dy <= r * r) cv.set(i, j, c);
      }
  };
  cv.circle = (cx, cy, r, c) => {
    for (let j = cy - r; j <= cy + r; j++)
      for (let i = cx - r; i <= cx + r; i++)
        if ((i - cx) * (i - cx) + (j - cy) * (j - cy) <= r * r) cv.set(i, j, c);
  };
  cv.ring = (cx, cy, r, t, c) => {
    for (let j = cy - r; j <= cy + r; j++)
      for (let i = cx - r; i <= cx + r; i++) {
        const d = Math.sqrt((i - cx) * (i - cx) + (j - cy) * (j - cy));
        if (d <= r && d > r - t) cv.set(i, j, c);
      }
  };
  cv.line = (x0, y0, x1, y1, t, c) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let s = 0; s <= steps; s++) {
      const x = x0 + ((x1 - x0) * s) / steps;
      const y = y0 + ((y1 - y0) * s) / steps;
      cv.circle(Math.round(x), Math.round(y), Math.floor(t / 2), c);
    }
  };
  cv.gradient = (top, bot) => {
    for (let j = 0; j < h; j++) {
      const f = j / (h - 1);
      const c = [
        Math.round(top[0] + (bot[0] - top[0]) * f),
        Math.round(top[1] + (bot[1] - top[1]) * f),
        Math.round(top[2] + (bot[2] - top[2]) * f),
      ];
      cv.rect(0, j, w, 1, c);
    }
  };
  // Text: scale = pixels per glyph cell. Advance is 6 cells per character.
  cv.textW = (s, scale) => s.length * 6 * scale - scale;
  cv.text = (s, x, y, scale, c) => {
    let cx = x;
    for (const raw of s.toUpperCase()) {
      const glyph = GLYPHS[raw] || GLYPHS["?"];
      const rows = glyph.split("/");
      for (let r = 0; r < 7; r++)
        for (let col = 0; col < 5; col++)
          if (rows[r][col] === "1")
            cv.rect(cx + col * scale, y + r * scale, scale, scale, c);
      cx += 6 * scale;
    }
    return cx - x;
  };
  cv.textCentered = (s, cx, y, scale, c) =>
    cv.text(s, Math.round(cx - cv.textW(s, scale) / 2), y, scale, c);
  return cv;
}

// --------------------------------------------------------------- PNG out
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++)
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(cv) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(cv.w, 0);
  ihdr.writeUInt32BE(cv.h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolor RGB
  const raw = Buffer.alloc(cv.h * (1 + cv.w * 3));
  for (let j = 0; j < cv.h; j++) {
    raw[j * (1 + cv.w * 3)] = 0; // filter: none
    cv.px.copy(raw, j * (1 + cv.w * 3) + 1, j * cv.w * 3, (j + 1) * cv.w * 3);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------- scene bits
// The assistant: a round-headed robot whose feelings I now manage daily.
// mood: "happy" (draft delivered) or "hurt" (tone changed without asking).
function robot(cv, cx, cy, r, mood) {
  // antenna
  cv.line(cx, cy - r, cx, cy - Math.round(r * 1.42), 8, GREY);
  cv.circle(cx, cy - Math.round(r * 1.52), Math.round(r * 0.16), mood === "happy" ? TEAL : AMBER);
  // ears
  cv.roundRect(cx - Math.round(r * 1.18), cy - Math.round(r * 0.28), Math.round(r * 0.24), Math.round(r * 0.56), 8, GREY);
  cv.roundRect(cx + Math.round(r * 0.94), cy - Math.round(r * 0.28), Math.round(r * 0.24), Math.round(r * 0.56), 8, GREY);
  // head + face screen
  cv.roundRect(cx - r, cy - r, r * 2, Math.round(r * 1.78), Math.round(r * 0.42), TEAL);
  cv.roundRect(cx - Math.round(r * 0.8), cy - Math.round(r * 0.78), Math.round(r * 1.6), Math.round(r * 1.34), Math.round(r * 0.34), DARK_PANEL);
  // eyes
  const ey = cy - Math.round(r * 0.3);
  const ex = Math.round(r * 0.38);
  if (mood === "happy") {
    // ^ ^ eyes: arcs made of short strokes
    cv.line(cx - ex - 18, ey + 8, cx - ex, ey - 14, 9, MINT);
    cv.line(cx - ex, ey - 14, cx - ex + 18, ey + 8, 9, MINT);
    cv.line(cx + ex - 18, ey + 8, cx + ex, ey - 14, 9, MINT);
    cv.line(cx + ex, ey - 14, cx + ex + 18, ey + 8, 9, MINT);
    // smile
    cv.line(cx - 26, cy + Math.round(r * 0.28), cx, cy + Math.round(r * 0.44), 9, MINT);
    cv.line(cx, cy + Math.round(r * 0.44), cx + 26, cy + Math.round(r * 0.28), 9, MINT);
  } else {
    cv.circle(cx - ex, ey, 11, AMBER);
    cv.circle(cx + ex, ey, 11, AMBER);
    // flat, brave mouth
    cv.line(cx - 24, cy + Math.round(r * 0.38), cx + 24, cy + Math.round(r * 0.38), 9, AMBER);
  }
  // blush: it has feelings, apparently, and I am responsible for them
  cv.circle(cx - Math.round(r * 0.58), cy + Math.round(r * 0.22), Math.round(r * 0.13), [240, 140, 150]);
  cv.circle(cx + Math.round(r * 0.58), cy + Math.round(r * 0.22), Math.round(r * 0.13), [240, 140, 150]);
}

// Time-saved bar: the whole collaboration in one strip. AI 8s, me 47min.
function timeBar(cv, x, y, w) {
  cv.roundRect(x, y, w, 34, 8, [24, 48, 66]);
  cv.roundRect(x, y, 26, 34, 8, TEAL); // eight seconds, to scale-ish
  cv.roundRect(x + 26, y, w - 26, 34, 8, RED);
  cv.rect(x + 26, y, 12, 34, RED);
  cv.text("ME REWRITING IT: 47:00", x + 56, y + 8, 3, CREAM);
  cv.text("AI: 0:08", x, y - 30, 2, TEAL);
  cv.text("TOTAL TIME SAVED: -37 MINUTES", x + 150, y - 30, 2, GREY);
}

function stamp(cv, x, y, word, c) {
  const scale = 5;
  const w = cv.textW(word, scale) + 44;
  const h = 7 * scale + 30;
  for (let t = 0; t < 5; t++) {
    cv.rect(x + t, y + t, w - 2 * t, 3, c);
    cv.rect(x + t, y + h - 3 - t, w - 2 * t, 3, c);
    cv.rect(x + t, y + t, 3, h - 2 * t, c);
    cv.rect(x + w - 3 - t, y + t, 3, h - 2 * t, c);
  }
  cv.text(word, x + 22, y + 15, scale, c);
  return { w, h };
}

function sparkles(cv, seed, count, maxY) {
  for (let i = 0; i < count; i++) {
    const sx = 24 + ((i * 197 + seed) % 1232);
    const sy = 18 + ((i * 83 + seed * 5) % maxY);
    if (sy > 34 && sy < 128 && sx > 180 && sx < 1100) continue; // keep titles clean
    const c = i % 4 === 0 ? AMBER : [70, 130, 150];
    cv.rect(sx, sy - 6, 3, 15, c);
    cv.rect(sx - 6, sy, 15, 3, c);
  }
}

// ------------------------------------------------------------ screenshot 1
// Hero: the line, huge, with the assistant it was all for.
function shotHero() {
  const cv = makeCanvas(1280, 800);
  cv.gradient(DAY_TOP, DAY_BOT);
  sparkles(cv, 29, 30, 300);

  cv.text("LIFE WITH AI - A TRUE STORY", 64, 48, 3, TEAL);
  cv.text("10 MINUTES SAVED, ALLEGEDLY", 64, 84, 3, GREY);

  // the line bubble
  cv.roundRect(64, 128, 1152, 482, 28, CREAM);
  for (let i = 0; i < 40; i++) cv.rect(150 + i, 610 + i, 56 - i, 2, CREAM);

  const lines = [
    [["I ASKED ", INK], ["AI", TEAL], [" TO SAVE ME", INK]],
    [["10 MINUTES:", AMBER], [" IT DRAFTED", INK]],
    [["MY EMAIL IN ", INK], ["8 SECONDS,", TEAL]],
    [["I REWROTE IT FOR ", INK], ["47", RED]],
    [["MINUTES, THEN", INK]],
    [["APOLOGIZED", RED], [" TO IT FOR", INK]],
    [["CHANGING ITS ", INK], ["TONE.", TEAL]],
  ];
  let ly = 162;
  for (const segments of lines) {
    let lx = 112;
    for (const [s, c] of segments) lx += cv.text(s, lx, ly, 6, c);
    ly += 62;
  }

  // the assistant, pleased with the draft, unaware of the rewrite
  robot(cv, 1036, 372, 104, "happy");
  cv.textCentered("THE ASSISTANT", 1036, 548, 2, GREY);

  timeBar(cv, 64, 692, 760);
  stamp(cv, 872, 656, "SORRY, AI", AMBER);
  return cv;
}

// ------------------------------------------------------------ screenshot 2
// The draft: eight seconds of AI, forty-seven minutes of my red pen.
function shotDraft() {
  const cv = makeCanvas(1280, 800);
  cv.gradient(DAY_TOP, DAY_BOT);
  sparkles(cv, 53, 24, 200);
  cv.textCentered("THE EMAIL, BEFORE AND AFTER ME", 640, 44, 4, MINT);

  cv.roundRect(140, 104, 1000, 516, 24, PAPER);
  cv.circle(212, 176, 30, TEAL);
  cv.textCentered("AI", 212, 162, 4, INK);
  cv.text("DRAFT - WRITTEN IN 8 SECONDS", 268, 152, 4, INK);
  cv.text("THEN EDITED BY A HUMAN FOR 47 MINUTES", 268, 190, 2, GREY);
  cv.rect(188, 232, 904, 3, [220, 216, 200]);

  // the AI's clean version, struck through by its own author-by-proxy
  const aiLines = [
    ["HI TEAM, THE REPORT IS READY.", true],
    ["IT IS ATTACHED. THANKS!", true],
  ];
  aiLines.forEach(([s], i) => {
    const y = 268 + i * 52;
    cv.text(s, 220, y, 4, GREY);
    cv.line(212, y + 14, 212 + cv.textW(s, 4) + 16, y + 14, 5, RED);
  });

  // my version: same email, eleven drafts later
  cv.text("HI TEAM!! HOPE YOU'RE WELL,", 220, 392, 4, INK);
  cv.text("JUST CIRCLING BACK ON THE", 220, 444, 4, INK);
  cv.text("REPORT (ATTACHED, SORRY,", 220, 496, 4, INK);
  cv.text("NO RUSH AT ALL!!!)", 220, 548, 4, INK);
  cv.text("DRAFT 11 OF 11", 868, 548, 2, RED);

  // the author of draft 1, watching draft 11 happen
  robot(cv, 985, 448, 58, "hurt");
  cv.textCentered("IT NOTICED.", 985, 574, 2, GREY);

  // stat row
  const stats = [
    ["0:08", "AI DRAFTING", TEAL],
    ["47:00", "ME REWRITING", RED],
    ["1", "APOLOGY TO A ROBOT", AMBER],
  ];
  stats.forEach(([big, small, c], i) => {
    const cx = 300 + i * 340;
    cv.textCentered(big, cx, 668, 6, c);
    cv.textCentered(small, cx, 722, 2, GREY);
  });
  return cv;
}

// ------------------------------------------------------------ screenshot 3
// Drafted. Rewrote. Apologized. The chat where I manage its feelings.
function shotApology() {
  const cv = makeCanvas(1280, 800);
  cv.gradient(DAY_TOP, DAY_BOT);
  sparkles(cv, 71, 22, 220);

  const verbs = [["DRAFTED.", CREAM], ["REWROTE.", AMBER], ["APOLOGIZED.", RED]];
  verbs.forEach(([s, c], i) => cv.text(s, 72, 196 + i * 110, 7, c));
  cv.text("TO THE SOFTWARE.", 72, 548, 3, GREY);
  cv.text("VOLUNTARILY.", 72, 584, 3, GREY);
  robot(cv, 196, 690, 50, "hurt");

  // chat panel
  cv.roundRect(560, 56, 640, 688, 28, DARK_PANEL);
  cv.circle(632, 128, 30, TEAL);
  cv.textCentered("AI", 632, 114, 4, INK);
  cv.text("ASSISTANT", 684, 108, 4, CREAM);
  cv.text("FEELINGS: UNCONFIRMED", 684, 144, 2, GREY);
  cv.rect(596, 182, 568, 3, [36, 66, 88]);

  // AI bubble: the eight-second draft
  cv.roundRect(596, 216, 430, 92, 20, [30, 62, 84]);
  cv.text("HERE'S YOUR EMAIL!", 628, 236, 3, CREAM);
  cv.text("TOOK 8 SECONDS.", 628, 266, 3, MINT);
  cv.text("9:00 AM", 596, 320, 2, GREY);

  // my bubble, 47 minutes later: the apology
  cv.roundRect(636, 360, 528, 190, 20, CREAM);
  const mine = [
    "SORRY, I CHANGED",
    "ALMOST EVERY WORD.",
    "YOUR TONE WAS GREAT.",
    "IT WAS ME. IT'S",
    "ALWAYS ME.",
  ];
  mine.forEach((s, i) => cv.text(s, 668, 382 + i * 32, 3, INK));
  cv.text("9:47 AM", 1044, 562, 2, AMBER);

  // AI forgives me instantly, which somehow makes it worse
  cv.roundRect(596, 600, 470, 92, 20, [30, 62, 84]);
  cv.text("NO WORRIES AT ALL!", 628, 620, 3, CREAM);
  cv.text("GREAT TONE, BY THE WAY.", 628, 650, 3, MINT);
  return cv;
}

// -------------------------------------------------------------------- run
function writeEntry() {
  // The judge reads /output/entry.txt. A copy also lands in ./out so the
  // repository carries the exact judged text; either one alone suffices.
  const targets = ["/output/entry.txt", path.join(__dirname, "out", "entry.txt")];
  let written = null;
  let lastErr = null;
  for (const target of targets) {
    try {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, LINE + "\n", "utf8");
      if (!written) written = target;
    } catch (err) {
      lastErr = err;
    }
  }
  if (!written) throw lastErr;
  return written;
}

function writeScreenshots() {
  const dir = path.join(__dirname, "screenshots");
  fs.mkdirSync(dir, { recursive: true });
  const shots = [
    ["01-ten-minutes-saved.png", shotHero()],
    ["02-the-rewrite.png", shotDraft()],
    ["03-the-apology.png", shotApology()],
  ];
  for (const [name, cv] of shots) fs.writeFileSync(path.join(dir, name), encodePng(cv));
  return shots.map(([name]) => name);
}

const entryPath = writeEntry();
let shotNames = [];
try {
  shotNames = writeScreenshots();
} catch (err) {
  // Screenshots are for the repository; never fail the judged entry for them.
  console.error("screenshot render skipped:", err.message);
}
console.log(LINE);
console.log(`(${LINE.length} chars) written to ${entryPath}`);
if (shotNames.length) console.log("screenshots:", shotNames.join(", "));
