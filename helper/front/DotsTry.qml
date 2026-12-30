import QtQuick 2.6
import "Draw.js" as D

// The phone was shut while lights were tried out in the app: for how many seconds they are still on.
Item {
    id: s
    property date time
    property int level
    property bool lit
    property real t
    property int seconds
    property int theme: 0
    onSecondsChanged: board.requestPaint()
    onThemeChanged: board.requestPaint()

    Canvas {
        id: board
        anchors.fill: parent
        onPaint: if (s.seconds > 0) D.countdown(getContext("2d"), s.seconds)
    }
}
