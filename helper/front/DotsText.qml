import QtQuick 2.6
import "Draw.js" as D

// A message with its text: who, in which app, what, and how long ago. A long one has up to three parts.
Item {
    id: s
    property date time
    property int level
    property bool lit
    property real t
    property int theme: 0
    property var letter: null       // from D.textLines
    property int part: 0
    property double when: 0
    property string app
    property string tint: D.WHITE
    readonly property string age: { time; lit; return D.ago(when, Date.now()) }

    onTimeChanged: board.requestPaint()
    onLetterChanged: board.requestPaint()
    onPartChanged: board.requestPaint()
    onAppChanged: board.requestPaint()
    onTintChanged: board.requestPaint()
    onAgeChanged: board.requestPaint()
    onThemeChanged: board.requestPaint()

    Canvas {
        id: board
        anchors.fill: parent
        onPaint: if (s.letter) D.textPage(getContext("2d"), s.time, s.letter, s.part, s.age, s.tint, s.app)
    }
}
