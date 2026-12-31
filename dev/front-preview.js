// Makes the small pictures on the Front screen page of the app, with the drawing code of the front
// screen itself (helper/front/Draw.js):  node dev/front-preview.js
// Also the letters for the city's name there: letters.png, one dot a pixel, 6 dots a letter,
// and docs/front.png for the README, twice as big, and docs/new-*.png for the changelog.
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'assets/front');
const D = new Function(fs.readFileSync(path.join(root, 'helper/front/Draw.js'), 'utf8').replace('.pragma library', '') +
  ';return { agenda, agendaPage, EMOJI, WORDS, ago, textLines, textPage, tr, news, newsLines, face, board, dotsMid, bigClock, weather, word, setLanguage, music, musicLines, alarm, clear, clearLines, dots, dot, wide, clock, glow, BIG, BOLT, YELLOW, SMALL, WHITE, BLUE, LOW, GREEN, fineOn, WARM, CORAL }')();

function png(file, w, h, at) { // at(x, y) = colour as 0xRRGGBB, or -1 for none
  const seen = new Map(), rows = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = at(x, y);
    if (!seen.has(c)) seen.set(c, seen.size);
    rows[y * (w + 1) + 1 + x] = seen.get(c);
  }
  const chunk = (type, data) => {
    const b = Buffer.alloc(12 + data.length);
    b.writeUInt32BE(data.length); b.write(type, 4, 'latin1'); data.copy(b, 8);
    b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + data.length)), 8 + data.length);
    return b;
  };
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 3;
  const colours = [...seen.keys()];
  fs.writeFileSync(file, Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head),
    chunk('PLTE', Buffer.from(colours.flatMap(c => [c >> 16 & 255, c >> 8 & 255, c & 255]))), chunk('tRNS', Buffer.from(colours.map(c => c < 0 ? 0 : 255))),
    chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
}

function pixels(draw) {
  const px = new Array(128 * 160).fill(0);
  draw({ fillStyle: '#000000', fillRect(x, y, w, h) {
    const c = parseInt(this.fillStyle.slice(1), 16);
    for (let j = Math.max(0, y); j < Math.min(160, y + h); j++) for (let i = Math.max(0, x); i < Math.min(128, x + w); i++) px[j * 128 + i] = c;
  } });
  return px;
}
const N = new Function('D', fs.readFileSync(path.join(root, 'helper/front/NewYear.js'), 'utf8').replace(/^\.(pragma|import).*$/gm, '') + ';return { paint, KINDS }')(D);
function page(name, draw) { const px = pixels(draw); png(path.join(out, name + '.png'), 128, 160, (x, y) => px[y * 128 + x]); }

