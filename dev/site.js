// Takes into the website (docs/) what it shares with the app: the front screen's drawing code, the
// font, the picture shown when the link is shared, and the changelog.  node dev/site.js
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const root = path.join(__dirname, '..'), docs = path.join(root, 'docs');

// draw.js is helper/front/Draw.js as a plain web script: the website draws the very same dots
const source = fs.readFileSync(path.join(root, 'helper/front/Draw.js'), 'utf8').replace(/^\.(pragma|import).*$/gm, '').trim();
const out = 'WHITE BLUE LOW GREEN YELLOW DAYS SMALL BIG BOLT word board dot dots dotsMid picture bigClock glow clock setTwelve news newsLines music musicLines weather alarm clear clearLines'.split(' ');
fs.writeFileSync(path.join(docs, 'draw.js'), '// Made from helper/front/Draw.js by dev/site.js: change it there\n' +
  'var D = (function () {\n' + source + '\nreturn { ' + out.map(n => n + ': ' + n).join(', ') + ' }\n})()\n');

fs.copyFileSync(path.join(root, 'assets/SourceSans3-Regular.ttf'), path.join(docs, 'SourceSans3-Regular.ttf'));
fs.copyFileSync(path.join(root, 'licenses/SourceSans3-OFL.txt'), path.join(docs, 'SourceSans3-OFL.txt'));

// share.png, 1200 x 630: the name in dots beside three pages of the front screen
const D = new Function(source + '\nreturn { word, board, dotsMid, bigClock, news, newsLines, weather, SMALL, WHITE, BLUE }')();
const W = 1200, H = 630, px = Buffer.alloc(W * H * 3);
const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
function rect(x, y, w, h, colour) {
  const c = hex(colour);
  for (let j = Math.max(0, y); j < Math.min(H, y + h); j++)
    for (let i = Math.max(0, x); i < Math.min(W, x + w); i++) c.forEach((v, k) => px[(j * W + i) * 3 + k] = v);
}
function words(text, x, y, p, colour) {
  for (const part of text.split(' ')) {
    const w = D.word(part), d = p - Math.max(1, Math.round(p / 4));
    w.cells.forEach(c => rect(x + c[0] * p, y + c[1] * p, d, d, colour));
    x += (w.width + 3) * p;
  }
}
function tile(x, y, k, draw) {
  rect(x - 4, y - 4, 128 * k + 8, 160 * k + 8, '#262a2d');
  rect(x, y, 128 * k, 160 * k, '#000000');
  draw({ fillStyle: '#000000', fillRect(a, b, w, h) { rect(x + a * k, y + b * k, w * k, h * k, this.fillStyle); } });
}
const at = new Date(2026, 11, 22, 18, 40);
rect(0, 0, W, H, '#0e1011');
['#ff5040', '#ff9a3c', '#f5c000', '#18c418', '#5ab9ff'].forEach((c, i) => rect(80 + i * 34, 150, 22, 58, c));
words('LIGHTS', 80, 250, 13, D.WHITE);
words('FOR THE CALLBACK', 80, 350, 5, D.BLUE);
words('8020', 80, 392, 5, D.BLUE);
tile(560, 155, 2, c => { D.board(c); D.dotsMid(c, D.SMALL, 'TUE 22', 5, D.WHITE); D.bigClock(c, 18, 40, true, D.BLUE); D.dotsMid(c, D.SMALL, '79%', 30, D.WHITE); });
tile(830, 75, 2, c => D.news(c, 'message', at, D.newsLines('message', 'Mia', 'WhatsApp'), 0, '3', '#22c55e', true, 'WhatsApp'));
tile(830, 411, 1, c => D.weather(c, { city: 'Zagreb', now: 8, code: 61, day: true, high: 9, low: 5 }, 3));
tile(970, 411, 1, c => D.news(c, 'missed', at, D.newsLines('missed', 'Alex', ''), 0, '', '#e5484d', true, ''));

function chunk(type, data) {
  const b = Buffer.alloc(12 + data.length);
  b.writeUInt32BE(data.length); b.write(type, 4, 'latin1'); data.copy(b, 8);
  b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + data.length)), 8 + data.length);
  return b;
}
const head = Buffer.alloc(13); head.writeUInt32BE(W); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 2;
const rows = Buffer.alloc(H * (W * 3 + 1));
for (let y = 0; y < H; y++) px.copy(rows, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
fs.writeFileSync(path.join(docs, 'share.png'), Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head),
  chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));

