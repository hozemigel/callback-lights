// The website draws the front screen with the phone's own code (draw.js). Nothing is loaded from elsewhere.
(function () {
  'use strict';
  window.Qt = { rgba: function (r, g, b, a) { return 'rgba(' + Math.round(r * 255) + ',' + Math.round(g * 255) + ',' + Math.round(b * 255) + ',' + a + ')'; } };
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 12 or 24 hours, as the phone does: after the visitor's own setting
  try { D.setTwelve(/^h1[12]$/.test(new Intl.DateTimeFormat([], { hour: 'numeric' }).resolvedOptions().hourCycle)); } catch (e) {}

  // ---------- words in the front screen's own letters ----------
  function letters(text, size) {
    var w = D.word(text), top = 0, i, rects = '';
    for (i = 0; i < w.cells.length; i++) top = Math.min(top, w.cells[i][1]);
    for (i = 0; i < w.cells.length; i++) rects += '<rect x="' + w.cells[i][0] + '" y="' + w.cells[i][1] + '" width="' + size + '" height="' + size + '"/>';
    return '<svg aria-hidden="true" viewBox="0 ' + top + ' ' + w.width + ' ' + (5 - top) + '" style="--w:' + w.width + ';--h:' + (5 - top) + '">' + rects + '</svg>';
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-dots]'), function (el) {
    var text = el.textContent.trim();
    var size = el.closest('.pill, .brand') || (el.classList.contains('sub') && window.innerWidth < 360) ? 0.97 : 0.8;
    el.innerHTML = '<span class="sr">' + text + '</span>' + text.split(/\s+/).map(function (word) { return letters(word, size); }).join('');
    el.classList.add('dotted');
  });

  // a cup in the same dots, steaming
  Array.prototype.forEach.call(document.querySelectorAll('.pill.coffee'), function (pill) {
    var cup = ['######', '########', '######.#', '########', '.####'], rects = '';
    cup.forEach(function (row, y) {
      for (var x = 0; x < row.length; x++) if (row.charAt(x) === '#') rects += '<rect x="' + x + '" y="' + (y + 4) + '" width=".88" height=".88"/>';
    });
    [[1, 2, 0], [2, 1, 0.3], [1, 0, 0.6], [4, 2, 0.75], [3, 1, 1.05], [4, 0, 1.35]].forEach(function (s) {
      rects += '<rect class="steam" x="' + s[0] + '" y="' + s[1] + '" width=".88" height=".88" style="animation-delay:' + s[2] + 's"/>';
    });
    pill.insertAdjacentHTML('beforeend', '<svg class="cup" aria-hidden="true" viewBox="0 0 8 9">' + rects + '</svg>');
  });

  if (!document.getElementById('screen')) return;      // the changelog has only the words

  // ---------- the pages, as the QML files on the phone draw them ----------
  var WHATSAPP = '#22c55e';
  var SONGS = [['Last Ninja 2', 'Matt Gray'], ['Commando', 'Rob Hubbard'], ['Wizball', 'Martin Galway']];
  var song = 0, skip = 0, snoozed = false;
  function on(t) { return still || Math.floor(t) % 2 === 0; }
  var paint = {
    clock: function (c, t) {
      var d = new Date();
      D.board(c);
      D.dotsMid(c, D.SMALL, D.DAYS[d.getDay()].toUpperCase() + ' ' + d.getDate(), 5, D.WHITE);
      D.bigClock(c, d.getHours(), d.getMinutes(), on(t), D.BLUE);
      D.dotsMid(c, D.SMALL, '79%', 30, D.WHITE);
    },
    message: function (c) { D.news(c, 'message', new Date(), D.newsLines('message', 'Mia', 'WhatsApp'), 0, '3', WHATSAPP, true, 'WhatsApp'); },
    missed: function (c) { D.news(c, 'missed', new Date(), D.newsLines('missed', 'Alex', ''), 0, '', D.LOW, true, ''); },
    call: function (c, t) { D.news(c, 'call', new Date(), D.newsLines('call', 'Mia', 'WhatsApp'), 0, '', WHATSAPP, on(t), 'WhatsApp'); },
    music: function (c, t) {
      var lines = D.musicLines(SONGS[song][0], SONGS[song][1]), more = Math.max(0, lines.song.length - lines.room);
      D.music(c, new Date(), lines, more ? Math.floor(t / 2) % (more + 1) : 0, skip);
    },
    weather: function (c, t) { D.weather(c, { city: 'Zagreb', now: 8, code: 61, day: true, high: 9, low: 5 }, still ? 3 : Math.floor(t * 4)); },
    alarm: function (c, t) { D.alarm(c, 7, 0, snoozed ? 'SNOOZE' : 'ALARM', !snoozed && on(t)); },
    charge: function (c, t) {
      var level = 79, rows = D.BOLT.length, lit = Math.round(level / 100 * rows), head = ((still ? 0 : t) % 1.8) / 1.8 * (lit + 8) - 4;
      D.board(c);
      D.dotsMid(c, D.BIG, String(level), 8, D.WHITE, 23.5);
      D.dotsMid(c, D.SMALL, '%', 22, D.WHITE, 23.5);
      D.dotsMid(c, D.SMALL, D.clock(new Date()), 32, D.WHITE);
      for (var r = 0; r < rows; r++) {
        var up = rows - 1 - r;
        c.fillStyle = up < lit ? D.glow([245, 192, 0], 0.85 * Math.exp(-(up - head) * (up - head) / 5)) : up === lit && t % 1.2 < 0.6 ? D.YELLOW : '#3a3a3a';
        for (var k = 0; k < D.BOLT[r].length; k++) if (D.BOLT[r].charAt(k) === '#') D.dot(c, k + 1, r + 2);
      }
    }
  };
  function question(c, kind, rest) {       // CLEAR? with the row of dots that runs out
    D.clear(c, D.clearLines(kind, kind === 'message' ? 'Mia' : 'Alex', kind === 'message' ? 'WhatsApp' : ''), false);
    for (var i = 0; i < 30; i++) { c.fillStyle = i < Math.ceil(rest * 30) ? '#a8a8a8' : '#1b1b1b'; c.fillRect(4 + i * 4, 153, 3, 3); }
  }
  function surface(canvas, k) {
    canvas.width = 128 * k; canvas.height = 160 * k;
    var c = canvas.getContext('2d');
    c.setTransform(k, 0, 0, k, 0, 0);
    return c;
  }

  // ---------- the screen to try ----------
  var screen = document.getElementById('screen'), sc = screen.getContext('2d');
  var a = document.createElement('canvas'), b = document.createElement('canvas'), ac = surface(a, 4), bc = surface(b, 4);
  var ALL = ['clock', 'message', 'missed', 'music', 'weather', 'charge', 'alarm'];
  var gone = {}, at = 'clock', mode = 'page', asked = 0, shown = 0, slide = null;
  var pressed = -1e9, paused = false, born = 0, skipTimer;
  var hint = document.getElementById('hint');
  function list() { return ALL.filter(function (p) { return !gone[p]; }); }
  function view(c, now) {                  // what is on the screen, or sliding onto it
    var t = (now - shown) / 1000;
    if (mode === 'ask') question(c, at, Math.max(0, 1 - (now - asked) / 5000));
    else if (mode === 'done') D.clear(c, D.clearLines(at, '', ''), true);
    else paint[at](c, t);
  }
  function name() {
    var music = at === 'music' && mode === 'page';      // the one page a short press does not leave
    hint.textContent = music ? 'Press for the next song. Hold for the next page.' : 'Try the two volume keys.';
    hint.classList.toggle('music', music);
    screen.setAttribute('aria-label', 'The front screen: ' + (mode === 'ask' ? 'clear it?' : mode === 'done' ? 'cleared' : at === 'charge' ? 'charging' : at === 'missed' ? 'missed call' : at === 'alarm' && snoozed ? 'alarm snoozed' : at));
  }
  function go(change, way) {               // change what is shown; way: it slides in from the right (1) or left (-1)
    var now = performance.now();
    if (way && !still) view(ac, now);
    change();
    shown = now;
    if (way && !still) slide = { way: way, from: now };
    name();
  }
  function turn(way) { var p = list(), i = p.indexOf(at); go(function () { at = p[(i + way + p.length) % p.length]; if (at !== 'alarm') snoozed = false; }, 0); }
  function no() { go(function () { mode = 'page'; }, -1); }
  function yes() {
    if (performance.now() - asked < 300) return;
    go(function () { mode = 'done'; }, 0);
    setTimeout(function () {
      var cleared = at, p = list();
      go(function () { gone[cleared] = true; at = p[(p.indexOf(cleared) + 1) % p.length]; mode = 'page'; }, 1);
      setTimeout(function () { delete gone[cleared]; }, 20000);       // and it comes again
    }, 1000);
  }
  function press(way, held) {
    pressed = performance.now();
    if (mode === 'done') return;
    if (mode === 'ask') { if (way > 0) no(); else yes(); return; }
    if (at === 'alarm' && !snoozed) { snoozed = true; name(); return; }
    if (at === 'music' && !held) {
      song = (song + way + SONGS.length) % SONGS.length; skip = way; shown = performance.now();
      clearTimeout(skipTimer); skipTimer = setTimeout(function () { skip = 0; }, 700);
      return;
    }
    if (way < 0 && (at === 'message' || at === 'missed')) { go(function () { mode = 'ask'; asked = performance.now(); }, 1); return; }
    turn(way);
  }

  function draw(now) {
    if (!born) born = now;
    if (mode === 'ask' && now - asked > 5000) no();
    if (!paused && !still && mode === 'page' && now - shown > 4500 && now - pressed > 9000) turn(1);   // left alone, it turns by itself again
    view(bc, now);
    if (!still && now - born < 500) {       // switching on: the dots come row by row
      sc.fillStyle = '#000'; sc.fillRect(0, 0, 512, 640);
      sc.drawImage(b, 0, 0, 512, (now - born) / 500 * 640, 0, 0, 512, (now - born) / 500 * 640);
      shown = now;
      return;
    }
    if (slide) {
      var p = Math.min(1, (now - slide.from) / 240), e = p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p), x = Math.round(e * 128) * 4;
      sc.drawImage(a, -slide.way * x, 0);
      sc.drawImage(b, slide.way * (512 - x), 0);
      if (p === 1) slide = null;
      return;
    }
    sc.drawImage(b, 0, 0);
  }

  // the two keys: a short press, or held (on music: the next page instead of the next song)
  var down = {};
  function keyDown(way, button) {
    if (down[way]) return;
    button.classList.add('down');
    down[way] = { button: button, timer: setTimeout(function () { down[way].held = true; press(way, true); }, 500) };
  }
  function keyUp(way, cancel) {
    var k = down[way];
    if (!k) return;
    delete down[way];
    clearTimeout(k.timer);
    k.button.classList.remove('down');
    if (!k.held && !cancel) press(way, false);
  }
  var buttons = {};
  Array.prototype.forEach.call(document.querySelectorAll('.key'), function (k) {
    var way = Number(k.dataset.way);
    buttons[way] = k;
    k.addEventListener('pointerdown', function (e) { if (e.button === 0) keyDown(way, k); });
    k.addEventListener('pointerup', function () { keyUp(way); });
    k.addEventListener('pointerleave', function () { keyUp(way, true); });
    k.addEventListener('pointercancel', function () { keyUp(way, true); });
    k.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    k.addEventListener('click', function (e) { if (e.detail === 0) press(way, false); });    // Enter or space
  });
  var device = document.querySelector('.device'), ARROWS = { ArrowUp: 1, ArrowDown: -1 };
  device.addEventListener('keydown', function (e) { var w = ARROWS[e.key]; if (!w) return; e.preventDefault(); if (!e.repeat) keyDown(w, buttons[w]); });
  device.addEventListener('keyup', function (e) { var w = ARROWS[e.key]; if (w) keyUp(w); });
  document.getElementById('pause').addEventListener('click', function () {
    paused = !paused;
    pressed = -1e9;
    shown = performance.now();
    this.textContent = paused ? 'Play' : 'Pause';
  });
  if (still) document.getElementById('pause').hidden = true;

  // ---------- all the pages at once ----------
  var tiles = Array.prototype.map.call(document.querySelectorAll('.tiles canvas'), function (canvas) {
    return { page: canvas.dataset.page, c: surface(canvas, 3) };
  });
  function drawTiles(now) {
    var t = now / 1000;
    tiles.forEach(function (tile) {
      if (tile.page === 'ask') question(tile.c, 'message', still ? 0.7 : 1 - (t % 5) / 5);
      else paint[tile.page](tile.c, t);
    });
  }

  // ---------- the five lights: press them, fifteen seconds as in the app ----------
  var each = Array.prototype.forEach;
  var leds = document.querySelectorAll('.led'), modes = document.querySelectorAll('.modes button'), examples = document.querySelectorAll('.ex');
  var says = document.getElementById('says');
  var COLOURS = ['red', 'orange', 'yellow', 'green', 'blue'], HOW = { steady: 'steady', blink: 'blinking', fade: 'fading', chase: 'chasing' };
  var lamp = { on: '4', mode: 'blink', from: 0 };
  function mix(on) {
    var n = on.split('').map(function (i) { return COLOURS[i]; });
    return n.length === 5 ? 'all five' : n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n[0];
  }
  function light(on, mode, from) {          // from: the example pressed, if one was
    lamp = { on: on, mode: mode, from: performance.now() };
    var who = from;
    each.call(examples, function (e) { if (!who && e.dataset.on === on && e.dataset.mode === mode) who = e; });
    each.call(examples, function (e) { e.setAttribute('aria-pressed', String(e === who)); });
    each.call(leds, function (led, i) { led.setAttribute('aria-pressed', String(on.indexOf(String(i)) >= 0)); });
    each.call(modes, function (m) { m.setAttribute('aria-pressed', String(m.dataset.mode === mode)); });
    var name = who ? who.textContent : 'Your mix';
    says.textContent = on ? name + (name.toLowerCase() === mix(on) ? ', ' : ': ' + mix(on) + ', ') + HOW[mode] : 'All off. Press a light.';
  }
  each.call(leds, function (led, i) {
    led.addEventListener('click', function () {
      var on = COLOURS.map(function (c, k) { return String(k); }).filter(function (k) { return (lamp.on.indexOf(k) >= 0) !== (k === String(i)); }).join('');
      light(on, lamp.mode);
    });
  });
  each.call(modes, function (m) { m.addEventListener('click', function () { light(lamp.on, m.dataset.mode); }); });
  each.call(examples, function (e) {
    var dots = document.createElement('em');
    dots.setAttribute('aria-hidden', 'true');
    COLOURS.forEach(function (c, i) {
      var dot = document.createElement('i');
      if (e.dataset.on.indexOf(String(i)) >= 0) dot.style.background = leds[i].style.getPropertyValue('--c');
      dots.appendChild(dot);
    });
    e.appendChild(dots);
    e.addEventListener('click', function () { light(e.dataset.on, e.dataset.mode, e); });
  });
  function drawLights(now) {
    if (!lamp.from) lamp.from = now;
    var s = Math.max(0, now - lamp.from) / 1000, step = Math.floor(s / 0.14) % 5;
    each.call(leds, function (led, i) {
      var v = 0;
      if (lamp.on.indexOf(String(i)) >= 0) {
        if (still) v = 1;
        else if (s > 15) v = 0;
        else if (lamp.mode === 'steady') v = 1;
        else if (lamp.mode === 'blink') v = s % 1 < 0.5 ? 1 : 0;
        else if (lamp.mode === 'fade') v = 0.5 - 0.5 * Math.cos(s * Math.PI);
        else v = i === step ? 1 : i === (step + 4) % 5 ? 0.35 : 0;
      }
      led.style.setProperty('--on', v.toFixed(2));
    });
  }

  // ---------- only what is on the screen moves ----------
  var seen = { device: true, tiles: false, lights: false };
  if (window.IntersectionObserver) {
    var watch = new IntersectionObserver(function (entries) { entries.forEach(function (e) { seen[e.target.dataset.seen] = e.isIntersecting; }); }, { threshold: 0.15 });
    [['.device', 'device'], ['.tiles', 'tiles'], ['.leds', 'lights']].forEach(function (w) { var el = document.querySelector(w[0]); el.dataset.seen = w[1]; watch.observe(el); });
  } else seen.tiles = seen.lights = true;
  var last = 0, lastTiles = 0;
  drawTiles(performance.now());
  shown = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    if (seen.lights) drawLights(now);
    if (seen.device && (now - last >= 60 || slide)) { last = now; draw(now); }
    if (seen.tiles && now - lastTiles >= 120) { lastTiles = now; drawTiles(now); }
  }
  requestAnimationFrame(frame);
})();