fs.mkdirSync(out, { recursive: true });
const t = new Date(2026, 11, 22, 18, 40);
const clock = c => D.face(c, t, 79, true, { mobile: 'bars', bars: 4, kind: 'LTE', wifi: 3 });
const message = (who, app, colour, many) => c => D.news(c, 'message', t, D.newsLines('message', who, app), 0, many, colour, true, app);
const mia = message('Mia', 'WhatsApp', '#22c55e', '3');
page('clock', clock);
page('plain', c => D.face(c, t, 79, true, null));
page('message', mia);
const HI = 'Hi, I am there in 10 minutes. Coffee?', NEWS = 'Daily News';
const text = hi => c => D.textPage(c, t, D.textLines('Mia', hi, 'WhatsApp'), 0, D.ago(t - 7 * 60000, +t), '#22c55e', 'WhatsApp');
page('text', text(HI));
const call = c => D.news(c, 'call', t, D.newsLines('call', 'Mia', 'WhatsApp'), 0, '', '#22c55e', true, 'WhatsApp');
const music = c => D.music(c, t, D.musicLines('Last Ninja 2', 'Matt Gray'), 0, 0);
page('call', call);
page('music', music);
page('volume', c => D.music(c, t, D.musicLines('Last Ninja 2', 'Matt Gray'), 0, 0, 7, 11));
page('alarm', c => D.alarm(c, 7, 0, 'ALARM', true));
page('charge', c => { // as in DotsCharge.qml
  D.board(c); D.dotsMid(c, D.BIG, '79', 8, D.WHITE, 23.5); D.dotsMid(c, D.SMALL, '%', 22, D.WHITE, 23.5); D.dotsMid(c, D.SMALL, '18:40', 32, D.WHITE);
  D.BOLT.forEach((row, r) => { c.fillStyle = D.BOLT.length - 1 - r < Math.round(0.79 * D.BOLT.length) ? D.YELLOW : '#3a3a3a'; [...row].forEach((x, i) => x === '#' && D.dot(c, i + 1, r + 2)); });
});
page('hidden', message('New messages', 'WhatsApp', '#22c55e', '3'));
page('news', message(NEWS, NEWS, '#a8a8a8', ''));
// The greetings of 1 January, each at a good moment; the year is the one that comes
const MOMENT = { fireworks: 8.05, glasses: 0.72, confetti: 4.6, fireplace: 3.2, cat: 3.5, house: 2.6, cocoa: 5 }, YEAR = 2027;
const greeting = kind => c => N.paint(c, kind, MOMENT[kind], YEAR, true);
for (const kind of N.KINDS) page('newyear-' + kind, greeting(kind));
page('weather', c => D.weather(c, { city: '', now: 8, code: 3, day: true, high: 9, low: 6 }, 0));
const at = (day, h, m) => +new Date(2026, 11, day, h, m || 0);
const agenda = (dentist, birthday) => c => D.agendaPage(c, t, D.agenda([
  { title: dentist, start: at(23, 9, 30), end: at(23, 10), whole: false, color: '#ff9a3c' },
  { title: birthday, start: at(24, 0), end: at(25, 0), whole: true, birthday: true, color: '#cee7ff' }], +t), 0);
page('agenda', agenda('Dentist', 'Mia'));

// The ones with words in them, once more for each language in assets/lang. What the message says is in its file too.
for (const file of fs.readdirSync(path.join(root, 'assets/lang'))) {
  const language = file.replace('.txt', ''), lines = fs.readFileSync(path.join(root, 'assets/lang', file), 'utf8').split('\n');
  const say = s => { const l = lines.find(l => l.startsWith(s + ' = ')); if (!l) throw new Error(file + ' has no line "' + s + ' = "'); return l.slice(s.length + 3); };
  if (!D.WORDS[language]) throw new Error('helper/front/Draw.js has no WORDS for ' + language);
  D.setLanguage(language);
  page('clock-' + language, clock);
  page('plain-' + language, c => D.face(c, t, 79, true, null));
  page('alarm-' + language, c => D.alarm(c, 7, 0, 'ALARM', true));
  page('hidden-' + language, message(D.tr('New messages'), 'WhatsApp', '#22c55e', '3'));
  page('agenda-' + language, agenda(say('Dentist'), 'Mia'));
  page('text-' + language, text(say(HI)));
  page('news-' + language, message(say(NEWS), say(NEWS), '#a8a8a8', ''));
  for (const kind of N.KINDS) page('newyear-' + kind + '-' + language, greeting(kind));
  D.setLanguage('en');
}

const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZČĆŠŽĐ0123456789-.' ÁÄĎÉĚËÍŇŃÑÓÖŘŤÚŮÜÝŹŻ", glyphs = [...letters].map(l => D.word(l));
png(path.join(out, 'letters.png'), letters.length * 6, 8, (x, y) => glyphs[Math.floor(x / 6)].cells.some(c => c[0] === x % 6 && c[1] + 3 === y) ? 0xffffff : -1);
console.log('LETTERS = "' + letters + '", WIDTHS = "' + glyphs.map((g, i) => letters[i] === ' ' ? 2 : g.width).join('') + '"');

