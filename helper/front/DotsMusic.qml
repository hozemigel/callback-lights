import QtQuick 2.6
import "Draw.js" as D

// What plays: time, the player signs (or volume bar), the song, who plays it. The glyph of the key
// just pressed lights up. A name too long for the page moves up a line every two seconds.
Item {
    id: s
    property date time
    property int level
    property bool lit
    property real t
    property string song
    property string artist
    property int skip: 0            // 1 next/forward, -1 previous/back: shown for a moment after the key
    property int loud: -1           // the volume, for a moment after the key that changed it, and the most there is
    property int most: 0
    property string mode: "track"   // track, seek, pause, volume
    property bool playing: true
    readonly property var lines: D.musicLines(song, artist)
    readonly property int more: Math.max(0, lines.song.length - lines.room)
    readonly property bool moving: more > 0
    readonly property int from: more ? Math.floor(t / 2) % (more + 1) : 0

    onTimeChanged: board.requestPaint()
    onSkipChanged: board.requestPaint()
    onLoudChanged: board.requestPaint()
    onMostChanged: board.requestPaint()
    onModeChanged: board.requestPaint()
    onPlayingChanged: board.requestPaint()
    onLinesChanged: board.requestPaint()
    onFromChanged: board.requestPaint()

    Canvas {
        id: board
        anchors.fill: parent
        onPaint: D.music(getContext("2d"), s.time, s.lines, s.from, s.skip, s.loud, s.most, s.mode, s.playing)
    }
}