// changes.html is CHANGELOG.md as a page. The version being built has to be on top of it.
const version = /android:versionName="([^"]+)"/.exec(fs.readFileSync(path.join(root, 'AndroidManifest.xml'), 'utf8'))[1];
const entries = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8').split(/^## /m);
const intro = entries.shift().trim().split('\n\n').pop();
if (!entries.length || entries[0].split(' ')[0] !== version) throw new Error('CHANGELOG.md has no entry for ' + version + ' on top');
const inline = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\[([^\]]+)\]\((https:[^)\s]+)\)/g, '<a href="$2">$1</a>');
const LAMPS = { New: '#18c418', Fixed: '#f5c000', Changed: '#5ab9ff' };
const month = 'January February March April May June July August September October November December'.split(' ');
const repo = 'https://github.com/hozemigel/callback-lights';
const articles = entries.map((entry, n) => {
  const lines = entry.trim().split('\n'), head = /^(\S+) \((\d{4})-(\d\d)-(\d\d)\): (.+)$/.exec(lines.shift());
  if (!head) throw new Error('CHANGELOG.md, heading not understood: ## ' + entry.split('\n')[0]);
  const [, v, year, m, day, title] = head;
  let html = '', list = false;
  const close = () => { if (list) html += '      </ul>\n'; list = false; };
  for (const line of lines) {
    if (!line.trim()) continue;
    if (line.startsWith('### ')) {
      close();
      const word = line.slice(4).trim();
      if (!LAMPS[word]) throw new Error('CHANGELOG.md, unknown part: ' + line);
      html += `      <h4 style="--led:${LAMPS[word]}"><i></i>${word}</h4>\n`;
    } else if (line.startsWith('- ')) {
      if (!list) html += '      <ul>\n';
      list = true;
      html += `        <li>${inline(line.slice(2))}</li>\n`;
    } else { close(); html += `      <p>${inline(line)}</p>\n`; }
  }
  close();
  return `  <article class="entry wrap" id="v${v}">
    <div>
      <h2 data-dots>${v}</h2>
      <p class="when"><time datetime="${year}-${m}-${day}">${+day} ${month[m - 1]} ${year}</time>${n ? '' : ' &middot; latest'}</p>
      <p class="when"><a href="${repo}/releases/tag/v${v}">Files on GitHub</a></p>
    </div>
    <div>
      <h3>${inline(title)}</h3>
${html}    </div>
  </article>`;
});

const index = path.join(docs, 'index.html'), link = /(<span id="latest" data-dots>)[^<]*(<\/span>)/;
let page = fs.readFileSync(index, 'utf8');
if (!link.test(page)) throw new Error('docs/index.html has lost its link to the changelog');
fs.writeFileSync(index, page.replace(link, `$1Changelog ${version}$2`));
const footer = page.slice(page.indexOf('<footer'), page.indexOf('</footer>') + 9);
fs.writeFileSync(path.join(docs, 'changes.html'), `<!DOCTYPE html>
<!-- Made from CHANGELOG.md by dev/site.js: change it there -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Changelog · Lights for the Callback 8020</title>
<meta name="description" content="What changed in every version of Lights for the Commodore Callback 8020.">
<meta name="theme-color" content="#0e1011">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="preload" href="SourceSans3-Regular.ttf" as="font" type="font/ttf" crossorigin>
<link rel="stylesheet" href="site.css">
<script defer src="draw.js"></script>
<script defer src="site.js"></script>
</head>
<body>
<a class="skip" href="#main">Skip to the page</a>

<header class="top wrap">
  <a class="brand" href="index.html"><span class="bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span data-dots>Lights</span></a>
  <nav class="pills" aria-label="Main">
    <a class="pill" href="index.html#get" style="--led:#18c418"><i></i><span data-dots>Download</span></a>
    <a class="pill" href="${repo}" style="--led:#5ab9ff"><i></i><span data-dots>GitHub</span></a>
    <a class="pill coffee" href="https://buymeacoffee.com/hozemigel" style="--led:#ffdd00"><i></i><span data-dots>Buy me a coffee</span></a>
  </nav>
</header>

<main id="main">
  <div class="log wrap">
    <h1 data-dots>Changelog</h1>
    <p>${inline(intro)}</p>
  </div>
<hr class="wrap">
${articles.join('\n<hr class="wrap">\n')}
</main>

<hr class="wrap">

${footer}
</body>
</html>
`);
console.log('docs: drawing code, font, share.png and the changelog are up to date (' + version + ')');
