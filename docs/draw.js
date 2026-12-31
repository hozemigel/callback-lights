// Made from helper/front/Draw.js by dev/site.js: change it there
var D = (function () {
// Shared drawing for the front screen. Everything sits on whole pixels of the 128 x 160 panel.

var WHITE = "#ffffff", GREY = "#a8a8a8", LOW = "#ff5040", WARM = "#ffd8a0", BLUE = "#5ab9ff", CORAL = "#ff7a5c", YELLOW = "#f5c000", GREEN = "#18c418"
var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

// The page's own words in other languages, and the days from Sunday on. A new language: one more block
var WORDS = {
    cs: {
        "days": ["Ne", "Po", "Út", "St", "Čt", "Pá", "So"],
        "NO SIM": "BEZ SIM", "NEW": "NOVÉ", "HIDDEN": "SKRYTÉ", "MUSIC": "HUDBA", "ALARM": "BUDÍK", "SNOOZE": "ODLOŽENO",
        "New message": "Nová zpráva", "New messages": "Nové zprávy", "Missed call": "Zmeškaný hovor", "Missed calls": "Zmeškané hovory", "Incoming call": "Příchozí hovor",
        "CLEAR?": "SMAZAT?", "CLEARED": "SMAZÁNO", "YES": "ANO", "NO": "NE", "HERE": "TADY", "GROUP": "SKUPINA", "HAPPY": "ŠŤASTNÝ", "NEW YEAR": "NOVÝ ROK",
        "NOW": "TEĎ", "# MIN AGO": "# MIN", "# H AGO": "# H", "# D AGO": "# D",
        "TODAY": "DNES", "EVENT": "UDÁLOST"
    }
}
var words = {}
// As chosen in the app: en, cs
function setLanguage(name) { words = WORDS[name] || {} }
function tr(text) { return words[text] || text }
function day(d) { return (words.days || DAYS)[d.getDay()].toUpperCase() + " " + d.getDate() }

function two(n) { return (n < 10 ? "0" : "") + n }
function plain(number) { return number.replace(/[\s()\/-]/g, "") }
// A number in place of a name: on two lines, the last seven digits below
function twoLines(number) { var n = plain(number); return n.length > 9 ? n.slice(0, -7) + " " + n.slice(-7) : n }
// The phone's own setting: 24 hours, or 12, then without AM and PM, there is no room for them
var twelve = false
function setTwelve(on) { twelve = on }
function hour(h) { return twelve ? String(h % 12 || 12) : two(h) }
function clock(d) { return hour(d.getHours()) + ":" + two(d.getMinutes()) }

// ---------- dot board: 30 x 40 cells, a 3 px dot every 4 px ----------
var BIG = {
    "0": [".####.","######","##..##","##..##","##..##","##..##","##..##","##..##","##..##","##..##","######",".####."],
    "1": ["..##..",".###..","####..","..##..","..##..","..##..","..##..","..##..","..##..","..##..","######","######"],
    "2": [".####.","######","##..##","....##","....##","...###","..###.",".###..","###...","##....","######","######"],
    "3": [".####.","######","##..##","....##","....##","..###.","..###.","....##","....##","##..##","######",".####."],
    "4": ["....##","...###","..####",".##.##","##..##","##..##","######","######","....##","....##","....##","....##"],
    "5": ["######","######","##....","##....","#####.","######","....##","....##","....##","##..##","######",".####."],
    "6": [".####.","######","##..##","##....","##....","#####.","######","##..##","##..##","##..##","######",".####."],
    "7": ["######","######","....##","....##","...##.","...##.","..##..","..##..","..##..",".##...",".##...",".##..."],
    "8": [".####.","######","##..##","##..##","##..##",".####.",".####.","##..##","##..##","##..##","######",".####."],
    "9": [".####.","######","##..##","##..##","##..##","######",".#####","....##","....##","##..##","######",".####."],
    "l": ["##","##","##","##","##","##","##","##","##","##","##","##"],
    "o": [".##.","####","#..#","#..#","#..#","#..#","#..#","#..#","#..#","#..#","####",".##."]
}
var SMALL = {
    "0": [".##.","#..#","#..#","#..#",".##."],
    "1": [".#.","##.",".#.",".#.","###"],
    "2": ["###.","...#",".##.","#...","####"],
    "3": ["###.","...#",".##.","...#","###."],
    "4": ["#..#","#..#","####","...#","...#"],
    "5": ["####","#...","###.","...#","###."],
    "6": [".##.","#...","###.","#..#",".##."],
    "7": ["####","...#","..#.",".#..",".#.."],
    "8": [".##.","#..#",".##.","#..#",".##."],
    "9": [".##.","#..#",".###","...#",".##."],
    "A": [".##.","#..#","####","#..#","#..#"],
    "D": ["###.","#..#","#..#","#..#","###."],
    "E": ["####","#...","###.","#...","####"],
    "F": ["####","#...","###.","#...","#..."],
    "H": ["#..#","#..#","####","#..#","#..#"],
    "I": ["###",".#.",".#.",".#.","###"],
    "L": ["#...","#...","#...","#...","####"],
    "M": ["#...#","##.##","#.#.#","#...#","#...#"],
    "N": ["#..#","##.#","#.##","#..#","#..#"],
    "O": [".##.","#..#","#..#","#..#",".##."],
    "R": ["###.","#..#","###.","#.#.","#..#"],
    "S": [".###","#...",".##.","...#","###."],
    "T": ["#####","..#..","..#..","..#..","..#.."],
    "U": ["#..#","#..#","#..#","#..#",".##."],
    "W": ["#...#","#...#","#.#.#","##.##","#...#"],
    ":": [".","#",".","#","."],
    "%": ["##..#","##.#.","..#..",".#.##","#..##"],
    " ": [".."]
}
// Lightning bolt, 14 x 26 dots
var BOLT = [
    ".....########.",
    ".....#######..",
    "....########..",
    "....########..",
    "....#######...",
    "...########...",
    "...#######....",
    "...#######....",
    "..########....",
    "..#######.....",
    "..############",
    ".############.",
    ".###########..",
    "############..",
    "###########...",
    "......####....",
    "......####....",
    ".....####.....",
    ".....###......",
    ".....###......",
    ".....##.......",
    "....##........",
    "....##........",
    "....#.........",
    "..............",
    ".............."
]

function dot(ctx, c, r) { ctx.fillRect(4 + c * 4, 1 + r * 4, 3, 3) }

function board(ctx) {
    ctx.fillStyle = "#000000"
    ctx.fillRect(0, 0, 128, 160)
    ctx.fillStyle = "#1b1b1b"
    for (var r = 1; r < 39; r++)
        for (var c = 0; c < 30; c++)
            dot(ctx, c, r)
}

function glyph(set, ch) { return set[MARKS[ch] ? MARKS[ch].charAt(0) : ch] }

function wide(set, s) {
    var w = -1
    for (var i = 0; i < s.length; i++)
        w += glyph(set, s.charAt(i))[0].length + 1
    return w
}

function dots(ctx, set, s, c, r, color) {
    ctx.fillStyle = color
    for (var i = 0; i < s.length; i++) {
        var g = glyph(set, s.charAt(i)), mark = MARKS[s.charAt(i)]
        if (mark) markCells(mark, g[0].length).forEach(function(o) { dot(ctx, c + o[0], r + o[1]) })
        for (var j = 0; j < g.length; j++)
            for (var k = 0; k < g[j].length; k++)
                if (g[j].charAt(k) === "#")
                    dot(ctx, c + k, r + j)
        c += g[0].length + 1
    }
}

function dotsMid(ctx, set, s, r, color, mid) { dots(ctx, set, s, Math.round((mid || 15) - wide(set, s) / 2), r, color) }

// The time across the board; one digit for the hour stands in the middle too. down: rows lower than usual
function bigClock(ctx, h, m, colon, color, down) {
    var v = hour(h) + two(m), at = [0, 7, 17, 24], rows = [3, 4, 7, 8], x = v.length < 4 ? -3 : 0, top = 14 + (down || 0)
    if (x) v = " " + v
    for (var i = x ? 1 : 0; i < 4; i++) dots(ctx, BIG, v.charAt(i), at[i] + x, top, color)
    if (!colon) return
    ctx.fillStyle = color
    for (var r = 0; r < 4; r++) { dot(ctx, 14 + x, top + rows[r]); dot(ctx, 15 + x, top + rows[r]) }
}

// White mixed into a colour, k from 0 to 1
function glow(rgb, k) {
    return Qt.rgba((rgb[0] + (255 - rgb[0]) * k) / 255, (rgb[1] + (255 - rgb[1]) * k) / 255, (rgb[2] + (255 - rgb[2]) * k) / 255, 1)
}

// ---------- words and pictures of dots ----------
var MORE = {
    "B": ["###.","#..#","###.","#..#","###."],
    "C": [".###","#...","#...","#...",".###"],
    "G": [".###","#...","#.##","#..#",".###"],
    "J": ["..##","...#","...#","#..#",".##."],
    "K": ["#..#","#.#.","##..","#.#.","#..#"],
    "P": ["###.","#..#","###.","#...","#..."],
    "Q": [".##.","#..#","#..#","#.#.",".#.#"],
    "V": ["#...#","#...#","#...#",".#.#.","..#.."],
    "X": ["#...#",".#.#.","..#..",".#.#.","#...#"],
    "Y": ["#...#",".#.#.","..#..","..#..","..#.."],
    "Z": ["#####","...#.","..#..",".#...","#####"],
    "\u0110": [".###.",".#..#","###.#",".#..#",".###."],
    "+": ["...",".#.","###",".#.","..."],
    "-": ["...","...","###","...","..."],
    ".": [".",".",".",".","#"],
    "'": ["#","#",".",".","."],
    "?": ["###.","...#",".##.","....",".#.."],
    "!": ["#","#","#",".","#"],
    "\u2665": [".#.#.","#####","#####",".###.","..#.."],
    "&": [".#..","#.#.",".#..","#.##",".###"],
    "/": ["..#","..#",".#.","#..","#.."],
    "(": [".#","#.","#.","#.",".#"],
    ")": ["#.",".#",".#",".#","#."],
    ",": [".",".",".","#","#"],
    "\u00b0": [".#.","#.#",".#.","...","..."],
    "\u2191": ["..#..",".###.","#####",".....","....."],
    "\u2193": [".....",".....","#####",".###.","..#.."]
}
for (var m in MORE) SMALL[m] = MORE[m]
// In names: the clock's narrow N reads as an H there
var WIDE_N = ["#...#","##..#","#.#.#","#..##","#...#"]
// Letters with a mark: the letter, then the marked ones. The marks are two rows of dots above it, or one below
var MARKED = {
    "v": ["CČ", "DĎ", "EĚ", "GǦ", "NŇ", "RŘ", "SŠ", "TŤ", "ZŽ"],
    "'": ["AÁ", "CĆ", "EÉ", "IÍ", "LĹ", "NŃ", "OÓ", "RŔ", "SŚ", "UÚ", "YÝ", "ZŹ"],
    "`": ["AÀ", "EÈ", "IÌ", "OÒ", "UÙ"],
    "^": ["AÂ", "EÊ", "IÎ", "OÔ", "UÛ"],
    ":": ["AÄ", "EË", "IÏ", "OÖ", "UÜ", "YŸ"],
    "~": ["AÃ", "NÑ", "OÕ"],
    "\"": ["OŐ", "UŰ"],
    "o": ["AÅ", "UŮ"],
    "u": ["AĂ", "GĞ"],
    ".": ["Iİ", "ZŻ"],
    ",": ["AĄ", "CÇ", "EĘ", "SŞȘ", "TŢȚ"]
}
var MARKS = {}
for (var k in MARKED) MARKED[k].forEach(function(l) { for (var i = 1; i < l.length; i++) MARKS[l.charAt(i)] = l.charAt(0) + k })
// Cells of the mark over (or under) a letter so many cells wide
function markCells(mark, wd) {
    var x = Math.floor((wd - 4) / 2), m = Math.floor(wd / 2), odd = wd % 2
    switch (mark.charAt(1)) {
    case "v": return odd && mark.charAt(0) !== "Z" ? [[m - 1, -3], [m + 1, -3], [m, -2]] : [[x, -3], [x + 3, -3], [x + 1, -2], [x + 2, -2]]
    case "'": return [[m, -3], [m - 1, -2]]
    case "`": return [[m - 1, -3], [m, -2]]
    case "^": return odd ? [[m, -3], [m - 1, -2], [m + 1, -2]] : [[x + 1, -3], [x + 2, -3], [x, -2], [x + 3, -2]]
    case ":": return odd ? [[m - 1, -2], [m + 1, -2]] : [[x, -2], [x + 3, -2]]
    case "~": return [[m - 1, -3], [m + 1, -3], [m - 2, -2], [m, -2]]
    case "\"": return [[m - 1, -3], [m + 1, -3], [m - 2, -2], [m, -2]]
    case "o": return [[m - 1, -3], [m, -3], [m - 2, -2], [m + 1, -2], [m - 1, -1], [m, -1]]
    case "u": return [[x, -3], [x + 3, -3], [x + 1, -2], [x + 2, -2]]
    case ".": return [[m, -2]]
    }
    return [[m, 5], [m - 1, 6]]
}

// The lit cells of a word, [column, row], row 0 = top of the letters
function word(text) {
    var up = text.toUpperCase(), cells = [], c = 0
    for (var i = 0; i < up.length; i++) {
        var ch = up.charAt(i), mark = MARKS[ch], of = mark ? mark.charAt(0) : ch, g = of === "N" ? WIDE_N : SMALL[of], face = emoji(ch)
        if (face) {
            for (var y = 0; y < 9; y++) for (var x = 0; x < 9; x++) if (face.rows[y].charAt(x) !== ".") cells.push([c + x, y - 2, false, TINTS[face.rows[y].charAt(x)]])
            c += 10
        }
        if (!g) continue
        for (var j = 0; j < g.length; j++)
            for (var k = 0; k < g[j].length; k++)
                if (g[j].charAt(k) === "#") cells.push([c + k, j, ch === "\u2665"])
        if (mark) {
            var over = markCells(mark, g[0].length)
            for (var o = 0; o < over.length; o++) cells.push([c + over[o][0], over[o][1]])
        }
        c += g[0].length + 1
    }
    return { cells: cells, width: Math.max(0, c - 1) }
}

function picture(ctx, rows, c, r, color) {
    ctx.fillStyle = color
    for (var j = 0; j < rows.length; j++)
        for (var k = 0; k < rows[j].length; k++)
            if (rows[j].charAt(k) === "#") dot(ctx, c + k, r + j)
}
var HANDSET = ["..##........",".####.......","#####.......","#####.......",".###........",".###........",
               "..###.......","...###..##..","....#######.",".....#######","......#####.",".......###.."]
var CROSS = [".......#...#","........#.#.",".........#..","........#.#.",".......#...#"]
var WAVES = ["......###...",".........#..","..........#.","......##...#","........#..#","........#..#"]
var BUBBLE = [".############.","##############","##############","##..##..##..##","##..##..##..##","##############","##############",".############.","...####.......","...###........","...##.........","...#.........."]
var CELL = ["##################..","##################..","##..............##..","##..............####","##..............####",
            "##..............####","##..............####","##..............##..","##################..","##################.."]

// ---------- alarm ----------
var AMBER = "#ff9a3c"
var ALARM = [".##.......##.","###..###..###","##.##...##.##","..#...#...#..",".#....#....#.",".#....#....#.",".#....###..#.",".#.........#.","..#.......#..","...##...##...","..#..###..#.."]
var RINGS = ["..#...............#..",".#.................#.","#...................#","#...................#","#...................#",".#.................#.","..#...............#.."]
// In big dots, or in small ones where the word is too long for that
function heading(ctx, s, r) {
    if (wide(SMALL, s) <= 30) { dotsMid(ctx, SMALL, s, r, WHITE); return }
    var w = word(s)
    fineOn(ctx, w, Math.floor((64 - w.width) / 2), 5 + r * 4, WHITE)
}
// Clock on top, when it goes off in the middle, the day (or ALARM while it rings) below
function alarm(ctx, h, m, below, rings) {
    board(ctx)
    if (rings) picture(ctx, RINGS, 4, 3, WHITE)
    picture(ctx, ALARM, 8, 1, AMBER)
    bigClock(ctx, h, m, true, AMBER)
    if (tr(below) === "SNOOZE") picture(ctx, SNOOZE, 0, 30, WHITE)
    else heading(ctx, tr(below), 30)
}
// The whole width: a wide N, a narrow Z
var SNOOZE = [".###.#...#..##...##..####.####","#....##..#.#..#.#..#...#..#...",".##..#.#.#.#..#.#..#..#...###.","...#.#..##.#..#.#..#.#....#...","###..#...#..##...##..####.####"]

// ---------- music ----------
// Song names are long: here the letters are made of 2 px dots, half the size, about 12 to a line.
var PLAY = ["##...","####.","#####","####.","##..."]
var NEXT = ["#..#..","##.##.","######","##.##.","#..#.."]
// Letters the dots do not have become the nearest that they have; what is left out has none
var NEAR = {
    "A": "ÀÁÂÃÄÅĀĂĄǍǞǠǺȀȂȦḀẠẢẤẦẨẪẬẮẰẲẴẶ",
    "B": "ḂḄḆ",
    "C": "ÇĈĊḈ",
    "D": "ĎḊḌḎḐḒ",
    "E": "ÈÉÊËĒĔĖĘĚȄȆȨḔḖḘḚḜẸẺẼẾỀỂỄỆ",
    "F": "Ḟ",
    "G": "ĜĞĠĢǦǴḠ",
    "H": "ĤȞḢḤḦḨḪĦ",
    "I": "ÌÍÎÏĨĪĬĮİǏȈȊḬḮỈỊ",
    "J": "Ĵ",
    "K": "ĶǨḰḲḴ",
    "L": "ĹĻĽḶḸḺḼŁ",
    "M": "ḾṀṂ",
    "N": "ÑŃŅŇǸṄṆṈṊ",
    "O": "ÒÓÔÕÖŌŎŐƠǑǪǬȌȎȪȬȮȰṌṎṐṒỌỎỐỒỔỖỘỚỜỞỠỢØ",
    "P": "ṔṖ",
    "R": "ŔŖŘȐȒṘṚṜṞ",
    "S": "ŚŜŞȘṠṢṤṦṨ",
    "T": "ŢŤȚṪṬṮṰŦ",
    "U": "ÙÚÛÜŨŪŬŮŰŲƯǓǕǗǙǛȔȖṲṴṶṸṺỤỦỨỪỬỮỰ",
    "V": "ṼṾ",
    "W": "ŴẀẂẄẆẈ",
    "X": "ẊẌ",
    "Y": "ÝŶŸȲẎỲỴỶỸ",
    "Z": "ŹŻẐẒẔ"
}
var LETTERS = {
    "А": "A", "Б": "B", "В": "V", "Г": "G", "Д": "D", "Ђ": "Đ", "Е": "E", "Ж": "Ž", "З": "Z", "И": "I", "Ј": "J", "К": "K", "Л": "L", "Љ": "LJ", "М": "M", "Н": "N", "Њ": "NJ",
    "О": "O", "П": "P", "Р": "R", "С": "S", "Т": "T", "Ћ": "Ć", "У": "U", "Ф": "F", "Х": "H", "Ц": "C", "Ч": "Č", "Џ": "DŽ", "Ш": "Š",
    "Ё": "E", "Й": "J", "Щ": "ŠČ", "Ы": "Y", "Э": "E", "Ю": "JU", "Я": "JA", "І": "I", "Ї": "JI", "Є": "JE", "Ґ": "G", "Ў": "U", "Ѓ": "Đ", "Ќ": "Ć", "Ѕ": "DZ",
    "Α": "A", "Ά": "A", "Β": "V", "Γ": "G", "Δ": "D", "Ε": "E", "Έ": "E", "Ζ": "Z", "Η": "I", "Ή": "I", "Θ": "TH", "Ι": "I", "Ί": "I", "Ϊ": "I", "Κ": "K", "Λ": "L", "Μ": "M", "Ν": "N", "Ξ": "X",
    "Ο": "O", "Ό": "O", "Π": "P", "Ρ": "R", "Σ": "S", "Τ": "T", "Υ": "Y", "Ύ": "Y", "Ϋ": "Y", "Φ": "F", "Χ": "CH", "Ψ": "PS", "Ω": "O", "Ώ": "O",
    "Æ": "AE", "Œ": "OE", "Þ": "TH", "Ð": "Đ", "ẞ": "SS", "Ə": "E", "Ŋ": "N",
    "[": "(", "]": ")", "’": "'", "‘": "'", "`": "'", "´": "'", "–": "-", "—": "-", "_": " ", "\u00a0": " "
}
for (var n in NEAR) for (var q = 0; q < NEAR[n].length; q++) if (!MARKS[NEAR[n].charAt(q)]) LETTERS[NEAR[n].charAt(q)] = n
// Hearts, typed or as an emoji, become a heart of dots. Other emojis and typed faces are left out
// whole, so that no lone 3, D or bracket stays behind.
function faces(text) {
    return text.replace(/<\/3+|[0-9#*]\uFE0F?\u20E3/g, " ")
        .replace(/<3+|[\u2661\u2665\u2763\u2764]|\uD83D[\uDC93\uDC95-\uDC9F\uDDA4]|\uD83E[\uDD0D\uDD0E\uDDE1\uDE75-\uDE77]/g, "\u2665")
        .replace(/[:;=]['\u2019]?-?[()]+/g, " ")
        .replace(/(^|\s)[:;=]['\u2019]?-?[DPO3SX*|\/\\]+(?=\s|$)/gi, " ")
}
function latin(text) {
    var up = faces(text).toUpperCase(), o = ""
    for (var i = 0; i < up.length; i++) o += LETTERS[up.charAt(i)] || up.charAt(i)
    return o
}
// The same text, or nothing when none of it can be shown
function readable(text) { return word(latin(text)).width ? text : "" }
// What video sites add around the names is left out, and the band when the song's name repeats it
function bandName(artist) { return latin(artist).replace(/ - TOPIC$/, "").replace(/VEVO$/, "").trim() }
function songName(song, band) {
    var s = latin(song), t = s.replace(/\([^)]*(OFFICIAL|LYRIC|VIDEO|AUDIO|VISUALI|\bHD\b|\bHQ\b|\b4K\b)[^)]*\)/g, "").replace(/\s+/g, " ").trim()
    if (band && t.indexOf(band + " - ") === 0) t = t.slice(band.length + 3)
    return t || s
}
// How many letters from the beginning fit, at least one. This runs in the phone's home screen, which stands still
// meanwhile: so never by measuring the whole of a long text again and again.
function fits(text, max) {
    var n = 1
    while (n < text.length && word(text.slice(0, n + 1)).width <= max) n++
    return n
}
var LONGEST = 700, NAME = 120                                                       // more than three pages can hold, and a name
function wrap(text, max) {
    var out = [], line = "", words = text.slice(0, LONGEST).split(/\s+/)
    for (var i = 0; i < words.length; i++) {
        var w = words[i]
        if (!word(w).width) continue
        if (line && word(line + " " + w).width <= max) { line += " " + w; continue }
        if (line) out.push(line)
        for (var n = fits(w, max); n < w.length; n = fits(w, max)) {
            out.push(w.slice(0, n))
            w = w.slice(n)
        }
        line = word(w).width ? w : ""
    }
    if (line) out.push(line)
    return out
}
// Five lines in all: the band gets one, or two when the song leaves room
function musicLines(song, artist) {
    var band = bandName(artist), a = wrap(songName(song, band), 62), b = wrap(band, 62)
    var low = Math.min(b.length, a.length > 3 ? 1 : 2)
    return { song: a, band: b.slice(0, low), room: 5 - low }
}
function fine(ctx, w, left, y) {
    var color = ctx.fillStyle
    for (var c = 0; c < w.cells.length; c++) {
        if (w.cells[c][2]) ctx.fillStyle = LOW      // a heart is red
        if (w.cells[c][3]) ctx.fillStyle = w.cells[c][3]
        ctx.fillRect((left + w.cells[c][0]) * 2, y + w.cells[c][1] * 2, 2, 2)
        if (w.cells[c][2] || w.cells[c][3]) ctx.fillStyle = color
    }
}
// The same on the dotted board: EDGE px of black around each letter, so that the board's dots do
// not touch it
var EDGE = 1
function fineOn(ctx, w, left, y, color) {
    ctx.fillStyle = "#000000"
    if (EDGE) for (var c = 0; c < w.cells.length; c++) ctx.fillRect((left + w.cells[c][0]) * 2 - EDGE, y + w.cells[c][1] * 2 - EDGE, 2 + 2 * EDGE, 2 + 2 * EDGE)
    ctx.fillStyle = color
    fine(ctx, w, left, y)
}

// ---------- the clock ----------
// In a line on top, 14 px high: the mobile network on the left, Wi-Fi on the right. The number of
// a cell says from how much signal on it is lit, the rest stays dark. Cells are 2 px, as in the small
// letters; only Wi-Fi is in single pixels, its arcs run together in bigger ones.
var UNLIT = "#3a3a3a"
var KINDS = { "LTE": ["1...111.111","1....1..1..","1....1..11.","1....1..1..","111..1..111"], "5G": ["111.111","1...1..","111.1.1","..1.1.1","111.111"],
              "3G": ["111.111","..1.1..",".11.1.1","..1.1.1","111.111"], "2G": ["111.111","..1.1..","111.1.1","1...1.1","111.111"] }
var FAN = ["......33333333......","...33333333333333...",".333333333333333333.","33333..........33333","333..............333",
           ".......222222.......",".....2222222222.....","....222222222222....","....222......222....","....................",
           ".........11.........","........1111........","........1111........",".........11........."]
var PLANE = ["....1....","....1....","..11111..","111111111","....1....","....1....","...111..."]
function cells(ctx, rows, left, y, size, much) {
    for (var edge = 1; edge >= 0; edge--)               // the black around all of it first
        for (var j = 0; j < rows.length; j++)
            for (var k = 0, n; k < rows[j].length; k += n) {
                var from = rows[j].charAt(k)
                n = 1
                while (rows[j].charAt(k + n) === from) n++          // the same beside it: in one piece
                if (from === ".") continue
                ctx.fillStyle = edge ? "#000000" : Number(from) <= much ? WHITE : UNLIT
                ctx.fillRect(left + k * size - edge, y + j * size - edge, n * size + 2 * edge, size + 2 * edge)
            }
}
// Five, 3 px wide, each 3 px higher than the one before
function bars(ctx, left, bottom, much) {
    for (var edge = 1; edge >= 0; edge--)
        for (var i = 0; i < 5; i++) {
            ctx.fillStyle = edge ? "#000000" : i < much ? WHITE : UNLIT
            ctx.fillRect(left + i * 5 - edge, bottom - 2 - i * 3 - edge, 3 + 2 * edge, 2 + i * 3 + 2 * edge)
        }
}
// n as Network.qml tells it: mobile = bars, none (no SIM), plane, or empty: not known yet
function signal(ctx, n) {
    if (n.mobile === "plane") cells(ctx, PLANE, 4, 5, 2, 1)
    if (n.mobile === "none") fineOn(ctx, word(tr("NO SIM")), 2, 9, WHITE)
    if (n.mobile === "bars") {
        bars(ctx, 4, 19, n.bars)
        if (KINDS[n.kind]) cells(ctx, KINDS[n.kind], 32, 9, 2, 1)
    }
    if (n.wifi > 0) cells(ctx, FAN, 104, 5, 1, n.wifi)
}
// Without n: no signs, and the rest in the middle
function face(ctx, time, level, colon, n) {
    board(ctx)
    if (n) signal(ctx, n)
    dotsMid(ctx, SMALL, day(time), n ? 9 : 5, WHITE)
    bigClock(ctx, time.getHours(), time.getMinutes(), colon, BLUE, n ? 3 : 0)
    if (level >= 0) dotsMid(ctx, SMALL, level + "%", n ? 32 : 30, level <= 15 ? LOW : WHITE)
}

// ---------- the music page ----------
// from: the first line shown of a song too long even so
var SPEAKER = ["..#", "###", "###", "###", "..#"]
// loud: the volume instead of the three signs, out of most; -1 or nothing: the signs
function music(ctx, time, lines, from, skip, loud, most) {
    board(ctx)
    dotsMid(ctx, SMALL, clock(time), 1, WHITE)
    var back = []
    for (var r = 0; r < 5; r++) back.push(NEXT[r].split("").reverse().join(""))
    if (loud >= 0 && most > 0) {
        picture(ctx, SPEAKER, 2, 8, WHITE)
        for (var i = 0, lit = loud ? Math.max(1, Math.round(loud / most * 22)) : 0; i < 22; i++) {
            ctx.fillStyle = i < lit ? YELLOW : "#3a3a3a"
            for (r = 9; r < 12; r++) dot(ctx, 6 + i, r)
        }
    } else {
        picture(ctx, back, 3, 8, skip < 0 ? YELLOW : GREY)
        picture(ctx, PLAY, 13, 8, GREEN)
        picture(ctx, NEXT, 21, 8, skip > 0 ? YELLOW : GREY)
    }
    ctx.fillStyle = "#000000"
    ctx.fillRect(0, 56, 128, 104)
    var show = lines.song.slice(from, from + lines.room), n = show.length + lines.band.length
    var y = 66 + Math.floor((90 - (n * 18 + (lines.band.length ? 4 : 0) - 8)) / 2)
    for (i = 0; i < n; i++) {
        var isBand = i >= show.length, w = word(isBand ? lines.band[i - show.length] : show[i])
        if (i === show.length) y += 4
        ctx.fillStyle = isBand ? BLUE : WHITE
        fine(ctx, w, Math.floor((64 - w.width) / 2), y)
        y += 18
    }
}

// ---------- weather ----------
var INK = { "Y": YELLOW, "W": WHITE, "G": GREY, "B": BLUE, "M": WARM, "A": AMBER }
function ink(ctx, rows, c, r) {
    for (var j = 0; j < rows.length; j++)
        for (var k = 0; k < rows[j].length; k++) {
            var i = rows[j].charAt(k)
            if (i === ".") continue
            ctx.fillStyle = INK[i]
            dot(ctx, c + k, r + j)
        }
}
var SUN = ["....YYYYY....","..YYYYYYYYY..","..YYYYYYYYY..",".YYYYYYYYYYY.",".YYYYYYYYYYY.",".YYYYYYYYYYY.","..YYYYYYYYY..","..YYYYYYYYY..","....YYYYY...."]
var RAYS = [[[14, 1], [14, 15], [6, 8], [22, 8], [8, 2], [20, 2], [8, 14], [20, 14]],
            [[14, 0], [14, 16], [5, 8], [23, 8], [7, 1], [21, 1], [7, 15], [21, 15]]]
var MOON = ["....MMMM...","..MMMM.....",".MMMM......",".MMM.......","MMMM.......","MMMM.......","MMMM.......","MMMMM.....M",".MMMMM..MMM",".MMMMMMMMM.","..MMMMMMM..","....MMMM..."]
var CLOUD = ["......WWWWW.......",".....WWWWWWW......","....WWWWWWWWWWW...","..WWWWWWWWWWWWWW..",".WWWWWWWWWWWWWWWW.","WWWWWWWWWWWWWWWWWW","WWWWWWWWWWWWWWWWWW",".WWWWWWWWWWWWWWWW."]
var GREYCLOUD = CLOUD.map(function(r) { return r.replace(/W/g, "G") })
var HALFSUN = ["....Y.....","Y...Y...Y.",".Y.....Y..","...YYY....","..YYYYY...",".YYYYYYY..",".YYYYYYY.."]
var HALFMOON = ["...MMM..",".MMM....",".MM.....","MMM.....","MMM.....","MMMM..M.",".MMMMM.."]
var FLASH = ["...YYY","..YYY.",".YYYYY","...YY.","..YY..",".YY..."]
// What the sky does, from the forecast's own number (WMO)
function sky(code) {
    if (code >= 95) return "storm"
    if (code >= 85 || (code >= 71 && code <= 77)) return "snow"
    if (code >= 51) return "rain"
    if (code >= 45) return "fog"
    return code >= 3 ? "cloud" : code === 2 ? "partly" : "clear"
}
// The picture has rows 1 to 16; step goes up four times a second
function skyPicture(ctx, code, day, step) {
    var k = sky(code), i, j
    if (k === "clear") {
        if (!day) { ink(ctx, MOON, 9, 3); return }
        ink(ctx, SUN, 8, 4)
        ctx.fillStyle = YELLOW
        var rays = RAYS[Math.floor(step / 3) % 2]
        for (i = 0; i < rays.length; i++) if (rays[i][1] > 0) dot(ctx, rays[i][0], rays[i][1])
        return
    }
    if (k === "partly") {
        if (day) ink(ctx, HALFSUN, 14, 2); else ink(ctx, HALFMOON, 16, 1)
        ink(ctx, CLOUD, 5, 7)
        return
    }
    if (k === "cloud") { ink(ctx, GREYCLOUD, 10, 2); ink(ctx, CLOUD, 4, 7); return }
    if (k === "fog") {
        ink(ctx, GREYCLOUD, 6, 1)
        ctx.fillStyle = GREY
        for (j = 0; j < 3; j++)
            for (i = 0; i < 16; i++) if ((i + j * 5 + Math.floor(step / 4)) % 8 < 6) dot(ctx, 7 + i, 11 + j * 2)
        return
    }
    ink(ctx, k === "snow" ? CLOUD : GREYCLOUD, 6, 1)
    if (k === "storm" && step % 12 !== 1 && step % 12 !== 3) ink(ctx, FLASH, 12, 10)
    ctx.fillStyle = k === "snow" ? WHITE : BLUE
    for (i = 0; i < 5; i++) {
        if (k === "storm" && i > 0 && i < 4) continue
        var fall = (Math.floor(step / (k === "snow" ? 3 : 1)) + i * 3) % 7, c = 7 + i * 4
        if (k === "snow") { dot(ctx, c + (fall % 2), 10 + fall); continue }
        for (j = 0; j < 2; j++) if (10 + fall + j < 17) dot(ctx, c, 10 + fall + j)
    }
}
var MINUS = ["....","....","....","....","....","####","####"], DEGREE = [".##.","#..#","#..#",".##."]
// Before the name of a town that was found by the phone's location
var PIN = [".###.","#####","##.##","#####",".###.",".###.","..#.."]
function weather(ctx, w, step) {
    board(ctx)
    skyPicture(ctx, w.code, w.day, step)
    var v = String(Math.abs(w.now)), wd = wide(BIG, v) + 5 + (w.now < 0 ? 5 : 0), x = Math.floor((30 - wd) / 2) + (w.now < 0 ? 0 : 1)
    if (w.now < 0) { picture(ctx, MINUS, x, 18, WHITE); x += 5 }
    dots(ctx, BIG, v, x, 18, WHITE)
    picture(ctx, DEGREE, x + wide(BIG, v) + 1, 18, WHITE)
    ctx.fillStyle = "#000000"
    ctx.fillRect(0, 122, 128, 38)
    var name = latin(w.city), pin = w.here ? 7 : 0, lines = word(name).width <= 64 - pin ? [name] : wrap(name, 62 - pin)
    var city = word(lines[Math.floor(step / 8) % lines.length] || "")       // one too long: its lines in turn
    var from = Math.floor((64 - pin - city.width) / 2)
    ctx.fillStyle = CORAL
    for (var j = 0; pin && j < PIN.length; j++) for (var k = 0; k < 5; k++) if (PIN[j].charAt(k) === "#") ctx.fillRect((from + k) * 2, 128 + j * 2, 2, 2)
    ctx.fillStyle = BLUE
    fine(ctx, city, from + pin, 130)
    var hi = word("\u2191" + w.high + "\u00b0"), lo = word("\u2193" + w.low + "\u00b0"), left = Math.floor((64 - hi.width - 6 - lo.width) / 2)
    ctx.fillStyle = CORAL
    fine(ctx, hi, left, 146)
    ctx.fillStyle = GREY
    fine(ctx, lo, left + hi.width + 6, 146)
}

// ---------- the calendar ----------
// What comes next, two at most, ready to be drawn. events: { title, start, end (ms; of a whole day the midnight after it), whole, birthday, color }.
// What is over is left out, and what is in two calendars is there once. On the same day what has a time comes before
// what lasts the whole day, so that a birthday does not hide an appointment.
function agenda(events, now) {
    var today = midnight(now), had = {}, l = []
    for (var i = 0; i < events.length; i++) {
        var e = events[i], same = [String(e.title).trim().toLowerCase(), e.start, e.end, e.whole].join("|")
        if (!(e.start > now || e.end > now) || had[same]) continue
        had[same] = true
        l.push({ e: e, day: Math.max(today, midnight(e.start)) })
    }
    l.sort(function(a, b) { return a.day - b.day || (a.e.whole ? 1 : 0) - (b.e.whole ? 1 : 0) || a.e.start - b.e.start || (a.e.title < b.e.title ? -1 : a.e.title > b.e.title ? 1 : 0) })
    return l.slice(0, 2).map(function(o) {
        var e = o.e, title = String(e.title).slice(0, NAME), lines = legible(title) ? wrap(said(title), 62) : []
        if (!lines.length) lines = [latin(tr("EVENT"))]
        if (e.birthday) lines = wrap(said("\uD83C\uDF82 " + lines.join(" ")), 62)
        return { when: span(e, now, today), title: lines, color: bright(e.color) }
    })
}
function midnight(ms) { var d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() }
// TODAY 17:00, FRI 1 17:00, NOW - 18:30; of whole days TODAY, FRI 1 - SUN 3
function span(e, now, today) {
    var from = midnight(e.start), to = midnight(Math.max(e.start, e.end - 1)), begun = e.start <= now
    function name(d) { return latin(d === today ? tr("TODAY") : day(new Date(d))) }
    if (!e.whole && !begun) return name(from) + " " + clock(new Date(e.start))
    var a = e.whole ? name(Math.max(from, today)) : latin(tr("NOW")), b = !e.whole && to === today ? clock(new Date(e.end)) : name(to)
    if (e.whole && to <= Math.max(from, today)) return a
    return word(a + " - " + b).width <= 62 ? a + " - " + b : a + "-" + b
}
// A calendar's colour may be too dark to be read on black
function bright(color) {
    var m = /^#(?:..)?(..)(..)(..)$/.exec(String(color)), c = m ? [1, 2, 3].map(function(i) { return parseInt(m[i], 16) }) : null
    if (!c || c.some(isNaN)) return BLUE
    var light = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, k = Math.max(0, (140 - light) / (255 - light))
    return "#" + c.map(function(v) { return ("0" + Math.round(v + (255 - v) * k).toString(16)).slice(-2) }).join("")
}
// How many lines of each title there is room for: one alone has five; two share four, and a short one leaves its room to the other
function agendaRooms(list) {
    var n = list.map(function(e) { return e.title.length })
    return n.length < 2 ? [5] : [Math.max(2, 4 - n[1]), Math.max(2, 4 - n[0])]
}
// step: a title too long even so moves up a line with each
function agendaPage(ctx, time, list, step) {
    board(ctx)
    dotsMid(ctx, SMALL, clock(time), 1, WHITE)
    ctx.fillStyle = "#000000"
    ctx.fillRect(0, 32, 128, 128)
    var rooms = agendaRooms(list), show = list.map(function(e, i) {
        var more = Math.max(0, e.title.length - rooms[i]), from = more ? step % (more + 1) : 0
        return e.title.slice(from, from + rooms[i])
    })
    var high = -8
    for (var i = 0; i < show.length; i++) high += (1 + show[i].length) * 18 + (i ? 8 : 0)
    var y = 38 + Math.floor((118 - high) / 2)
    for (i = 0; i < show.length; i++) {
        [list[i].when].concat(show[i]).forEach(function(line, j) {
            var w = word(line)
            ctx.fillStyle = j ? WHITE : list[i].color
            fine(ctx, w, Math.floor((64 - w.width) / 2), y)
            y += 18
        })
        y += 8
    }
}

// ---------- how long the lights being tried out stay on ----------
function countdown(ctx, left) {
    board(ctx)
    dotsMid(ctx, BIG, String(left), 9, WHITE)
    ctx.fillStyle = YELLOW
    for (var i = 0; i < Math.min(left, 10); i++) for (var r = 25; r < 27; r++) { dot(ctx, 1 + i * 3, r); dot(ctx, 2 + i * 3, r) }
    ctx.fillStyle = "#000000"
    ctx.fillRect(0, 122, 128, 38)
    var w = word("LIGHTS")
    ctx.fillStyle = BLUE
    fine(ctx, w, Math.floor((64 - w.width) / 2), 134)
}

// ---------- news: messages, missed calls, a call from a long name ----------
// The name of a group; if there are no letters in it, its emojis, else the page would look as if the person wrote to you alone
function crowd(name) {
    for (var i = 0; i < name.length; i++) if ((SMALL[name.charAt(i)] || MARKS[name.charAt(i)]) && /[^\s!-\/:-@]/.test(name.charAt(i))) return name
    var s = said(name)
    return /[\uE000-\uE0FF]/.test(s) ? s : latin(tr("GROUP"))
}
// "Group: person" becomes two names, the group above in blue. Four lines in all.
function newsLines(kind, name, app) {
    var s = latin(String(name).slice(0, NAME)).trim(), m = kind === "message" ? s.match(/^(.*?)\s*:\s+(.+)$/) : null
    if (/^[+\d][\d\s()\/-]{8,}$/.test(s)) s = twoLines(s)
    var who = wrap(m ? m[2] : s, 62), group = m ? wrap(crowd(m[1]), 62) : []
    if (!who.length) { who = group; group = [] }
    if (!who.length) who = wrap(latin(tr(kind === "message" ? "New message" : kind === "missed" ? "Missed call" : "Incoming call")), 62)      // no letters for it
    // Which app calls; and which one wrote, when it has no sign and its name is not there already
    if (app && (kind !== "message" ? sign(app) : !m && !sign(app) && s.indexOf(latin(app)) < 0)) group = wrap(latin(app), 62)
    var most = Math.max(1, 4 - who.length)
    if (group.length > most) {
        var last = group[most - 1]
        while (word(last + "..").width > 62) last = last.slice(0, -1)
        group = group.slice(0, most)
        group[most - 1] = last + ".."
    }
    return { group: group, who: who, room: 4 - group.length }
}
// The apps people know by their sign, 26 x 26 cells of 2 px (made by tools/signs.py):
// c = the app's colour, w = white, k = black. Others get the plain bubble.
var SIGNS = {
    "whatsapp": ["...........ccccc..........","........ccccccccccc.......","......ccccccccccccccc.....",".....ccccccccccccccccc....","....ccccccccccccccccccc...","...cccccccccccccccccccc...","..cccccccccccccccccccccc..","..cccwwwwwccccccccccccccc.","..cccwwwwwccccccccccccccc.",".ccccwwwwwccccccccccccccc.",".cccccwwwwcccccccccccccccc",".cccccwwwwcccccccccccccccc",".cccccwwwwcccccccccccccccc",".ccccccwwwwccccccccccccccc",".ccccccwwwwwcccccccccccccc",".cccccccwwwwwccwwwwcccccc.",".ccccccccwwwwwwwwwwcccccc.","..ccccccccwwwwwwwwwcccccc.","..cccccccccwwwwwwwwccccc..","..cccccccccccwwwwwwccccc..",".cccccccccccccccccccccc...",".ccccccccccccccccccccc....",".cccccccccccccccccccc.....",".cccccccccccccccccc.......",".cccc.....ccccccc.........",".c........................"],
    "signal": ["..........cc...c..........","........cccc..ccccc.......",".........c......cc........","....ccc.............cc....","...ccc....cccccc....ccc...","...cc...cccccccccc...cc...",".......cccccccccccc...c...",".c....cccccccccccccc......",".cc..cccccccccccccccc...c.",".cc..cccccccccccccccc..cc.","cc..cccccccccccccccccc..cc","....cccccccccccccccccc..cc","....cccccccccccccccccc....","....cccccccccccccccccc....","cc..cccccccccccccccccc....","cc..cccccccccccccccccc..cc",".cc.ccccccccccccccccc..cc.",".c..ccccccccccccccccc..cc.","....cccccccccccccccc....c.","cc..ccccccccccccccc.......","cc..cccccccccccccc...cc...","cc..cccccccccccc....ccc...","cc.................ccc....","cc..cccccc......c.........","ccccccccccc..ccccc........",".cc.......c...cc.........."],
    "viber": [".....cccccccccccccccc.....","....cccccccccccccccccc....","...cccccccccccccccccccc...","..cccccccccccccccccccccc..",".ccccccccccccwwwwcccccccc.",".cccccccccccccccwwccccccc.",".cccccwwwwcccccccwccccccc.",".cccccwwwwcccwwwcwwcccccc.",".cccccwwwwcccccwccwcccccc.",".cccccwwwwccccccccccccccc.",".cccccwwwcccccccccccccccc.",".ccccccwwwccccccccccccccc.",".ccccccwwwwcccccccccccccc.",".cccccccwwwwccwwwcccccccc.",".ccccccccwwwwwwwwcccccccc.",".cccccccccwwwwwwwcccccccc.",".ccccccccccwwwwwwcccccccc.","..ccccccccccccwwwccccccc..","...cccccccccccccccccccc...","....cccccccccccccccccc....",".....cccccccccccccccc.....","........ccccc.............","........cccc..............","........ccc...............","........cc................","........c................."],
    "telegram": ["..........cccccc..........",".......cccccccccccc.......",".....cccccccccccccccc.....","....cccccccccccccccccc....","...cccccccccccccccccccc...","..cccccccccccccccccccccc..","..cccccccccccccccccwwccc..",".ccccccccccccccccwwwwcccc.",".cccccccccccccwwwwwwwcccc.",".cccccccccccwwwwccwwwcccc.","cccccccccwwwwwwccwwwwccccc","cccccccwwwwwwcccwwwwcccccc","cccccwwwwwwwcccwwwwwcccccc","ccccccwwwwccwcwwwwwwcccccc","cccccccccccwcwwwwwwwcccccc","ccccccccccwcwwwwwwwwcccccc",".cccccccccwcwwwwwwwcccccc.",".cccccccccwcwcwwwwwcccccc.",".cccccccccwwccccwwwcccccc.","..cccccccccccccccwwccccc..","..cccccccccccccccccccccc..","...cccccccccccccccccccc...","....cccccccccccccccccc....",".....cccccccccccccccc.....",".......cccccccccccc.......","..........cccccc.........."],
    "mail": ["..........................","..........................","..........................","..........................",".cccccccccccccccccccccccc.","cccccccccccccccccccccccccc","ckkcccccccccccccccccccckkc","cckkkcccccccccccccccckkkcc","ccckkkcccccccccccccckkkccc","ccccckkcccccccccccckkkcccc","cccccckkcccccccccckkcccccc","ccccccckkkcccccckkkccccccc","cccccccckkkcccckkkcccccccc","cccccccckckkcckkkkkccccccc","ccccccckccckkkkccckccccccc","cccccckccccckkccccckcccccc","ccccckcccccccccccccckccccc","cccckcccccccccccccccckcccc","ccckcccccccccccccccccckccc","cckcccccccccccccccccccckcc","cccccccccccccccccccccccccc",".cccccccccccccccccccccccc.","..........................","..........................","..........................",".........................."]
}
function sign(app) {
    var a = app.toLowerCase()
    for (var k in SIGNS) if (a.indexOf(k) >= 0) return SIGNS[k]
    return null
}
// from: the first line shown of a name too long even so
function news(ctx, kind, time, lines, from, many, tint, blink, app) {
    board(ctx)
    dotsMid(ctx, SMALL, clock(time), 1, WHITE)
    var w = kind === "message" ? 14 : 12, x = Math.floor((30 - w - (many ? 2 + wide(BIG, many) : 0)) / 2)
    var show = lines.group.concat(lines.who.slice(from, from + lines.room)), gap = lines.group.length ? 2 : 0
    // The sign is in the middle with one line below it, and two rows of dots higher with each more
    var top = 8 + 2 * Math.max(0, 4 - show.length)
    var rows = kind === "message" ? sign(app || "") : null
    if (rows) {
        for (var j = 0; j < rows.length; j++)
            for (var k = 0; k < rows[j].length; k++) {
                var ch = rows[j].charAt(k)
                if (ch === ".") continue
                ctx.fillStyle = ch === "w" ? WHITE : ch === "k" ? "#000000" : tint
                ctx.fillRect(6 + x * 4 + k * 2, top * 4 - 4 + j * 2, 2, 2)
            }
    } else if (kind === "message") picture(ctx, BUBBLE, x, top, tint)
    else {
        picture(ctx, HANDSET, x, top, kind === "call" ? GREEN : LOW)
        if (kind === "missed") picture(ctx, CROSS, x, top, WHITE)
        else if (blink) picture(ctx, WAVES, x, top, WHITE)
    }
    if (many) dots(ctx, BIG, many, x + w + 2, top, WHITE)
    var y = 91 + Math.floor((66 - (show.length * 18 + gap - 8)) / 2)
    for (var i = 0; i < show.length; i++) {
        if (i === lines.group.length) y += gap
        var l = word(show[i])
        fineOn(ctx, l, Math.floor((64 - l.width) / 2), y, i < lines.group.length ? BLUE : WHITE)
        y += 18
    }
}

// ---------- clearing a notice ----------
var BIN = ["....###....","...#...#...","###########","...........",".#########.",".##.#.#.##.",".##.#.#.##.",".##.#.#.##.",".##.#.#.##.",".##.#.#.##.",".#########."]
var TICK = ["...........##","..........###",".........###.","........###..","##.....###...","###...###....",".###.###.....","..#####......","...###.......","....#........"]
// The whole width in narrow letters
var CLEARED = [".##.#...###..#..##..###.##.","#...#...#...#.#.#.#.#...#.#","#...#...##..###.##..##..#.#","#...#...#...#.#.#.#.#...#.#",".##.###.###.#.#.#.#.###.##."]
// Whose: two lines at most, the group's name above in blue
// ---------- emojis in the text of a message ----------
// The most used ones, 9 x 9, each also for those that look much the same (their code points). In a text each is one
// character, from \uE000 on, the heart last. In names they are left out,
// but for a group that is called nothing else (crowd), and so is here what is not among them.
var EMOJI = [
    { of: "1F642 1F60A 1F603 1F604 1F600 1F601 1F607 1F917 1F60C 1F60B 263A", rows: ["..yyyyy..",".yyyyyyy.","yykyyykyy","yykyyykyy","yyyyyyyyy","ykyyyyyky","yykyyykyy",".yykkkyy.","..yyyyy.."] },
    { of: "1F602 1F923 1F606 1F605 1F639", rows: ["..yyyyy..",".yyyyyyy.","ykkyyykky","yyyyyyyyy","bykkkkkyb","bykwwwkyb","byykkkyyb",".yyyyyyy.","..yyyyy.."] },
    { of: "1F60D 1F970 1F929 1F63B", rows: ["..yyyyy..",".yyyyyyy.","rryryrryr","rrrryrrrr","yrryyyrry","yyyyyyyyy","ykyyyyyky",".ykkkkky.","..yyyyy.."] },
    { of: "1F618 1F617 1F619 1F61A", rows: ["..yyyyy..",".yyyyyyy.","yykyykkyy","yykyyyyyy","yyyyyyyyy","yyyykyyyy","yyyyykyrr",".yyykyrrr","..yyyy.r."] },
    { of: "1F62D 1F622 1F625 1F63F", rows: ["..yyyyy..",".yyyyyyy.","ykkyyykky","ybyyyyyby","ybyyyyyby","ybykkkyby","ybkyyykby",".byyyyyb.","..yyyyy.."] },
    { of: "1F609 1F61C", rows: ["..yyyyy..",".yyyyyyy.","yykyyyyyy","yykyykkky","yyyyyyyyy","ykyyyyyky","yykyyykyy",".yykkkyy.","..yyyyy.."] },
    { of: "1F44D", rows: ["....ss...","....ss...","...sss...","..ssssss.","sssssssss","ss.ssssss","ss.ssssss","ss.sssss.","...ssss.."] },
    { of: "1F525", rows: ["....o....","...oo....","...ooo...",".o.oooo..",".oooooooo","ooooyyooo","oooyyyyoo",".ooyyyyo.","..oyyyo.."] },
    { of: "1F64F", rows: ["...sss...","...sks...","..sskss..","..sskss..",".ssskss..",".ssskssss",".ssskssss","bbbskbbbb","bbb...bbb"] },
    { of: "1F389 1F38A 1F973", rows: ["r..b..g..","..r...r.b","...y.g...","..yyy..r.","..yoyy...",".yyyoyy.g",".yoyyy...","yyyoy....","yyy......"] },
    { of: "1F35F", rows: ["..y..y...",".yy.yy.y.",".yyoyyoy.",".yyoyyoy.","rryoyyorr","rrrrrrrrr","rrrwwwrrr",".rrrrrrr.",".rrrrrrr."] },
    { of: "1F355", rows: [".nnnnnnn.","nnnnnnnnn","yyyyyyyyy",".yrryyyy.",".yrryrry.","..yyyrry.","..yyyyy..","...yry...","....y...."] },
    { of: "1F354 1F96A", rows: ["..nnnnn..",".nnwnnwn.","nnnnnnnnn","ggggggggg","yyyyyyyyy","rrrrrrrrr","nnnnnnnnn",".nnnnnnn.","........."] },
    { of: "1F37A 1F37B", rows: [".wwwww...","wwwwwww..","wwwwwwwww","yyyyyyy.w","yoyoyoy.w","yoyoyoy.w","yoyoyoyww","yyyyyyy..","yyyyyyy.."] },
    { of: "2615 1F375", rows: ["..w..w...","...w..w..","..w..w...",".........","wwwwwwwww","wnnnnnw.w","wwwwwwwww","wwwwwww..",".wwwww..."] },
    { of: "1F377 1F378 1F379 1F942", rows: ["..w...w..","..w...w..","..rrrrr..","..rrrrr..","...rrr...","....w....","....w....","....w....","..wwwww.."] },
    { of: "1F382 1F370 1F9C1", rows: ["..o.o.o..","..w.w.w..",".........",".ppppppp.",".pwpwpwp.",".nnnnnnn.",".wwwwwww.",".nnnnnnn.","wwwwwwwww"] },
    { of: "26BD", rows: ["..wwwww..",".wdwwwdw.","wwwwwwwww","wwwkkkwww","dwwkkkwwd","wwwwkwwww","wwwwwwwww",".wwdwdww.","..wwwww.."] },
    { of: "1F3C0", rows: ["..oonoo..",".noonoon.","oonononoo","oonononoo","nnnnnnnnn","oonononoo","oonononoo",".noonoon.","..oonoo.."] },
    { of: "1F697 1F698 1F699 1F695 1F3CE", rows: ["..rrrrr..",".rbbrbbr.",".rbbrbbr.","rrrrrrrrr","yrrrrrrry","rrrrrrrrr","rrrrrrrrr",".dd...dd.",".dd...dd."] },
    { of: "1F3E0 1F3E1 1F3D8", rows: ["....r....","...rrr...","..rrrrr..",".rrrrrrr.","rrrrrrrrr",".wwwwwww.",".wbbwnnw.",".wbbwnnw.",".wwwwnnw."] },
    { of: "1F436 1F415 1F429", rows: ["nn.....nn","nnnnnnnnn","nnsssssnn","nnksssknn","n.sssss.n","..swwws..","..wkkkw..","..wwkww..","...rrr..."] },
    { of: "1F431 1F408", rows: ["o.......o","oo.....oo","ooooooooo","ooooooooo","ogkoookgo","ooookoooo","oowwpwwoo",".owwwwwo.","..ooooo.."] },
    { of: "1F3B5 1F3B6 1F3BC", rows: ["...bbbbbb","...bbbbbb","...b....b","...b....b","...b....b","...b....b",".bbb..bbb","bbbb.bbbb",".bb...bb."] },
    { of: "1F3AE 1F579", rows: [".........","..ddddd..",".ddddddd.","ddwdddrdd","dwwwdgdbd","ddwdddydd","ddddddddd","ddd...ddd",".d.....d."] },
    { of: "2600 1F31E 1F324", rows: ["....y....",".y.....y.","...yyy...","..yyyyy..","y.yyyyy.y","..yyyyy..","...yyy...",".y.....y.","....y...."] },
    { of: "1F319 1F31B 1F31C 1F31A", rows: ["...yyy...","..yyy....",".yyy.....",".yyy.....",".yyy.....",".yyyy...y","..yyyyyyy","...yyyyy.","....yy..."] },
    { of: "2B50 1F31F 2728", rows: ["....y....","....y....","...yyy...","yyyyyyyyy",".yyyyyyy.","..yyyyy..","..yyyyy..",".yyy.yyy.",".y.....y."] },
    { of: "2708 1F6EB 1F6EC", rows: ["....w....","....w....","...www...","...wbw...",".wwwwwww.","wwwwwwwww","....w....","...www...","..ww.ww.."] },
    { of: "1F680", rows: ["....r....","...rrr...","...www...","...wbw...","...www...","..rwwwr..",".rrwwwrr.","....o....","...oyo..."] },
    { of: "1F451", rows: [".........","y...y...y","yy.yyy.yy","yyyyyyyyy","yyyyyyyyy","yryybyyry","yyyyyyyyy",".........","yyyyyyyyy"] },
    { of: "1F480 2620", rows: ["..wwwww..",".wwwwwww.","wwwwwwwww","wkkwwwkkw","wkkwwwkkw","wwwwkwwww",".wwwwwww.","..wkwkw..","..wkwkw.."] },
    { of: "1F338 1F33A 1F337 1F490 1F33C", rows: ["...ppp...","...ppp...","ppppppppp","pppyyyppp",".ppyyypp.","pppyyyppp","ppppppppp","...ppp...","...ppp..."] },
    { of: "1F4B0 1F4B8 1F4B5 1F911", rows: ["...ggg...","....g....","...ggg...","..ggygg..",".gyyyyyg.","ggygygggg",".gyyyyyg.","ggggygygg",".gyyyyyg."] },
    { of: "", rows: [".........",".rrr.rrr.","rrrrrrrrr","rrrrrrrrr","rrrrrrrrr",".rrrrrrr.","..rrrrr..","...rrr...","....r...."] }
]
var TINTS = { "y": "#ffd02e", "k": "#000000", "w": WHITE, "b": BLUE, "r": LOW, "o": "#ff8a1f", "s": "#ffc83d", "g": GREEN, "p": "#ff8fb3", "n": "#b5713a", "d": "#a8a8a8" }
var EMOJIS = {}
for (var e = 0; e < EMOJI.length; e++) EMOJI[e].of.split(" ").forEach(function(code) { if (code) EMOJIS[code] = String.fromCharCode(0xE000 + e) })
var HEART = String.fromCharCode(0xE000 + EMOJI.length - 1)
function emoji(ch) { return EMOJI[ch.charCodeAt(0) - 0xE000] }
function said(text) {
    var o = "", s = String(text).slice(0, LONGEST).replace(/\s+/g, " ").replace(/[\uE000-\uF8FF]/g, "")
    s = s.replace(/<3+|[\u2661\u2665\u2763\u2764]|\uD83D[\uDC93\uDC95-\uDC9F\uDDA4]|\uD83E[\uDD0D\uDD0E\uDDE1\uDE75-\uDE77]/g, HEART)
    for (var i = 0; i < s.length; i++) {
        var a = s.charCodeAt(i), b = s.charCodeAt(i + 1), code = a
        if (a >= 0xD800 && a < 0xDC00 && b >= 0xDC00 && b < 0xE000) { code = (a - 0xD800) * 0x400 + b - 0xDC00 + 0x10000; i++ }
        var is = EMOJIS[code.toString(16).toUpperCase()]
        if (is) o += is
        else if (code >= 0x1F000 && code < 0x1FB00 || code >= 0x2600 && code < 0x27C0 || code === 0xFE0F || code === 0x200D) continue
        else o += code > 0xFFFF ? s.substr(i - 1, 2) : s.charAt(i)
    }
    return latin(o).trim()
}

// ---------- the text of a message, if chosen in the app ----------

function cut(line, most) {
    if (word(line).width <= most) return line
    var n = 0
    while (n < line.length && word(line.slice(0, n + 1) + "..").width <= most) n++
    return line.slice(0, n).trim() + ".."
}
// Whole; else the first name and the initial of the last one; else cut. Of a number the end says more
function person(s) {
    if (word(s).width <= 62) return s
    if (/^[+\d][\d\s()\/-]{5,}$/.test(s)) { s = plain(s); while (word(".." + s).width > 62) s = s.slice(1); return ".." + s }
    var w = s.split(/\s+/), brief = w[0] + " " + w[w.length - 1].charAt(0) + "."
    return w.length > 1 && word(brief).width <= 62 ? brief : cut(s, 62)
}
// There are letters for most of it: not a picture alone, nor another script
function legible(text) {
    var s = said(text).replace(/\s+/g, ""), n = 0
    for (var i = 0; i < s.length; i++) if (emoji(s.charAt(i)) || SMALL[s.charAt(i)] || MARKS[s.charAt(i)]) n++
    return n > 0 && n * 2 >= s.length
}
// Beside the sign a short name; or the group (the app, if it has no sign) and the name below, or just the time.
// The text on three pages at most. A short one is in the middle: in the board's own dots if it fits there on two lines
// without breaking a word, else in small letters if it is a single line
function textLines(name, body, app) {
    var s = latin(String(name).slice(0, NAME)).trim(), m = s.match(/^(.*?)\s*:\s+(.+)$/), group = m ? crowd(m[1]) : "", who = m ? m[2] : s
    if (!m && app && !sign(app) && s.indexOf(latin(app)) < 0) group = latin(app)
    if (!word(who).width) who = latin(tr("New message"))
    var list = typeof body === "string" ? [] : body || []                           // several, the oldest first
    var text = said(list.length ? list[list.length - 1] : body), faces = /[\uE000-\uE0FF]/.test(list.length > 1 ? said(list.join(" ")) : text)     // these are higher than letters
    var beside = !group && word(who).width <= 46, room = (beside ? 6 : 5) - (faces ? 1 : 0), most = room * 3
    var row = list.length > 1 ? inRow(list, room) : null
    if (row && row.many) return { head: beside ? who : group ? cut(group, 46) : "", who: beside ? "" : person(who), room: room, lines: row.lines, first: row.first, at: row.at, step: faces ? 19 : 17, big: null, parts: row.parts }
    var all = wrap(text, 62)
    if (all.length > most) { all = all.slice(0, most); all[most - 1] = cut(all[most - 1] + " ....", 62).replace(/[ .]*$/, "..") }
    return { head: beside ? who : group ? cut(group, 46) : "", who: beside ? "" : person(who), room: room, lines: all, step: faces ? 19 : 17, big: bigLines(text, beside), parts: Math.max(1, Math.ceil(all.length / room)) }
}
// Several messages of one person, one under the other as they came, each with a small blue sign where it begins. If they do not all fit, they go on over
// the next pages, as they came. at: on which page each begins
function inRow(list, room) {
    var rows = [], sum = 0, most = room * 3, i, r
    for (i = list.length - 1; i >= 0 && sum < most; i--) { rows.unshift(wrap(said(list[i]), 58)); sum += rows[0].length }
    function place(whole) {                                                         // whole: none that fits on one page is parted
        var o = { lines: [], first: [], at: [], many: 0 }
        rows.forEach(function(l) {
            var used = o.lines.length % room
            if (whole && used && l.length <= room && used + l.length > room) for (; used < room; used++) o.lines.push("")
            o.at.push(Math.floor(o.lines.length / room))
            if (l.length) { o.first.push(o.lines.length); o.many++ }
            o.lines = o.lines.concat(l)
        })
        o.parts = Math.max(1, Math.ceil(o.lines.length / room))
        return o
    }
    r = place(true)
    if (r.parts > 3) r = place(false)
    while (r.parts > 3) {                                                           // three pages at most, as for one: the oldest gives way
        var l = rows[0], stay = l.length - (r.lines.length - most)
        if (stay > 0) { rows[0] = l.slice(0, stay); rows[0][stay - 1] = cut(l[stay - 1] + " ....", 58).replace(/[ .]*$/, "..") } else rows.shift()
        r = place(false)
    }
    for (i = list.length - rows.length; i > 0; i--) r.at.unshift(0)
    return { lines: r.lines, first: r.first, at: r.at.map(function(n) { return Math.min(n, r.parts - 1) }), parts: r.parts, many: r.many > 1 }
}
// { lines, faces }: up to two lines of words, then up to three emojis; or up to six emojis alone
function bigLines(s, beside) {
    var m = s.match(/^([^\uE000-\uE0FF]*?)\s*([\uE000-\uE0FF\s]*)$/)
    if (!m) return null                                                             // one is between the words
    var l = wrap(m[1], 30), f = m[2].replace(/\s+/g, "")
    if (l.length > (f && !beside ? 1 : 2) || f.length > (l.length ? 3 : 6) || !(l.length + f.length)) return null
    return l.length === 0 || m[1].split(/\s+/).every(function(w) { return word(w).width <= 30 }) ? { lines: l, faces: f } : null
}
function bigText(ctx, b, beside) {
    var from = beside ? 12 : 16, n = b.lines.length, f = b.faces.length, i, j, k
    if (!n && f < 3) {                                                              // one or two alone: as big as they can be
        var size = f === 1 ? 8 : 6, x = 64 - Math.floor((f * 10 - 1) * size / 2), y = Math.floor((from * 4 + 144 - 9 * size) / 2)
        for (i = 0; i < f; i++) for (j = 0; j < 9; j++) for (k = 0; k < 9; k++) {
            var ch = emoji(b.faces.charAt(i)).rows[j].charAt(k)
            if (ch === ".") continue
            ctx.fillStyle = TINTS[ch]
            ctx.fillRect(x + (i * 10 + k) * size, y + j * size, size, size)
        }
        return
    }
    var rows = [], r = 0
    for (i = 0; i < n; i++, r += 9) rows.push([word(b.lines[i]), r])
    if (n && f) r -= n > 1 ? 3 : 2                                                  // from the last line of letters to the emojis
    for (i = 0; i < f; i += 3, r += 10) rows.push([word(b.faces.substr(i, 3)), r + 2])
    var high = f ? r - 1 : r - 4, top = Math.max(from, from + Math.floor((35 - from - high) / 2))
    for (i = 0; i < rows.length; i++) {
        var w = rows[i][0], left = Math.floor((30 - w.width) / 2)
        for (k = 0; k < w.cells.length; k++) { ctx.fillStyle = w.cells[k][3] || (w.cells[k][2] ? LOW : WHITE); dot(ctx, left + w.cells[k][0], top + rows[i][1] + w.cells[k][1]) }
    }
}
function ago(when, now) {
    if (!when) return ""
    var m = Math.floor((now - when) / 60000)
    return m < 1 ? tr("NOW") : tr(m < 60 ? "# MIN AGO" : m < 1440 ? "# H AGO" : "# D AGO").replace("#", m < 60 ? m : Math.floor(m / (m < 1440 ? 60 : 1440)))
}
function textPage(ctx, time, l, part, age, tint, app) {
    board(ctx)
    var rows = sign(app || ""), size = rows ? 1 : 2
    if (!rows) rows = BUBBLE
    for (var j = 0; j < rows.length; j++)
        for (var k = 0; k < rows[j].length; k++) {
            var ch = rows[j].charAt(k)
            if (ch === "." || ch === " ") continue
            ctx.fillStyle = ch === "w" ? WHITE : ch === "k" ? "#000000" : tint
            ctx.fillRect(3 + k * size, 5 + j * size, size, size)
        }
    fineOn(ctx, word(l.head || clock(time)), 17, 14, l.head ? BLUE : "#a8a8a8")
    if (l.who) fineOn(ctx, word(l.who), 1, 39, BLUE)
    if (l.big) {
        bigText(ctx, l.big, !l.who)
    } else if (l.lines.length === 1) {
        var one = word(l.lines[0])
        fineOn(ctx, one, Math.floor((64 - one.width) / 2), l.who ? 95 : 87, WHITE)
    } else for (var i = 0; i < l.room && part * l.room + i < l.lines.length; i++) {
        var top = (l.who ? 63 : 46) + i * l.step
        if (l.first && l.first.indexOf(part * l.room + i) >= 0) { ctx.fillStyle = BLUE; ctx.fillRect(2, top + 4, 4, 6) }        // here a message begins
        fineOn(ctx, word(l.lines[part * l.room + i]), l.first ? 5 : 1, top, WHITE)
    }
    var old = word(age)                                                              // in the middle, or beside 1/2
    fineOn(ctx, old, l.parts > 1 ? 1 : Math.floor((64 - old.width) / 2), 148, "#a8a8a8")
    if (l.parts > 1) { var n = word((part + 1) + "/" + l.parts); fineOn(ctx, n, 63 - n.width, 148, "#a8a8a8") }
}

function clearLines(kind, name, app) {
    var l = newsLines(kind, name, app), group = l.group.slice(0, 1), who = l.who.slice(0, 2 - group.length)
    function cut(list, whole) {
        if (list.length === whole.length || !list.length) return list
        var last = list[list.length - 1]
        if (/\.\.$/.test(last)) return list
        while (word(last + "..").width > 62) last = last.slice(0, -1)
        return list.slice(0, -1).concat(last + "..")
    }
    return { group: cut(group, l.group), who: cut(who, l.who) }
}
function clear(ctx, lines, done) {
    board(ctx)
    if (done) {
        picture(ctx, TICK, 9, 10, GREEN)
        if (tr("CLEARED") === "CLEARED") picture(ctx, CLEARED, 1, 25, WHITE); else heading(ctx, tr("CLEARED"), 25)
        return
    }
    heading(ctx, tr("CLEAR?"), 2)
    picture(ctx, BIN, 9, 9, LOW)
    var show = lines.group.concat(lines.who), y = show.length > 1 ? 90 : 98
    for (var i = 0; i < show.length; i++, y += 18) {
        var l = word(show[i])
        fineOn(ctx, l, Math.floor((64 - l.width) / 2), y, i < lines.group.length ? BLUE : WHITE)
    }
    var yes = word("- " + tr("YES")), no = word("+ " + tr("NO"))
    fineOn(ctx, yes, 3, 134, LOW)
    fineOn(ctx, no, 61 - no.width, 134, WHITE)
}
return { WHITE: WHITE, BLUE: BLUE, LOW: LOW, GREEN: GREEN, YELLOW: YELLOW, DAYS: DAYS, SMALL: SMALL, BIG: BIG, BOLT: BOLT, word: word, board: board, dot: dot, dots: dots, dotsMid: dotsMid, picture: picture, bigClock: bigClock, face: face, glow: glow, clock: clock, setTwelve: setTwelve, news: news, newsLines: newsLines, music: music, musicLines: musicLines, weather: weather, alarm: alarm, clear: clear, clearLines: clearLines }
})()
