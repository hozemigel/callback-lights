import QtQuick 2.6
import "Draw.js" as D

// The sky, the temperature now, the place, the day's highest and lowest. Rain and snow fall.
Item {
    id: s
    property date time
    property int level
    property bool lit
    property real t
    property var weather: null
    property int theme: 0
    readonly property bool moving: true
    readonly property int step: Math.floor(t * 4)
    onWeatherChanged: board.requestPaint()
    onStepChanged: board.requestPaint()
    onThemeChanged: board.requestPaint()

    Canvas {
        id: board
        anchors.fill: parent
        onPaint: if (s.weather) D.weather(getContext("2d"), s.weather, s.step)
    }
}
