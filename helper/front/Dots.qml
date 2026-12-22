import QtQuick 2.6
import "Draw.js" as D

// A board of light dots: date, time, battery.
Item {
    id: s
    property date time
    property int level
    property bool lit
    property real t
    property bool colon: true
    onTimeChanged: board.requestPaint()
    onLevelChanged: board.requestPaint()
    onColonChanged: board.requestPaint()

    Timer {
        interval: 1000; repeat: true
        running: s.lit
        onTriggered: s.colon = !s.colon
        onRunningChanged: s.colon = true
    }
    Canvas {
        id: board
        anchors.fill: parent
        onPaint: {
            var ctx = getContext("2d")
            D.board(ctx)
            D.dotsMid(ctx, D.SMALL, D.DAYS[s.time.getDay()].toUpperCase() + " " + s.time.getDate(), 5, D.WHITE)
            D.bigClock(ctx, s.time.getHours(), s.time.getMinutes(), s.colon, D.BLUE)
            if (s.level >= 0) D.dotsMid(ctx, D.SMALL, s.level + "%", 30, s.level <= 15 ? D.LOW : D.WHITE)
        }
    }
}
