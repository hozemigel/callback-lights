import QtQuick 2.6
import "Draw.js" as D

// What comes next in the phone's calendar, two at most: when, in the colour of its calendar, and what. A title too
// long for the page moves up a line every two seconds.
Item {
    id: s
    property date time
    property int level
    property bool lit
    property real t
    property var agenda: null       // from D.agenda
    readonly property bool moving: {
        var l = agenda || [], rooms = D.agendaRooms(l)
        return l.some(function(e, i) { return e.title.length > rooms[i] })
    }
    readonly property int step: moving ? Math.floor(t / 2) : 0
    onTimeChanged: board.requestPaint()
    onAgendaChanged: board.requestPaint()
    onStepChanged: board.requestPaint()

    Canvas {
        id: board
        anchors.fill: parent
        onPaint: if (s.agenda) D.agendaPage(getContext("2d"), s.time, s.agenda, s.step)
    }
}