// For the README: eight pages in two rows.
const ask = c => { D.clear(c, D.clearLines('message', 'Mia', 'WhatsApp'), false); c.fillStyle = '#a8a8a8'; for (let i = 0; i < 24; i++) c.fillRect(4 + i * 4, 153, 3, 3); };
const eight = [clock, mia, ask, c => D.news(c, 'missed', t, D.newsLines('missed', 'Marko', ''), 0, '', '#e5484d', true, ''),
  music, c => D.weather(c, { city: 'Zagreb', now: 8, code: 61, day: true, high: 9, low: 5 }, 3),
  c => D.alarm(c, 7, 0, 'SNOOZE', false), call].map(pixels);
const W = 4 * 256 + 3 * 24, H = 2 * 320 + 24;
png(path.join(root, 'docs/front.png'), W, H, (x, y) => {
  const i = x % 280, j = y % 344;
  return i < 256 && j < 320 ? eight[Math.floor(y / 344) * 4 + Math.floor(x / 280)][(j >> 1) * 128 + (i >> 1)] : -1;
});

// For the changelog, three times as big: what is new, as it looks. CHANGELOG.md has them as <img> lines
const shown = (name, draw) => { const px = pixels(draw); png(path.join(root, 'docs/new-' + name + '.png'), 384, 480, (x, y) => px[Math.floor(y / 3) * 128 + Math.floor(x / 3)]); };
const said = (who, body) => c => D.textPage(c, t, D.textLines(who, body, 'WhatsApp'), 0, D.ago(t - 60000, +t), '#22c55e', 'WhatsApp');
shown('group', message('\u{1F35F}: Ana', 'WhatsApp', '#22c55e', ''));
shown('group-text', said('\u{1F35F}: Ana', 'Tonight? \u{1F355}\u{1F37A}'));
shown('group-word', message('\u{1F951}: Ana', 'WhatsApp', '#22c55e', ''));
shown('messages', said('Mia', ['Hi', 'Are you home?', 'I am there in 10 minutes']));
shown('key-before', message('Mia', 'WhatsApp', '#22c55e', ''));
shown('key-after', said('Mia', 'Are you home?'));
// The greetings of 2.3.4, four and three in a row, twice as big
const wishes = N.KINDS.map(kind => pixels(greeting(kind)));
png(path.join(root, 'docs/new-year.png'), W, H, (x, y) => {
  const row = Math.floor(y / 344), a = x - row * 140, i = Math.floor(a / 280), j = y % 344;
  return a >= 0 && a % 280 < 256 && j < 320 && row * 4 + i < 7 ? wishes[row * 4 + i][(j >> 1) * 128 + (a % 280 >> 1)] : -1;
});
// The emojis of 2.3.2, eight in a row, a dot 6 px big
const fresh = D.EMOJI.slice(10, 34), dark = 0x000000, sheet = { w: 8 * 22 + 4, h: 3 * 22 + 4 };
const tints = { y: 0xffd02e, k: 0, w: 0xffffff, b: 0x5ab9ff, r: parseInt(D.LOW.slice(1), 16), o: 0xff8a1f, s: 0xffc83d, g: parseInt(D.GREEN.slice(1), 16), p: 0xff8fb3, n: 0xb5713a, d: 0xa8a8a8 };
png(path.join(root, 'docs/new-emojis.png'), sheet.w * 6, sheet.h * 6, (x, y) => {
  const a = Math.floor(x / 6) - 4, b = Math.floor(y / 6) - 4, i = Math.floor(a / 22), j = Math.floor(b / 22), k = (a - i * 22) >> 1, l = (b - j * 22) >> 1;
  if (a < 0 || b < 0 || k > 8 || l > 8) return dark;
  const ch = fresh[j * 8 + i].rows[l].charAt(k);
  return ch === '.' ? dark : tints[ch];
});
