// Lights: the front screen in retro dots. The phone's home screen (lipstick) shows the page named in
// dconf /desktop/lipstick-jolla-home/aux_display_view; the helper puts this one there when the front
// screen is turned on in the app, and what was chosen for it under /apps/lights-cover.
// A call always wins, then an alarm. Else: missed calls and messages, charging, low battery,
// the clock, the next alarm, the calendar, the weather. Volume up shows the next page, down the one before; the cover stays lit.
// On a message or a missed call volume down asks CLEAR?, and once more takes it away for good.
// While music plays its page comes first, and there a short press changes the song, a long one the page. Or, as
// chosen in the app: a short press changes the volume, a long one the page. Or no such page.
// All of 1 January a greeting comes before the clock, and at midnight it lights the shut phone once by itself.
import QtQuick 2.6
import Nemo.Time 1.0
import org.nemomobile.systemsettings 1.0
import com.jolla.lipstick 0.1
import org.nemomobile.lipstick 0.1
import Nemo.DBus 2.0
import Nemo.FileManager 1.0
import Amber.Mpris 1.0
import Nemo.Configuration 1.0
import Nemo.KeepAlive 1.2
import "Draw.js" as D

Rectangle {
    id: root

    // Set by lipstick.
    property bool lit
    property bool ringing
    property string callerNumber
    property string callerName

    readonly property int mostNews: 4
    readonly property int level: battery.chargePercentage < 0 ? -1 : Math.min(battery.chargePercentage, 100)       // -1: not known yet, as the phone starts
    property bool charging: false
    property bool chargerKnown: false
    readonly property bool low: level >= 0 && level <= 15 && !charging
    property date time: wallClock.time

    property var news: []
    readonly property var pages: {
        var p = news.slice(0, mostNews).map(withText)
        if (music) p.unshift({ source: "DotsMusic.qml" })
        if (wish !== "off" && (newYear || rehearsing)) p.push({ source: "DotsNewYear.qml", id: "new year", wish: wish, year: year })
        if (charging) p.push({ source: "DotsCharge.qml" })
        if (low) p.push({ source: "DotsBattery.qml" })
        p.push({ source: "Dots.qml" })
        if (nextAlarm) p.push(nextAlarm)
        if (agenda.length) p.push({ source: "DotsAgenda.qml", agenda: agenda })
        for (var i = 0; i < weather.length; i++) p.push({ source: "DotsWeather.qml", id: "weather " + weather[i].place, weather: weather[i] })
        return p
    }
    // With its text, if chosen in the app and there are letters for it. Or sealed: only who wrote, until volume up opens it
    function withText(p) {
        if (!telling || p.source !== "DotsMessage.qml" || !D.legible(p.words || "")) return p
        var o = {}
        for (var k in p) o[k] = p[k]
        if (texts.value === "key" && opened !== p.id + " " + p.when) o.sealed = true
        else o.source = "DotsText.qml"
        return o
    }
    property string opened: ""          // which one, and of when: something new in it is sealed again
    readonly property var letter: page.source === "DotsText.qml" ? D.textLines(page.title || page.who || "", page.texts || page.words, page.sms ? "" : page.app || "") : null
    // Its pages are read from the first message on. If only the last ones are new, from the first of those, and what was before comes after them
    property int part: 0                // how many of them were turned
    readonly property int starts: {
        var l = letter, w = page.whens, n = 0, m = marks
        if (!l || !l.at || !w) return 0
        var k = chat(page), a = newcomer && newcomer.chat === k ? newcomer.mark : null, b = finished[k]
        m = a && (!b || a.when > b.when) ? a : b
        if (!m) return 0
        for (var i = 0, same = 0; i < w.length; i++) if (w[i] < m.when || w[i] === m.when && ++same <= m.same) n = i + 1
        return n < w.length ? l.at[n] : 0
    }
    readonly property int shownPart: letter ? (starts + Math.min(part, letter.parts - 1)) % letter.parts : 0
    property var finished: ({})         // of a chat: up to where it was read, that is, all pages shown and a key pressed meanwhile
    property var newcomer: null         // what lit the dark cover: { chat, mark: up to where it was before }
    property int marks: 0               // one more: these two have changed
    property bool handled: false        // a key was pressed since the cover is lit
    function markOf(p) { var w = p.whens || [p.when], last = w[w.length - 1]; return { when: last, same: w.filter(function(x) { return x === last }).length } }
    function finish() { if (handled && letter && !more()) { finished[chat(page)] = markOf(page); marks++ } }
    onCurrentChanged: { part = 0; opened = "" }
    property int index: 0
    // The page seen stays when another one before it comes or goes; if it goes itself, the next takes its place
    property string current: ""
    function pageId(i) { var p = pages[Math.min(i, pages.length - 1)]; return p.id || p.source }
    onPagesChanged: {
        for (var i = 0; i < pages.length; i++) if (pageId(i) === current) { index = i; return }
        current = pageId(index)
    }
    readonly property bool busy: ringing || !!appCall
    readonly property var page: ringing ? { source: "DotsCall.qml", who: nameless ? D.tr("Incoming call") : callerName, number: nameless ? "" : callerNumber }
                                        : appCall ? { source: "DotsCall.qml", who: nameless ? D.tr("Incoming call") : appCall.who, app: appCall.app }
                                        : alarmState > 0 ? alarmPage
                                        : trying > 0 ? { source: "DotsTry.qml", seconds: trying }
                                        : pages[Math.min(index, pages.length - 1)]
    property double darkSince: 0
    property double litSince: 0
    property double since: 0
    property real t: 0

    width: 128
    height: 160
    color: "#000000"

    function begin() { since = Date.now(); t = 0 }
    onRingingChanged: { begin(); if (ringing) relight(); else if (!appCall) letTen() }       // what we asked for as the phone was opened must not outlast the call
    onIndexChanged: { current = pageId(index); begin() }
    onLitChanged: {
        season()
        if (!lit) {
            rehearsing = false
            darkSince = Date.now()
            finish()
            handled = false
            if (aimAlarm || aimWish) first = 0      // seen: the next lighting begins with the clock
            drop()
            if (appCall) { holdCall(); return }
            if (darkSince - arrived < 3000) { stay(); return }          // it went off because of the news: no
            if (!keys.exists) dark()
            return
        }
        litSince = Date.now()
        over = false
        if (litSince - arrived > 4000) { touched = litSince; handled = true; if (litSince - darkSince >= 4000) { newcomer = null; marks++ } }
        begin()
        tries = 0
        ask()
        if (calendar.item) calendar.item.ask()
        planAgenda()
        if (appCall) shimmer.call("KeepLit", [true]); else if (keys.exists && !ringing) stay()
        if (greeting || alarmState > 0) { see(); return }
        var last = Math.min(index, pages.length - 1)
        if (Date.now() - darkSince >= 4000) { part = 0; opened = "" }
        index = Date.now() - darkSince >= 4000 ? start() : keys.exists ? last : (last + 1) % pages.length
        toWeather()
        see()
    }
    // Where to begin: at the music, unless something came that was not on the cover yet
    property double seen: 0
    function start() { return music && news.length > 0 && news[0].when > seen ? 1 : 0 }
    function see() { if (lit && news.length > 0 && page.when === news[0].when) seen = news[0].when }
    onPageChanged: see()

    // ---------- as chosen in the app ----------

    ConfigurationValue { id: apps; key: "/apps/lights-cover/apps"; defaultValue: "all"; onValueChanged: refresh.restart() }       // all, or those that may show: packages, @sms, @missed
    ConfigurationValue { id: people; key: "/apps/lights-cover/names"; defaultValue: "shown"; onValueChanged: refresh.restart() }  // shown, hidden
    ConfigurationValue { id: texts; key: "/apps/lights-cover/text"; defaultValue: "" }                                           // shown: the text of messages too; key: after volume up. Not if names are hidden
    readonly property bool telling: (texts.value === "shown" || texts.value === "key") && !nameless
    ConfigurationValue { id: coming; key: "/apps/lights-cover/message"; defaultValue: "lights" }                                  // a new one lights the cover, or it stays dark
    readonly property bool all: apps.value === "all"
    readonly property bool nameless: people.value === "hidden"
    ConfigurationValue { id: quiet; key: "/apps/lights-cover/quiet"; defaultValue: "" }                                          // the app's quiet hours: 23-7, or none
    // And in the phone's settings: do not disturb, 24 or 12 hours
    ConfigurationValue { id: disturb; key: "/lipstick/do_not_disturb"; defaultValue: false }
    ConfigurationValue { id: clock; key: "/sailfish/i18n/lc_timeformat24h"; defaultValue: "24"; onValueChanged: D.setTwelve(value === "12") }

    ConfigurationValue { id: except; key: "/apps/lights-cover/except"; defaultValue: "" }                                        // apps that light up then too: packages, @sms, @missed

    // No light for a new message then. Calls and alarms are not asked
    function hush(p) { return !!disturb.value || (quietNow() && !excepted(p)) }
    function quietNow() {
        var q = quiet.value.split("-"), h = new Date().getHours(), from = Number(q[0]), to = Number(q[1])
        return q.length === 2 && (from < to ? h >= from && h < to : h >= from || h < to)
    }
    function excepted(p) { return (" " + except.value + " ").indexOf(" " + p.origin + " ") >= 0 }
    // Of all apps only what people write lights it, unless apps were chosen; in quiet hours what was excepted, whatever it is
    function lights(p) { return (p.person || !all || (quietNow() && excepted(p))) && !hush(p) }
    // Of the page's own words and the days: chosen in the app
    ConfigurationValue { id: language; key: "/apps/lights-cover/language"; defaultValue: ""; onValueChanged: root.speak() }
    function speak() { D.setLanguage(language.value || "en"); refresh.restart(); pick(); planAgenda() }
    // The helper takes this away and waits for it to come back: so it knows that the page is really there
    ConfigurationValue { id: alive; key: "/apps/lights-cover/alive"; onValueChanged: root.here() }
    function here() { if (started && alive.value !== "yes") alive.value = "yes" }

    // ---------- lights being tried out ----------

    // In the app, and they stay on for ten seconds after the phone is shut. "a" and a time: they are on now, until then
    // at most. So this is known before the phone is shut, and the counting begins with it: no clock for a moment first.
    // A time alone, from the app a little later: until when they really are on. 0: they are off.
    ConfigurationValue { id: tried; key: "/apps/lights-cover/trying"; defaultValue: ""; onValueChanged: root.heard() }
    property double armed: 0
    property double endAt: 0
    property int remains: 0
    readonly property int trying: shut ? remains : 0
    onTryingChanged: if (trying > 0 && started && !counted) { counted = true; if (!busy && alarmState === 0) stay() }
    property bool counted: false        // lit for it: once
    function heard() {
        var v = String(tried.value), n = Number(v.replace("a", "")), now = Date.now()
        armed = v.charAt(0) === "a" && n - now < 61000 ? n : 0
        if (armed) { if (!shut) endAt = 0 }
        else if (endAt < now || Math.abs(n - endAt) > 2500) { counted = false; endAt = n }      // else it is counting to that already
        countDown()
    }
    function shutNow() {
        if (armed > Date.now()) { counted = false; endAt = Date.now() + 10000 }
        armed = 0
        countDown()
    }
    function countDown() {
        var ms = endAt - Date.now()
        remains = ms > 0 && ms < 12000 ? Math.min(10, Math.ceil(ms / 1000)) : 0       // else an old one, or the clock was set
    }
    Timer { interval: 100; repeat: true; running: root.remains > 0; onTriggered: root.countDown() }

    // ---------- a new year ----------

    // Chosen in the app: which greeting, or off. Nothing yet: the first one. It is there from midnight to midnight by the
    // phone's own clock, which knows where the phone is.
    ConfigurationValue { id: greetings; key: "/apps/lights-cover/newyear"; defaultValue: "" }
    readonly property string wish: greetings.value || "fireworks"
    property bool newYear: false
    property int year: 0
    property bool rehearsing: false     // chosen in the app just now, on any day: until the cover is dark again
    function season() {
        if (Date.timeZoneUpdated) Date.timeZoneUpdated()
        var d = new Date()
        newYear = d.getMonth() === 0 && d.getDate() === 1
        year = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 40).getFullYear()       // in December the one to come
        eveOf()
    }
    onWishChanged: if (started) season()
    function toMidnight() { return new Date(new Date().getFullYear() + 1, 0, 1).getTime() - Date.now() }
    // The shut phone sleeps. So in the last days it is asked to wake up a little before midnight, and stays up until then.
    // How the phone's job works (its own source, nemo-keepalive): it takes a new time only after it was stopped, which it
    // does a moment later; once it went off it keeps the phone awake until it is stopped; and with both times the same it
    // goes off at a round number of them, not after them. In parts of ten hours, should it count no further
    function eveOf() {
        var left = toMidnight()
        eve.enabled = false
        if (left > 3 * 86400000 || wish === "off") { strike.stop(); plan.stop(); return }
        if (left <= 75000) { plan.stop(); strike.interval = Math.max(1, left); strike.restart(); return }
        strike.stop()
        plan.restart()
    }
    BackgroundJob { id: eve; frequency: BackgroundJob.Range; onTriggered: root.eveOf() }
    Timer {
        id: plan; interval: 50; repeat: true        // once to ask, once more so that it is asked before the phone may sleep
        onTriggered: {
            if (eve.enabled) { stop(); return }
            eve.minimumWait = Math.max(1, Math.min(Math.floor(root.toMidnight() / 1000) - 60, 36000))
            eve.maximumWait = eve.minimumWait + 40
            eve.enabled = true
        }
    }
    KeepAlive { enabled: strike.running || plan.running }
    Timer { id: strike; onTriggered: if (root.toMidnight() < 80000) { interval = 200; restart() } else { root.season(); if (root.newYear) root.midnight() } }      // it may come a moment early
    // Once, also in quiet hours, as it makes no sound; not if the phone is not to be disturbed
    function midnight() {
        if (!shut || busy || alarmState > 0 || wish === "off" || disturb.value) return
        drop()
        aimAlarm = false
        aimWish = true
        arrived = touched = first = Date.now()
        toWeather()
        begin()
        stay()
    }

    // ---------- into the message ----------

    // Chosen in the app: the phone is opened while a message is on the cover, and its app opens with it, as from the
    // phone's own list. At once, while the main screen is still coming on, so that the app is there as it lights.
    // With a lock code only once that is typed, a minute at most.
    ConfigurationValue { id: opens; key: "/apps/lights-cover/open"; defaultValue: "" }                                            // message, or as usual
    readonly property var home: Lipstick.compositor
    property var goal: null             // the notice to open
    property bool entered: false        // its app was asked already
    function unaim() { goal = null; entered = false; veiled = false }
    function aim() {
        unaim()
        if (opens.value !== "message" || busy || alarmState > 0 || remains > 0 || over || (!lit && Date.now() - darkSince > 1500)) return
        if (!/^Dots(Message|Text)\.qml$/.test(page.source) || !page.all) return
        var n = page.all[0].n
        if (!action(n)) return
        if (!home || home.deviceIsLocked) { goal = n; return }
        veil(n)
        enter(n)
        entered = true
    }
    function action(n) {
        var acts = n && n.remoteActions || []
        for (var i = 0; i < acts.length; i++) if (acts[i].name === "default") return acts[i]
        return null
    }
    // At a press the phone asks an Android app twice, by the call that the notice carries and by saying that it was
    // pressed, and the app builds the chat twice: half a second. So only the call is made, and the notice goes after
    // it, as with the phone.
    DBusInterface { id: android; bus: DBus.SessionBus; service: "com.jolla.apkd"; path: "/com/jolla/apkd"; iface: "com.jolla.apkd" }
    function enter(n) {
        var a = action(n)
        if (!a || !a.method || a.service !== android.service || a.path !== android.path || a.iface !== android.iface) { n.actionInvoked("default"); return }
        android.call(a.method, a.arguments || [])
        if (!n.hasProgress && !(n.hints && n.hints.resident)) n.removeRequested()
    }
    readonly property bool inside: !!home && home._displayOn !== false && !home.deviceIsLocked
    Timer {                             // a moment later: the phone may be taking its lock screen away itself
        interval: 150; running: (!!root.goal || root.entered) && root.inside
        onTriggered: {
            var n = root.goal, done = root.entered
            root.goal = null; root.entered = false
            if ((!n && !done) || root.shut || root.busy || root.alarmState > 0) return
            if (n) root.enter(n)
            if (root.home.screenIsLocked) root.home.unlock()       // only its picture: there is no code
        }
    }
    Timer { interval: 60000; running: !!root.goal || root.entered; onTriggered: root.unaim() }

    // The main screen stays black until the app is on it, a second at most: else the start screen, or the app used
    // before, is seen for a moment first. Only as that screen comes on: what is lit already never turns black. Not
    // if the app is in front anyway, and not over a lock code, a call or an alarm.
    property bool veiled: false
    property var former: null           // what was in front as the phone was opened
    function front() { return home && home.appLayer ? home.appLayer.window : null }
    function veil(n) {
        var app = String(n.hints && n.hints["x-nemo-origin-package"] || ""), w = front(), s = w && w.window ? w.window.surface : null
        if (!app || home.visible !== false || !home.peekingLayer || !home.peekingLayer.parent || (w && (!s || String(s.className).split("/")[0] === app))) return       // its windows are called app/page
        former = w
        sheet.parent = home.peekingLayer.parent
        veiled = true
    }
    readonly property bool there: {
        var w = veiled ? front() : null
        return !!w && w !== former && w.mapped !== false && home.topmostWindow === w && home.appLayer.opacity === 1
    }
    Timer { interval: 1; running: root.there; onTriggered: root.veiled = false }
    Timer { interval: 1000; running: root.veiled && root.home.visible; onTriggered: root.veiled = false }
    Timer { interval: 3000; running: root.veiled; onTriggered: root.veiled = false }
    onVeiledChanged: if (!veiled) { sheet.parent = null; former = null }
    property Item sheet: Rectangle {    // ours, so it goes with this page. Lies over the phone's own layers only for that moment
        z: 1; anchors.fill: parent; color: "#000000"
        visible: root.veiled && !root.busy && root.alarmState === 0 && !root.alarmOpen && !root.home.deviceIsLocked
    }

    // ---------- a call in an app ----------

    // The phone knows only its own calls. One in WhatsApp and the like is a notice, there while it
    // rings: the call page, lit all that time as for a real call, at most 90 s. The keys do nothing.
    property var appCall: null
    property string callDone: ""        // the notice that rang too long: a message again
    onAppCallChanged: {
        begin()
        if (appCall) { tooLong.restart(); if (shut) holdCall() }
        else { tooLong.stop(); index = music && news.length > 0 ? 1 : 0; if (!ringing) stay() }
    }
    function holdCall() { if (ringing) return; shimmer.call("KeepLit", [false]); shimmer.call("KeepLit", [true]); relight() }
    Timer { id: tooLong; interval: 90000; onTriggered: { root.callDone = root.appCall ? root.appCall.id : ""; root.collect() } }

    // ---------- the volume keys ----------

    // The phone's cover service keeps them to itself, and a press while the cover is lit turns it
    // off. Only not while KeepLit holds it, and for 10 s after: that is the light the page asks for.
    // It hears of the keys from a small helper (keys.c): one file for each key, there while
    // it is held. Without the helper a press shows only as the cover going dark.
    property bool started: false
    FileWatcher { id: keys; fileName: "/run/callback-lights-key" }
    FileWatcher { fileName: "/run/callback-lights-key-up"; onExistsChanged: if (exists) root.key(1); else root.release() }
    FileWatcher { fileName: "/run/callback-lights-key-down"; onExistsChanged: if (exists) root.key(-1); else root.release() }
    // Something new came. The cover service knows nothing of it. On a dark cover of a shut phone a
    // message or a missed call lights it, as a key does; on a lit one the news gets the whole 10 s
    // to be read. That up to a minute after the last key, so that a notice that changes all the
    // time cannot keep the cover lit. Not for the old ones found when the page is loaded.
    property double arrived: 0
    property double touched: 0
    property double born: Date.now()
    function greet() {
        var now = Date.now()
        if (busy || alarmState > 0 || now - born < 10000) return
        if (lit || now - darkSince < 1500) { if (now - touched > 60000) return }
        else if (shut && coming.value !== "dark" && lights(news[0])) touched = now
        else return
        arrived = now
        begin()
        stay()
    }
    function stay() { enough = false; if (lit) awake.restart(); shimmer.call("KeepLit", [true]); letTen() }
    function key(way) {
        if (!started || !keys.exists) return
        sound()
        if (!lit || busy || Date.now() - litSince < 100) return     // the press that lit it
        var asleep = over
        reading = wiping = ""
        stay()
        touched = Date.now()
        handled = true
        first = 0
        if (asleep) return                                          // it looked dark already: only light it
        if (alarmState === 1) snooze()
        else if (alarmState === 2) { if (Date.now() - snoozedAt > 2000) alarmState = 0 }           // not a double press
        else if (trying > 0) { tried.value = "" }                   // enough of it: what is there otherwise
        else if (asking) answer(way)
        else if (page.source === "DotsMusic.qml") { songWay = way; hold.restart() }
        else if (way > 0 && more()) { reading = page.id + " " + page.when; hold.restart() }
        else if (way < 0 && clearable()) { wiping = page.id + " " + page.when; hold.restart() }
        else turn(way)
    }
    function turn(way) { finish(); index = (Math.min(index, pages.length - 1) + way + pages.length) % pages.length }
    property int songWay: 0             // the key held on the music page, until it is known if long
    Timer { id: hold; interval: 500; onTriggered: { var w = root.reading ? 1 : root.wiping ? -1 : root.songWay; root.songWay = 0; root.reading = root.wiping = ""; if (w) root.turn(w) } }
    // Volume up on a message with more to read: pressed, the text or its next part; held, the next page
    property string reading: ""         // the one the key was pressed on, until it is known if long
    function more() { return !!page.sealed || !!letter && part + 1 < letter.parts }
    function read() {
        var it = reading
        reading = ""
        hold.stop()
        if (busy || alarmState > 0 || asking || it !== page.id + " " + page.when || !more()) return       // something else is there by now
        if (page.sealed) { opened = it; part = 0 } else part++
    }
    // Volume down on one that can be cleared: pressed, CLEAR?; held, the page before, as everywhere else
    property string wiping: ""          // the one the key was pressed on, until it is known if long
    function asks() {
        var it = wiping
        wiping = ""
        hold.stop()
        if (!asking && it === page.id + " " + page.when) offer()           // else something else is there by now
    }
    // While music plays each press goes here first: the volume stays as it is, until the press proves to be for it
    function sound() { if (plays && shut && !busy && volume.item) volume.item.press() }
    function release() {
        if (volume.item) volume.item.release()
        if (reading) { read(); return }
        if (wiping) { asks(); return }
        if (!songWay) return
        var way = songWay
        songWay = 0
        hold.stop()
        if (!music || busy || alarmState > 0) return
        if (forVolume) { if (volume.item) volume.item.step(way); return }
        if (way > 0 ? !player.canGoNext : !player.canGoPrevious) return
        if (way > 0) player.next(); else player.previous()
        skip = way
        skipped.restart()
    }
    // Without that piece of the phone the volume is left to the phone
    Loader { id: volume; source: "Volume.qml" }
    // Only while music plays on the closed phone. A call and an alarm have the keys as ever
    Loader { id: borrow; source: "Borrow.qml" }
    Binding { target: borrow.item; property: "enabled"; value: root.plays && root.shut && !root.busy && root.alarmState === 0 && !!volume.item }

    // ---------- clearing ----------

    // The page slides away and CLEAR? comes in. Volume down again takes the notice away, as a swipe
    // on the open phone does; volume up or five seconds mean no. Only what was on the page goes: if
    // something new comes meanwhile, or anything about the notice changes, nothing is taken away.
    property var clearing: null         // the news asked about, there as long as it can be seen
    property bool asking: false         // the keys answer
    property bool removing: false       // yes was said, the phone has not taken it away yet
    property bool cleared: false        // it has
    property double askedAt: 0
    property real rest: 1               // of the time to answer
    property real slide: 0              // px: 0 = the page, 128 = the question, 256 = the page after it
    readonly property bool calm: lit && shut && !busy && alarmState === 0
    onCalmChanged: if (!calm) drop()
    function clearable() {
        var p = page
        if (!calm || !p.all) return false
        for (var i = 0; i < p.all.length; i++) if (!p.all[i].n || !p.all[i].n.userRemovable) return false      // the app wants it to stay
        return true
    }
    function offer() {
        var p = page
        if (!clearable()) return
        if (slide > 128) { slider.stop(); slide = 0 }
        clearing = p
        removing = cleared = false
        asking = true
        askedAt = Date.now()
        rest = 1
        slideTo(128)
    }
    function answer(way) {
        if (cleared) { onward(); return }                           // seen: go on
        if (removing) return
        if (way > 0) { back(); return }
        if (Date.now() - askedAt < 300) return                      // nobody has read it yet
        var all = clearing.all
        for (var i = 0; i < all.length; i++) if (!all[i].n || words(all[i].n) !== all[i].words || stamp(all[i].n) !== (all[i].stamp || all[i].when)) { drop(); return }
        removing = true
        stuck.restart()
        for (i = 0; i < all.length; i++) { var k = chat(all[i]); (letters[k] || []).forEach(function(h) { pass(k, h) }); delete letters[k]; all[i].n.removeRequested() }
    }
    function words(n) { return n.body || n.previewBody || "" }
    function stamp(n) { return n.timestamp ? new Date(n.timestamp).getTime() : 0 }
    function check(at) {                // the news were read again
        if (!clearing || cleared || !asking) return
        var now = at[clearing.id], was = clearing.all
        if (removing) { if (!now) { removing = false; cleared = true; stuck.stop(); sign.restart() } return }
        var same = !!now && now.length === was.length
        for (var i = 0; same && i < now.length; i++) same = now[i].when === was[i].when && now[i].words === was[i].words
        if (!same) drop()
    }
    function back() { asking = removing = false; slideTo(0) }       // no
    function onward() { asking = false; sign.stop(); slideTo(256) }
    function drop() {                   // at once
        slider.stop(); sign.stop(); stuck.stop()
        slide = 0
        asking = removing = cleared = false
        clearing = null
    }
    function slideTo(x) { slider.stop(); slider.to = x; slider.start() }
    NumberAnimation {
        id: slider
        target: root; property: "slide"
        duration: 240; easing.type: Easing.InOutQuad
        onStopped: if (!root.asking && (root.slide === 0 || root.slide === 256)) root.drop()
    }
    Timer {
        interval: 167; repeat: true
        running: root.asking && !root.removing && !root.cleared
        onTriggered: { root.rest = Math.max(0, 1 - (Date.now() - root.askedAt) / 5000); if (!root.rest) root.back() }
    }
    Timer { id: sign; interval: 1000; onTriggered: root.onward() }
    Timer { id: stuck; interval: 1500; onTriggered: root.back() }   // it stays: show it again

    // ---------- music ----------

    // The phone's own player and Android's come the same way. The page stays 3 s after the music
    // stops: between two songs some players report a stop.
    property bool plays: false
    ConfigurationValue { id: musicKeys; key: "/apps/lights-cover/music"; defaultValue: "" }       // volume, hidden; anything else: the keys change the song
    readonly property bool forVolume: musicKeys.value === "volume"
    readonly property bool music: plays && musicKeys.value !== "hidden"
    property int skip: 0
    readonly property bool playing: player.playbackStatus === Mpris.Playing
    onPlayingChanged: if (playing) { silence.stop(); if (!plays) { var first = index === 0; plays = true; if (first) index = 0 } } else silence.restart()
    Timer { id: silence; interval: 3000; onTriggered: root.plays = false }
    Timer { id: skipped; interval: 900; onTriggered: root.skip = 0 }
    MprisController { id: player }
    function text(v) { return v === undefined || v === null ? "" : typeof v === "object" && v.length !== undefined ? Array.prototype.join.call(v, ", ") : String(v) }
    readonly property string song: text(player.metaData ? player.metaData.title : "") || player.identity || D.tr("MUSIC")
    readonly property string artist: text(player.metaData ? player.metaData.contributingArtist : "") || text(player.metaData ? player.metaData.albumArtist : "")
    onSongChanged: if (page.source === "DotsMusic.qml") begin()

    // The cable is known at once (cable.sh), "charging" about 1.5 s later (mce). The cable alone
    // counts for 4 s: if no charging follows, it was not a working charger.
    property bool mceOn: false
    property bool cableOnly: false
    FileWatcher {
        id: cable
        fileName: "/run/callback-lights-cable"
        onExistsChanged: {
            root.cableOnly = exists
            if (exists) trust.restart()
            else { trust.stop(); root.mceOn = false; askAgain.restart() }
            root.charger()
        }
    }
    Timer { id: trust; interval: 4000; onTriggered: { root.cableOnly = false; root.charger() } }
    Timer { id: askAgain; interval: 1000; onTriggered: mce.ask() }
    function charger() {
        var on = mceOn || cableOnly, plugged = chargerKnown && on && !charging && !busy
        if (plugged) {          // light first: the panel needs half a second
            greeting = true
            shimmer.call("KeepLit", [true])
            relight()
            letGo.restart()
        }
        charging = on
        if (plugged)
            for (var i = 0; i < pages.length; i++) if (pages[i].source === "DotsCharge.qml") index = i
    }

    // ---------- alarm ----------

    // The next clock alarm that is on, snoozed ones too. The phone sends the list of what waits
    // ({ cookie: seconds }) at every change; timers and calendar are left out by their type.
    property var nextAlarm: null
    property var waiting: ({})
    property var types: ({})
    function wait(map) {
        waiting = map
        for (var c in map) if (types[c] === undefined) askType(c)
        pick()
    }
    // One that was not there before: put on just now. Closing the phone within a minute shows the
    // alarm first; from the next lighting on it is after the clock as always.
    property var fresh: ({})
    property double alarmSet: 0
    function changed(map) {
        if (alarmState === 0) for (var c in map) if (waiting[c] === undefined) fresh[c] = true
        wait(map)
    }
    function askType(c) {
        time_.typedCall("get_attributes_by_cookie", [{ "type": "u", "value": Number(c) }],
                        function(a) { types[c] = a.type || ""; root.pick() })
    }
    function pick() {
        var best = 0
        for (var c in waiting) if (types[c] === "clock" && (!best || waiting[c] < best)) best = waiting[c]
        var d = new Date(best * 1000)
        nextAlarm = best ? alarmAt(d, D.day(d), false) : null
        var put = false
        for (c in fresh) if (types[c] !== undefined) { if (types[c] === "clock" && waiting[c] !== undefined) put = true; delete fresh[c] }
        if (!put) return
        alarmSet = Date.now()
        if (shut && Date.now() - shutAt < 4000) closed()        // the phone's answer came after the lid
    }

    // One that rings: 1 = ringing, 2 = snoozed. A volume key snoozes it (a kitchen timer: stops):
    // the alarm's window is closed as by the phone's own gesture, its program does the rest. The
    // phone's power key request is no good, it is ignored while the phone is shut.
    property int alarmState: 0
    property int snoozeTime: 300
    property string rang: ""            // the one that went off last, and its kind
    property string rangKind: ""
    property bool asked: false          // the volume key was pressed for this one
    property var alarmPage: null
    property Item alarmWindow: null     // the one to close, never another that came over it
    property double fired: 0            // when the phone last changed its list of waiting alarms
    // The phone says open, closed, or undef: that one when its main screen came on inside the closed
    // phone (the home screen started anew, say), and it stays so until the lid moves. Still closed.
    property bool shut: false
    readonly property var alarmLayer: Lipstick.compositor ? Lipstick.compositor.alarmLayer : null
    readonly property bool alarmOpen: !!alarmLayer && !!alarmLayer.window && !alarmLayer.callWindow
    onAlarmOpenChanged: {
        if (alarmOpen && Date.now() - fired < 10000) ring()     // not for other windows, such as SOS
        else if (!alarmOpen && alarmState === 1) { if (asked) gone.restart(); else alarmState = 0 }
    }
    function alarmAt(d, below, rings) { return { source: "DotsAlarm.qml", hour: d.getHours(), minute: d.getMinutes(), below: below, rings: rings } }
    function ring() {
        var now = Date.now()
        asked = false
        alarmWindow = alarmLayer.window
        time_.call("get_app_snooze", ["nemoalarms"], function(s) { if (s > 0) root.snoozeTime = s })
        alarmPage = alarmAt(new Date(now), "ALARM", true)
        alarmState = 1
        light()
    }
    function light() {
        if (ringing) return                 // a call: the phone keeps the light then
        litAt = Date.now()
        if (stays.running) stays.restart()
        if (keys.exists) stay()
        else { shimmer.call("Freeze", [true]); shimmer.call("Freeze", [false]); relight() }     // the 10 s a key gives, and it turns that off
    }
    property double litAt: 0
    Timer { id: stays; interval: 7000; repeat: true; running: root.alarmState === 1 && !root.ringing; onTriggered: root.light() }
    function snooze() {
        if (alarmState !== 1 || ringing || asked || !alarmOpen || alarmLayer.window !== alarmWindow) return
        var w = alarmWindow.window
        if (!w || !w.surface) return
        asked = true
        // The sign at once; the phone's answer takes about 0.7 s, and it counts from then
        alarmPage = rangKind === "countdown" ? alarmAt(new Date(), "OK", false)
                                             : alarmAt(new Date(Date.now() + 700 + snoozeTime * 1000), "SNOOZE", false)
        w.surface.destroySurface()
        refused.restart()
    }
    Timer {                             // still ringing: say so, and take the next press
        id: refused; interval: 2500
        onTriggered: if (root.alarmState === 1 && root.alarmOpen) { root.asked = false; root.alarmPage = root.alarmAt(new Date(), "ALARM", true) }
    }
    Timer { id: gone; interval: 1500; onTriggered: if (root.alarmState === 1) root.alarmState = 0 }
    function snoozed(at) {              // the phone's new time for the one that rang
        if (alarmState !== 1 || !asked || !(at * 1000 > Date.now() + 20000)) return
        alarmPage = alarmAt(new Date(at * 1000), "SNOOZE", false)
        alarmState = 2
        snoozedAt = Date.now()
        if (!lit) light()
        done.restart()
    }
    // Without the helper: the cover went dark by a press, or by a gap in our own light
    function dark() {
        if (alarmState === 2 && shut && Date.now() - snoozedAt < 2000) light()
        if (alarmState !== 1 || !shut) return
        var gap = Date.now() - litAt < 120
        light()
        if (!gap) pressed.restart()
    }
    Timer { id: pressed; interval: 120; onTriggered: if (root.shut) root.snooze() }                // not the lid
    property double snoozedAt: 0
    Timer { id: done; interval: 6000; onTriggered: if (root.alarmState === 2) root.alarmState = 0 }
    DBusInterface {
        id: time_
        bus: DBus.SystemBus
        service: "com.nokia.time"
        path: "/com/nokia/time"
        iface: "com.nokia.time"
        signalsEnabled: true
        function alarm_triggers_changed(map) {
            root.fired = Date.now()
            for (var c in root.waiting) if (map[c] === undefined) { root.rang = c; root.rangKind = root.types[c] || "" }
            root.snoozed(map[root.rang])
            root.changed(map)
        }
        Component.onCompleted: call("get_alarm_triggers", [], function(map) { root.wait(map) })
    }

    property bool greeting: false       // lit by the charger, not by a key: stay on the bolt
    Timer { id: letGo; interval: 1000; onTriggered: { root.greeting = false; if (!root.busy) root.letTen() } }
    DBusInterface {
        id: shimmer
        bus: DBus.SystemBus
        service: "org.sailfishos.shimmer"
        path: "/org/sailfishos/shimmer"
        iface: "org.sailfishos.shimmer"
    }
    DBusInterface {
        bus: DBus.SystemBus
        service: "com.nokia.mce"
        path: "/com/nokia/mce/signal"
        iface: "com.nokia.mce.signal"
        signalsEnabled: true
        function lid_sensor_filtered_state_ind(state) { root.shut = state !== "open" }
        function charger_state_ind(state) { root.mceOn = state === "on"; root.charger() }
    }
    DBusInterface {
        id: mce
        bus: DBus.SystemBus
        service: "com.nokia.mce"
        path: "/com/nokia/mce/request"
        iface: "com.nokia.mce.request"
        function ask() { call("get_charger_state", [], function(state) { root.mceOn = state === "on"; root.charger(); root.chargerKnown = true }) }
        Component.onCompleted: { ask(); call("get_lid_sensor_filtered_state", [], function(state) { root.shut = state !== "open" }) }
    }

    WallClock { id: wallClock; enabled: root.lit; updateFrequency: WallClock.Minute }
    BatteryStatus { id: battery }

    // ---------- what waits, newest first, one entry per app and person ----------

    JollaNotificationListModel {
        id: notificationModel
        filters: [ { "property": "category", "comparator": "!match", "value": "^x-nemo.system-update" } ]
    }
    Instantiator {
        id: notes
        model: notificationModel
        delegate: QtObject {
            readonly property QtObject n: modelData
            readonly property string app: n ? (n.appName || "") : ""
            readonly property string kind: n ? (n.category || "") : ""
            readonly property bool alarm: !!n && n.owner === "jolla-alarm-ui"       // "snoozed", "missed": the alarm has its own page
            readonly property string who: n ? (n.summary || n.previewSummary || "") : ""
            readonly property string body: n ? (n.body || n.previewBody || "") : ""
            readonly property var stamp: n ? n.timestamp : undefined
            readonly property var hints: n && n.hints ? n.hints : ({})
            readonly property string origin: String(hints["x-nemo-origin-package"] || "")       // the Android app
            readonly property string feel: String(hints["x-nemo-feedback"] || "")               // how the phone marks its own SMS and missed calls
            readonly property int rank: n ? n.priority : 100                                   // Android: 25 times the importance
            readonly property bool fixed: !!n && n.userRemovable === false
            readonly property int items: n && n.itemCount ? n.itemCount : 0
            readonly property var acts: n ? n.remoteActions : undefined
            onItemsChanged: refresh.restart()
            onBodyChanged: refresh.restart()
            onActsChanged: refresh.restart()
            onAppChanged: refresh.restart()
            onKindChanged: refresh.restart()
            onWhoChanged: refresh.restart()
            onStampChanged: refresh.restart()
            onRankChanged: refresh.restart()
            onFixedChanged: refresh.restart()
        }
        onObjectAdded: refresh.restart()
        onObjectRemoved: refresh.restart()
    }
    Timer { id: refresh; interval: 50; onTriggered: root.collect() }
    // What was kept from before the phone was started is not announced as a change
    Component.onCompleted: { D.setTwelve(clock.value === "12"); D.setLanguage(language.value || "en"); shownFor = show.value; started = true; here(); season(); refresh.restart() }

    // An app that calls, by the form of its notice: 1 = it rings, 2 = being talked, 3 = missed (the phone's own too)
    function calling(o) {
        if (o.kind.indexOf("x-nemo.call.missed") === 0 || o.kind === "missed_call" || (o.origin === "" && /^call/.test(o.feel))) return 3
        if (sms(o)) return 0
        var b = o.body, is = /call/i.test(o.kind)
        if (!is && !known(o)) return 0
        if (!is && wrote(o)) return /^(\d+ )?(missed( [a-z]+)? calls?|propu[s\u0161]ten[^ ]*( [a-z]+)? poziv[a-z]*)$/i.test(b) ? 3 : 0     // what somebody wrote is no call
        if (b.length < 60 && /^(\d+ )?(missed|propu[s\u0161]ten)[^ ]* .*(call|poziv)/i.test(b)) return 3
        if (b.length < 60 && /^(ongoing|connecting|calling|ringing\u2026|poziv u t|poziva|povez)/i.test(b)) return 2
        if ((b.length < 60 && /^(incoming|dolazn|dolaze)[^ ]* .*(call|poziv)$/i.test(b)) || /\b(answer|decline|prihvati|odbij)\b/i.test(buttons(o).join("/"))) return 1
        return !is ? 0 : buttons(o).length === 1 ? 2 : 1            // in any language: only one that is being talked has a single button
    }
    function buttons(o) {
        var a = []
        for (var i = 0; o.acts && i < o.acts.length; i++)
            if (!/^(default|app|dismiss)$/.test(o.acts[i].name || "")) a.push(o.acts[i].displayName || o.acts[i].name || "?")
        return a
    }
    // From a person, not news: by the app's name or by what the app says itself
    function known(o) { return tint(o) !== "#a8a8a8" && !/mail/i.test(o.app) }
    function wrote(o) { return /^(chat|im\.|x-nemo\.messaging)/.test(o.kind) || sms(o) }
    function person(o) { return known(o) || wrote(o) }
    function sms(o) { return o.origin === "" && (/^sms/.test(o.feel) || /^x-nemo\.messaging(?!\.error)/.test(o.kind)) }
    // No news, as for the lights: what Android keeps silent (a muted chat, "Checking for new
    // messages") or shows for as long as an app does something (a VPN, a download)
    function aside(o) { return o.origin !== "" && (o.fixed || o.rank < 75 || /^(service|progress)$/.test(o.kind)) }
    function wanted(o, missed) {
        if (all) return true
        return (" " + apps.value + " ").indexOf(" " + from(o, missed) + " ") >= 0
    }
    function from(o, missed) { return o.origin || (missed ? "@missed" : sms(o) ? "@sms" : "-") }        // as the app names them
    // What one person, or one group, wrote since its notice came: the notice itself has only the last message in it.
    // In memory only, for as long as the notice is there. { n: the notice, list: [{ by, words, when }], when, said, gone }
    property var letters: ({})
    property int wroteNo: 0
    function parted(who) { return who.match(/^(.+?)\s*:\s+(.+)$/) || [who, who, ""] }            // "Group: person"
    function chat(p) { return [p.app, parted(p.who)[1]].join("\u0001") }
    function hear(chats) {
        var now = Date.now(), k, i, j
        for (k in letters) for (i = letters[k].length - 1; i >= 0; i--) {
            var h = letters[k][i], here = (chats[k] || []).some(function(p) { return p.n === h.n })
            if (here) h.gone = 0
            else if (!h.gone) h.gone = now
            else if (now - h.gone > 3000) { pass(k, h); letters[k].splice(i, 1) }
        }
        for (k in letters) if (!letters[k].length) { delete letters[k]; delete finished[k] }
        for (k in chats) for (i = 0; i < chats[k].length; i++) {
            var p = chats[k][i], all = letters[k] || (letters[k] = []), mine = null
            for (j = 0; j < all.length; j++) if (all[j].n === p.n) mine = all[j]
            for (j = 0; j < all.length && !mine; j++) if (all[j].gone && now - all[j].gone <= 3000) { mine = all[j]; mine.n = p.n; mine.gone = 0 }       // some apps take the notice away and bring it back
            if (!mine) all.push(mine = { n: p.n, list: [], when: 0, said: 0, gone: 0, fresh: 0, sent: 0, heard: 0 })
            var last = mine.list[mine.list.length - 1], one = { by: parted(p.who)[2], words: p.words, when: p.when, no: ++wroteNo }, same = !!last && last.words === one.words && last.by === one.by
            if (last && p.said > 0 && p.said < mine.said) {                                        // some were read, or taken back
                if (!same) mine.list.push(one)
                mine.list = mine.list.slice(-p.said)
            } else if (last && p.said > 1 && p.said === mine.said && !same) mine.list[mine.list.length - 1] = one         // the last one was changed
            else if (!same || p.said > mine.said) mine.list.push(one)
            mine.list = mine.list.slice(-12)
            p.heard = mine.list[mine.list.length - 1].no
            mine.said = p.said
            mine.when = p.when
        }
    }
    // Several that come at once the phone hands on as one, with the last text. The app sees them all in Android's notice and
    // passes them on through the helper, in memory only (Letters.java, keys.c). Without them: what was heard here.
    property var posted: []             // [{ app, name, list: [[when, who, text]] }]
    property string postedAs: ""
    property var passed: ({})           // of a chat: when the newest was sent as its notice went. The app goes on counting those, here they are done with
    function pass(k, h) { if (h.newest) passed[k] = Math.max(passed[k] || 0, h.newest) }
    Timer { id: recheck; interval: 400; onTriggered: root.fetch() }      // they may come a moment after the notice
    function fetch() {
        var x = new XMLHttpRequest()
        x.onreadystatechange = function() {
            if (x.readyState !== XMLHttpRequest.DONE) return
            var s = x.responseText || ""
            if (s === root.postedAs) return
            root.postedAs = s
            try { root.posted = s ? JSON.parse(s) : [] } catch (e) { root.posted = [] }
            refresh.restart()
        }
        x.open("GET", "file:///run/callback-lights-tile/letters")
        x.send()
    }
    function fromApp(p) {
        var k = chat(p), name = parted(p.who)[1], list = [], since = passed[k] || 0
        for (var i = 0; i < posted.length; i++) {
            var c = posted[i]
            if (c.app === p.origin && parted(c.name)[1] === name) for (var j = 0; j < c.list.length; j++) if (c.list[j][0] > since) list.push({ when: c.list[j][0], by: c.list[j][1], words: c.list[j][2], no: list.length })
        }
        list.sort(function(a, b) { return a.when - b.when || a.no - b.no })
        // the one on the notice must be the last of them: else they are from before it
        var last = list.length ? list[list.length - 1].words.replace(/\s+/g, " ").trim() : "", here = p.words.replace(/\s+/g, " ").trim()
        return last && (here === last || last.length > 600 && here.indexOf(last) === 0 || here.length > 600 && last.indexOf(here) === 0 || here.slice(-last.length - 2) === ": " + last) ? list : null
    }
    // An app may post its notice once more with nothing new in it: WhatsApp does as soon as it has the picture of a GIF. That is
    // no news: it keeps the time of the message, so that what was opened stays open
    function keepTime(p) {
        var h = (letters[chat(p)] || []).filter(function(x) { return x.n === p.n })[0]
        if (!h || !p.heard) return
        p.stamp = p.when
        if (h.fresh && h.heard === p.heard && (p.sent ? p.sent <= h.sent || !h.sent : p.said > 1)) p.when = h.fresh; else h.fresh = p.when
        h.heard = p.heard
        h.sent = Math.max(h.sent, p.sent || 0)
    }
    // Into its page: the texts, the oldest first. In a group with who wrote each, if there are several of them
    function tell(p) {
        var all = p.person && p.source === "DotsMessage.qml" ? letters[chat(p)] : null, list = [], many = false
        if (!all) return
        var whole = telling ? fromApp(p) : null
        if (whole) { p.sent = whole[whole.length - 1].when; list = whole; all.forEach(function(h) { h.newest = whole[whole.length - 1].when }) }
        else for (var i = 0; i < all.length; i++) if (!all[i].gone) list = list.concat(all[i].list)
        list.sort(function(a, b) { return a.when - b.when || a.no - b.no })
        if (list.length) p.whens = list.map(function(m) { return m.when })
        if (list.length < 2) return
        for (i = 1; i < list.length; i++) if (list[i].by !== list[0].by) many = true
        if (many) p.title = D.crowd(D.latin(parted(p.who)[1]).trim())
        p.texts = list.map(function(m) { return many && m.by ? m.by.split(/\s+/)[0] + ": " + m.words : m.words })
    }
    // How many came from one person: the apps keep one notice for a chat and only change it, so each
    // change of its words counts as one more, until the notice goes away (read).
    // WhatsApp says a number itself, but of all it has unread: a notice wiped away is not read there,
    // so it would go on from 3 to 4. Counted from the last number said before the notice went; a
    // lower one means that they were read. Kept by a fingerprint of the name, over restarts too.
    // The phone itself starts anew with each notice (missed calls): its number is right as it is.
    ConfigurationValue { id: wiped; key: "/apps/lights-cover/counted"; defaultValue: "" }
    property var last: null
    function sinceWiped(id, said, t) {
        if (!last) { try { last = JSON.parse(wiped.value) } catch (e) { last = {} } for (var i in last) if (!last[i].length) last[i] = [last[i], 0] }
        var k = Qt.md5(id), was = last[k], before = was ? was[0] : 0        // [number said, counted from]
        if (t.base === undefined) t.base = !was || said < before ? 0 : said > before ? before : was[1]
        if (said <= t.base) t.base = 0
        if (!was || before !== said || was[1] !== t.base) {
            delete last[k]
            last[k] = [said, t.base]
            var all = Object.keys(last)
            if (all.length > 60) delete last[all[0]]
            wiped.value = JSON.stringify(last)
        }
        return said - t.base
    }
    property var tally: ({})
    function count(list) {                  // the notices of one person in one app
        var id = list[0].id, t = tally[id], fresh = 0, said = 0, last = 0, words = "\u0001"
        for (var i = 0; i < list.length; i++) {
            said = Math.max(said, list[i].said)
            if (t && list[i].when >= t.when && t.words.indexOf("\u0001" + list[i].words + "\u0001") < 0) fresh++
            last = Math.max(last, list[i].when)
            words += list[i].words + "\u0001"
        }
        if (!t) t = tally[id] = { count: list.length }
        else t.count = Math.max(1, t.count + fresh - Math.max(0, t.notices + (list.length > t.notices ? fresh : 0) - list.length))
        t.count = said > 0 && list.length === 1 ? (list[0].own ? said : sinceWiped(id, said, t)) : Math.max(t.count, said, list.length)
        t.when = last; t.words = words; t.notices = list.length; t.gone = 0
        return t.count
    }
    function forget(here) {
        var now = Date.now(), more = false
        for (var k in tally) {
            if (here[k]) continue
            if (!tally[k].gone) tally[k].gone = now
            if (tally[k].base !== undefined || now - tally[k].gone > 3000) delete tally[k]; else more = true       // some apps take the notice away and bring it back
        }
        if (more) sweep.restart()
    }
    Timer { id: sweep; interval: 3500; onTriggered: root.collect() }

    function collect() {
        var groups = [], at = {}, rings = null, chats = {}
        for (var i = 0; i < notes.count; i++) {
            var o = notes.objectAt(i)
            if (!o || o.alarm || o.kind === "x-jolla.voicecall.callrecordings" || (o.who === "" && o.body === "")) continue     // not "Call recorded": that is no news
            var call = calling(o), missed = call === 3
            var many = missed ? null : o.who.match(/\s*\((\d+) [^)]*\)/)      // "Group (3 messages): person"
            var who = (many ? o.who.replace(many[0], "") : o.who) || o.app
            var id = [missed ? "missed" : call ? "call" : "", o.app, who].join("\u0001")
            if (call === 1 && callDone !== id) rings = { who: who, app: o.app, id: id }
            if (call === 1 || call === 2 || (!missed && aside(o)) || !wanted(o, missed)) continue       // no news, or from an app that is not to show
            var one = { id: id, source: missed ? "DotsMissed.qml" : "DotsMessage.qml", who: who, app: o.app, sms: sms(o), origin: from(o, missed),
                        person: missed || person(o), tint: tint(o), own: o.origin === "",
                        when: o.stamp ? new Date(o.stamp).getTime() : 0, words: o.body, said: many ? Number(many[1]) : o.items, n: o.n }
            if (at[id]) at[id].push(one); else at[id] = [one]
            if (one.person && !missed) { var c = chat(one); if (chats[c]) chats[c].push(one); else chats[c] = [one] }
        }
        hear(chats)
        if (telling && Object.keys(chats).length) { fetch(); recheck.restart() } else if (posted.length) { posted = []; postedAs = "" }
        for (var g in at) {
            at[g].sort(function(a, b) { return b.when - a.when })
            at[g][0].count = count(at[g])
            at[g][0].all = at[g]
            tell(at[g][0])
            if (telling && at[g].length === 1) keepTime(at[g][0])
            groups.push(at[g][0])
        }
        if (nameless) { groups = byApp(groups); for (g = 0; g < groups.length; g++) at[groups[g].id] = groups[g].all }
        groups.sort(function(a, b) { return b.when - a.when })
        var newer = groups.length > 0 && (news.length === 0 || groups[0].when > news[0].when)
        var on = lit && !over, stays = 0
        if (newer) {
            var c = groups[0].person ? chat(groups[0]) : "", old = c ? news.filter(function(p) { return p.person && chat(p) === c })[0] : null
            if (on && c && letter && chat(page) === c) stays = part                     // more of what is being read: the page stays
            if (!on) { newcomer = old && texts.value !== "key" ? { chat: c, mark: markOf(old) } : null; marks++ }
        }
        news = groups
        forget(at)
        if (newer) drop(); else check(at)
        if (!rings) callDone = ""
        if (JSON.stringify(rings) !== JSON.stringify(appCall)) appCall = rings
        if (newer) { first = 0; index = music ? 1 : 0; part = stays; greet() }       // something new came: show it first
    }
    // Without names: one entry for all that came in an app, and how many
    function byApp(list) {
        var by = {}, out = []
        for (var i = 0; i < list.length; i++) {
            var p = list[i], k = ["app", p.source, p.app].join("\u0001"), a = by[k]
            if (!a) {
                a = by[k] = { id: k, source: p.source, app: p.app, sms: p.sms, origin: p.origin, person: p.person, tint: p.tint, when: 0, count: 0, all: [] }
                out.push(a)
            }
            a.when = Math.max(a.when, p.when)
            a.count += p.count
            a.all = a.all.concat(p.all)
        }
        for (i = 0; i < out.length; i++) {
            a = out[i]
            a.all.sort(function(x, y) { return y.when - x.when })
            a.who = a.source === "DotsMissed.qml" ? "Missed call" : D.sign(a.app) || a.sms ? "New message" : ""
            a.who = a.who ? D.tr(a.who + (a.count > 1 ? "s" : "")) : a.app          // no sign for the app: its name
        }
        return out
    }
    function tint(o) {
        var a = o.app.toLowerCase()
        if (sms(o)) return "#3b82f6"
        if (a.indexOf("whatsapp") >= 0) return "#22c55e"
        if (a.indexOf("signal") >= 0) return "#3a76f0"
        if (a.indexOf("viber") >= 0) return "#7c3aed"
        if (a.indexOf("telegram") >= 0) return "#0ea5e9"
        if (a.indexOf("message") >= 0 || a.indexOf("sms") >= 0 || a.indexOf("poruk") >= 0) return "#3b82f6"
        if (a.indexOf("mail") >= 0) return "#eab308"
        return "#a8a8a8"
    }

    // ---------- signal ----------

    // Without a piece of the phone that it needs there are no signs, and the clock stands alone.
    Loader { id: network; active: signs.value !== "hidden"; source: "Network.qml" }
    ConfigurationValue { id: signs; key: "/apps/lights-cover/signal"; defaultValue: "" }        // shown, unless hidden in the app
    Binding { target: network.item; property: "lit"; value: root.lit && root.page.source === "Dots.qml" }

    // ---------- calendar ----------

    // What comes next in the phone's own calendar, only if that was turned on in the app: anyone can read the closed phone.
    // Without that piece of the phone there is no such page.
    ConfigurationValue { id: dates; key: "/apps/lights-cover/calendar"; defaultValue: "" }       // shown, else not
    Loader { id: calendar; active: dates.value === "shown"; source: "Agenda.qml"; onItemChanged: root.planAgenda() }
    Connections { target: calendar.item; onEventsChanged: root.planAgenda() }
    property var agenda: []
    function planAgenda() {
        var l = calendar.item ? D.agenda(calendar.item.events, Date.now()) : []
        if (JSON.stringify(l) !== JSON.stringify(agenda)) agenda = l
    }

    // ---------- weather ----------

    // From open-meteo.com, free and without an account; it is told the places below and nothing else.
    // Without a place nothing is asked.
    // Asked only when the cover is lit and the last answer is an hour old, so it never wakes the phone,
    // and as the cities are chosen in the app, so that it is there when the phone is closed.
    // One question for all of them. An answer covers three days: without a network the page still shows the right hour.
    ConfigurationValue { id: place; key: "/apps/lights-cover/place"; defaultValue: "" }  // Name|latitude|longitude: the first one, or empty: no weather
    ConfigurationValue { id: others; key: "/apps/lights-cover/places"; defaultValue: "" }  // all of them, with ; between
    ConfigurationValue { id: forecast; key: "/apps/lights-cover/forecast"; defaultValue: ""; onValueChanged: root.look() }
    readonly property var places: {
        var l = [], had = [], all = place.value ? [place.value].concat(String(others.value || "").split(";")) : []
        for (var i = 0; i < all.length; i++) {
            var p = isHere(all[i]) ? town : all[i], same = p.split("|").slice(0, 3).join("|")
            if (p !== "" && had.indexOf(same) < 0) { l.push(p); had.push(same) }      // the city the phone is in may be there already
        }
        return l
    }
    // Which of them has the sign of the location. None when that town was also chosen by its name, and comes first so.
    readonly property int spot: {
        var all = place.value ? [place.value].concat(String(others.value || "").split(";")) : [], n = 0
        for (var i = 0; town !== "" && i < all.length; i++) {
            if (isHere(all[i])) { for (n = 0; n < places.length; n++) if (places[n] === town) return n; return -1 }
            if (all[i].split("|").slice(0, 3).join("|") === town) return -1
        }
        return -1
    }
    onSpotChanged: look()
    function isHere(p) { return /^HERE\|/.test(p) }

    // Where the phone is, only if "HERE" was chosen instead of a city. Looked up when the forecast would be, once an hour
    // at most. It becomes the nearest town of a list on the phone (helper/towns.txt), and only the town is kept and asked for:
    // no one gets to know more. Far from any town it is a tenth of a degree, some 10 km, and called HERE.
    ConfigurationValue { id: where; key: "/apps/lights-cover/where"; defaultValue: "" }     // Name|latitude|longitude
    readonly property string town: String(where.value).split("|").length === 3 ? where.value : ""     // until it is known it is left out
    property string towns: "file:///usr/share/callback-lights/towns/"        // a file for each degree of latitude
    function nearest(latitude, longitude, done) {
        var south = Math.floor(latitude), files = [south, latitude - south < 0.5 ? south - 1 : south + 1], left = 2, all = ""
        files.forEach(function(n) {
            var x = new XMLHttpRequest()
            x.onreadystatechange = function() {
                if (x.readyState !== XMLHttpRequest.DONE) return
                all += (x.responseText || "") + "\n"
                if (--left === 0) done(nearestOf(all.split("\n"), latitude, longitude))
            }
            x.open("GET", towns + n)
            x.send()
        })
    }
    // Counted from the edge of a town, not from its middle: a big one reaches further
    function nearestOf(list, latitude, longitude) {
        var best = "", least = 1e9, now = 1e9, wide = Math.cos(latitude * Math.PI / 180)
        for (var i = 0; i < list.length; i++) {
            var t = list[i].split("|")
            if (t.length < 4) continue
            var y = (t[1] - latitude) * 111.2, x = (t[2] - longitude) * 111.2 * wide, d = Math.sqrt(x * x + y * y)
            if (d > 40) continue
            d -= Math.sqrt(t[3] / 9.4)
            var name = t.slice(0, 3).join("|")
            if (name === town) now = d
            if (d < least) { least = d; best = name }
        }
        if (best && now - least < 2) return town        // not back and forth between two for someone who lives between them
        return best || D.tr("HERE") + "|" + latitude.toFixed(1) + "|" + longitude.toFixed(1)
    }
    readonly property bool usesHere: isHere(place.value) || !!place.value && String(others.value || "").split(";").some(isHere)
    onUsesHereChanged: { if (!usesHere) finder.active = false; look() }
    property double foundAt: 0
    property double soughtAt: 0
    function locate() {
        var t = Date.now()
        if (!usesHere || finder.active || Math.abs(t - foundAt) < 3600000 || Math.abs(t - soughtAt) < (shut ? 600000 : 30000)) return
        soughtAt = t
        finder.active = true
    }
    Loader { id: finder; active: false; source: "Here.qml" }
    // Location was just turned on in the phone's settings, the helper says: what was asked before that gets no answer
    ConfigurationValue {
        id: located; key: "/apps/lights-cover/location"; defaultValue: ""
        onValueChanged: { if (value === "on" && root.usesHere) { finder.active = false; root.soughtAt = 0; root.chosen() } root.look() }
    }
    Connections {
        target: finder.item
        onFound: {
            root.foundAt = Date.now()
            root.nearest(latitude, longitude, function(name) { if (root.usesHere) where.value = name })
            stopLooking.restart()
        }
    }
    Timer { id: stopLooking; interval: 1; onTriggered: finder.active = false }              // not from within its own signal
    Timer { interval: 30000; running: finder.active; onTriggered: finder.active = false }   // Location is off, or no network
    KeepAlive { enabled: finder.active && root.shut }       // it may take longer than the cover is lit
    onPlacesChanged: chosen()
    // Degrees as set for the phone's own weather, else as usual in the country of the city added first (the app adds |F there)
    ConfigurationValue { id: degrees; key: "/sailfish/weather/temperature_unit"; defaultValue: "" }
    readonly property string unit: degrees.value === "fahrenheit" || (degrees.value !== "celsius" && /\|F$/.test(String(others.value || "").split(";")[0] || place.value)) ? "fahrenheit" : "celsius"
    onUnitChanged: chosen()
    property var weather: []
    property var request: null
    property int tries: 0
    onTimeChanged: { look(); planAgenda() }
    function told() { try { var f = JSON.parse(forecast.value); if (f.at && f.unit === unit) return f } catch (e) { } return null }   // null: nothing asked yet
    function look() {
        var f = told(), l = []
        for (var i = 0; f && i < places.length; i++) {
            var c = f.at[places[i]]
            if (!c) continue
            var now = Date.now() / 1000, h = Math.floor((now - c.start) / 3600), d = 0
            while (d + 1 < c.days.length && c.days[d + 1] <= now) d++
            if (h >= 0 && h < c.temp.length)
                l.push({ place: places[i], city: places[i].split("|")[0], here: i === spot && located.value !== "off", now: Math.round(c.temp[h]), code: c.code[h], day: c.light[h] === 1,
                         high: Math.round(c.high[d]), low: Math.round(c.low[d]) })
        }
        if (JSON.stringify(l) !== JSON.stringify(weather)) weather = l
        toWeather()
    }
    function chosen() { look(); if (started && (lit || !shut)) { tries = 0; asking_.restart() } }
    Timer { id: asking_; interval: 50; onTriggered: root.ask() }        // both values have come by then
    function ask() {
        locate()
        if (!places.length || request || tries > 2) return
        var f = told(), age = f ? Date.now() / 1000 - f.asked : Infinity
        for (var i = 0; i < places.length; i++) if (!f || !f.at[places[i]]) age = Infinity
        if (age >= 0 && age < 3600) return
        tries++
        var x = new XMLHttpRequest(), from = places, inUnit = unit
        request = x
        late.restart()
        x.onreadystatechange = function() {
            if (x.readyState !== XMLHttpRequest.DONE || root.request !== x) return
            root.request = null
            late.stop()
            try {
                var all = JSON.parse(x.responseText), at = {}
                if (all.length === undefined) all = [all]                   // one city: no list
                for (var i = 0; i < from.length; i++) {
                    var a = all[i]
                    at[from[i]] = { start: a.hourly.time[0], temp: a.hourly.temperature_2m, code: a.hourly.weather_code, light: a.hourly.is_day,
                                    days: a.daily.time, high: a.daily.temperature_2m_max, low: a.daily.temperature_2m_min }
                }
                forecast.value = JSON.stringify({ unit: inUnit, asked: Math.floor(Date.now() / 1000), at: at })
            } catch (e) { again.restart(); return }     // Wi-Fi may need a moment after sleep
            if (from !== root.places) root.ask()        // another city was added meanwhile
        }
        function each(n) { return from.map(function(p) { return p.split("|")[n] }).join(",") }
        x.open("GET", "https://api.open-meteo.com/v1/forecast?latitude=" + each(1) + "&longitude=" + each(2)
               + "&hourly=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&timeformat=unixtime&timezone=auto&forecast_days=3&temperature_unit=" + inUnit)
        x.send()
    }
    Timer { id: late; interval: 8000; onTriggered: { var x = root.request; root.request = null; if (x) x.abort(); again.restart() } }
    Timer { id: again; interval: 3000; onTriggered: if (root.lit || !root.shut) root.ask() }

    // While the weather is being chosen in the app there is a number here, a new one each time. Closing the
    // phone then shows the city chosen, once; after that the cover starts with the clock again. With an n
    // before it: the greeting for the new year.
    ConfigurationValue { id: show; key: "/apps/lights-cover/show"; defaultValue: ""; onValueChanged: { if (Date.now() - shutAt < 4000) root.closed(); root.chosen() } }
    property string shownFor: "-"       // the number it was done for; "-": the page was not there yet
    property double shutAt: 0
    property double first: 0            // since when it waits: for the light, or for the first answer
    function closed() {
        var alarm = Date.now() - alarmSet < 60000, city = show.value !== "" && show.value !== shownFor
        if (!alarm && !city) return
        alarmSet = 0
        if (city) shownFor = show.value
        aimAlarm = alarm
        aimWish = !alarm && String(show.value).charAt(0) === "n"
        if (aimWish) { season(); rehearsing = true }
        first = Date.now()
        toWeather()
    }
    property bool aimAlarm: false      // what is shown first: the alarm just put on, else the greeting, else the city
    property bool aimWish: false
    function toWeather() {
        if (!first || !shut || !lit || greeting) return
        if (Date.now() - first > 12000) { first = 0; return }
        for (var i = 0; i < pages.length; i++)
            if (aimAlarm ? pages[i].source === "DotsAlarm.qml" : aimWish ? pages[i].id === "new year" : pages[i].id === "weather " + (isHere(place.value) ? town : place.value)) index = i
    }

    // ---------- the page ----------

    // The cover service keeps the last picture it got and shows it at the next lighting, until the
    // page's own comes: about half a second, longer when the phone has just been shut. So as the
    // phone opens the page asks to go on for a moment and leaves a black picture there.
    property bool sure: false           // lit for two seconds: show the page, whatever the lid says
    onShutChanged: {
        if (shut) { unaim(); shutNow() } else { aim(); endAt = 0; remains = 0 }
        shutAt = shut ? Date.now() : 0
        if (shut) { touched = Date.now(); closed() } else first = 0      // shutting it counts as a key
        if (shut) { if (wipe.running) { wipe.stop(); shimmer.call("KeepLit", [false]) } if (over && lit) letTen(); return }
        sure = false
        shimmer.call("KeepLit", [true])
        wipe.restart()
    }
    Timer { id: wipe; interval: 1500; onTriggered: if (!root.busy) shimmer.call("KeepLit", [false]) }
    Timer { interval: 2000; running: root.lit && !root.shut; onTriggered: root.sure = true }
    // And as the ten seconds end. The service turns the light off up to a second later, and black
    // with the light still behind it looks grey: so the page turns the light off itself, and the
    // black picture follows in the dark. If the cover is wanted after that (a key, a call, something
    // new, or something else keeps it lit), light and page come back.
    property bool over: false
    property double tenSince: 0
    function letTen() { shimmer.call("KeepLit", [false]); relight(); tenSince = Date.now(); ending.restart() }
    function relight() { over = false; if (lit && shut && Date.now() - litSince > 1000) shimmer.call("SetPower", [true]) }     // does nothing to a light that is on
    Timer {
        id: ending; interval: 10000
        onTriggered: {
            if (!root.lit || root.busy || root.greeting || root.alarmState > 0) return
            if (root.shut && Date.now() - root.tenSince < 10500) shimmer.call("SetPower", [false])     // too late: that may be the next light already
            root.over = true
        }
    }
    Timer { interval: 3000; running: root.over && root.lit; onTriggered: root.relight() }
    Rectangle { z: 2; anchors.fill: parent; color: "#000000"; visible: (!root.shut && !root.sure) || (root.over && !root.busy && root.alarmState === 0) }

    // Shut and off the charger the phone falls asleep within a second, lit cover or not: the picture
    // stands still, a question counts down no more, and nobody turns the cover off. So it is kept
    // awake while the cover is lit, for two minutes at most after the last press or news.
    property bool enough: false
    KeepAlive { enabled: root.lit && root.shut && !root.enough }
    Timer { id: awake; interval: 120000; running: root.lit; onRunningChanged: root.enough = false; onTriggered: root.enough = true }

    property Item shown: null
    Timer {                     // the panel's own pace, for the pages that move
        interval: 67; repeat: true
        running: root.lit && !!root.shown && !!root.shown.moving
        onTriggered: root.t = (Date.now() - root.since) / 1000
    }
    // The phone's cover service turns the cover off after a second without a new picture,
    // so a still page keeps sending one: this dot changes by less than the panel can show.
    Rectangle {
        id: beat
        z: 1; width: 1; height: 1
        color: "#000000"
        Timer {
            interval: 250; repeat: true
            running: root.lit
            onTriggered: beat.color = Qt.colorEqual(beat.color, "#000000") ? "#010101" : "#000000"
        }
    }
    // Every kind of page is always there, so that one takes another's place within one picture.
    // While the question slides the steps are those of the board, so that its dots stay in line.
    readonly property int shift: Math.round(slide / 4) * 4
    Item {
        id: stage
        width: 128; height: 160
        x: root.shift <= 128 ? -root.shift : 256 - root.shift
        Repeater {
            model: ["Dots", "DotsCharge", "DotsMusic", "DotsAgenda", "DotsWeather", "DotsMessage", "DotsText", "DotsMissed", "DotsBattery", "DotsCall", "DotsAlarm", "DotsTry", "DotsNewYear"]
            Loader {
                id: view
                readonly property bool on: root.page.source === source_
                readonly property string source_: modelData + ".qml"
                anchors.fill: parent
                visible: on
                source: source_
                function fill() {
                    var p = root.page
                    if (!item || p.source !== source_) return
                    root.shown = item
                    if (item.below !== undefined) {
                        item.hour = p.hour; item.minute = p.minute; item.below = p.below; item.ringing = !!p.rings
                    } else if (item.seconds !== undefined) {
                        item.seconds = p.seconds
                    } else if (item.agenda !== undefined) {
                        item.agenda = p.agenda
                    } else if (item.weather !== undefined) {
                        item.weather = p.weather
                    } else if (item.wish !== undefined) {
                        item.wish = p.wish; item.year = p.year
                    } else if (item.letter !== undefined) {
                        item.tint = p.tint || "#ffffff"
                        item.app = p.sms ? "" : p.app || ""
                        item.when = p.when || 0
                    } else if (item.count !== undefined) {
                        item.who = p.who || ""
                        item.number = p.number || ""
                        item.tint = p.tint || "#ffffff"
                        item.app = p.sms ? "" : p.app || ""             // its bubble says it
                        item.count = p.count || 1
                    }
                }
                onLoaded: fill()
                Connections { target: root; onPageChanged: view.fill() }
                Binding { target: view.item; property: "time"; value: root.time }
                Binding { target: view.item; property: "level"; value: root.level }
                Binding { target: view.item; property: "lit"; value: root.lit && view.on }
                Binding { target: view.item; property: "signs"; value: network.item ? network.item.signs : null; when: modelData === "Dots" }
                Binding { target: view.item; property: "letter"; value: root.letter; when: modelData === "DotsText" && !!root.letter }
                Binding { target: view.item; property: "part"; value: root.shownPart; when: modelData === "DotsText" }
                Binding { target: view.item; property: "song"; value: root.song; when: modelData === "DotsMusic" }
                Binding { target: view.item; property: "artist"; value: root.artist; when: modelData === "DotsMusic" }
                Binding { target: view.item; property: "skip"; value: root.skip; when: modelData === "DotsMusic" }
                Binding { target: view.item; property: "most"; value: volume.item ? volume.item.most : 0; when: modelData === "DotsMusic" }
                Binding { target: view.item; property: "loud"; value: root.forVolume && volume.item ? volume.item.now : -1; when: modelData === "DotsMusic" }
                Binding { target: view.item; property: "t"; value: view.on ? root.t : 0 }
            }
        }
    }
    Loader {
        id: question
        width: 128; height: 160
        x: 128 - root.shift
        visible: root.shift > 0
        source: "DotsClear.qml"
        Binding { target: question.item; property: "kind"; value: root.clearing && root.clearing.source === "DotsMissed.qml" ? "missed" : "message"; when: !!root.clearing }
        Binding { target: question.item; property: "who"; value: root.clearing ? root.clearing.who : ""; when: !!root.clearing }
        Binding { target: question.item; property: "app"; value: root.clearing && !root.clearing.sms ? root.clearing.app : ""; when: !!root.clearing }
        Binding { target: question.item; property: "done"; value: root.cleared }
        Binding { target: question.item; property: "rest"; value: root.rest }
    }
}
