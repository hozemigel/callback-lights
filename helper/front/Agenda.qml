import QtQuick 2.6
import QtQml 2.2
import org.nemomobile.calendar.lightweight 1.0

// The phone's own calendar, today and the seven days after, as its Events view asks for it: a small service of the phone
// reads it and goes away again. It is only there if the calendar was turned on in the app (see Main.qml), and
// nothing of it is saved. The model asks again by itself when something in the calendar changes.
Item {
    id: s
    property var events: []         // { title, start, end, whole, birthday, color }, see D.agenda
    property double day: 0
    property double asked: 0
    function ask() {
        var d = new Date(), today = new Date(d.getFullYear(), d.getMonth(), d.getDate())
        if (today.getTime() !== day) {
            day = today.getTime()
            coming.startDate = today         // it asks by itself then
            coming.endDate = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7)
        } else if (Math.abs(Date.now() - asked) > 600000) coming.update()
        else return
        asked = Date.now()
    }
    Component.onCompleted: ask()

    CalendarEventsModel { id: coming; eventLimit: 100; filterMode: CalendarEventsModel.FilterPast }
    Instantiator {
        id: list
        model: coming
        delegate: QtObject {
            readonly property var event: {
                var a = startTime, b = endTime
                return { title: String(displayLabel || ""), start: a.getTime(), whole: !!allDay, birthday: /^com\.nokia\.birthday/.test(String(instanceId)), color: String(color), off: !!cancelled,
                         end: allDay ? new Date(b.getFullYear(), b.getMonth(), b.getDate() + 1).getTime() : b.getTime() }
            }
        }
        onObjectAdded: soon.restart()
        onObjectRemoved: soon.restart()
    }
    Timer {                         // all of them have come by then
        id: soon; interval: 50
        onTriggered: {
            var l = []
            for (var i = 0; i < list.count; i++) { var o = list.objectAt(i); if (o && o.event && !o.event.off) l.push(o.event) }
            s.events = l
        }
    }
}
