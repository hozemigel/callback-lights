import QtQuick 2.6
import Connman 0.2
import QOfono 0.2
import org.nemomobile.ofono 1.0

// For the signs over the clock: the mobile network and Wi-Fi.
// It only listens to what the phone's own services say, and asks the modem for nothing. While the main
// screen is off the modem says only that the network was lost, found, or is of another kind: until then
// the bars stay as they were when the phone was closed, as on the phone's own page.
Item {
    id: s
    property bool lit                   // the clock can be seen

    // ---------- mobile ----------

    // The SIM card for data, with two of them
    readonly property string modem: {
        var on = sims.enabledModems
        return sims.defaultDataModem || sims.defaultVoiceModem || (on && on.length ? on[0] : "")
    }
    readonly property bool found: net.valid && (net.status === "registered" || net.status === "roaming")
    // On a network there are bars, whatever is said of the cards; without one, once it is known which cards are in
    readonly property string mobile: wifi_.offlineMode ? "plane" : found ? "bars" : !sims.ready ? "" : sims.presentSimCount === 0 ? "none" : "bars"
    readonly property int bars: found ? Math.min(5, Math.floor((net.strength + 19) / 20)) : 0       // as the phone counts them
    readonly property string kind: !found ? "" : /^lte/.test(net.technology) ? "LTE" : ({ gsm: "2G", edge: "2G", umts: "3G", hspa: "3G", nr: "5G" })[net.technology] || ""
    OfonoModemManager { id: sims }
    OfonoNetworkRegistration { id: net; modemPath: s.modem }

    // ---------- Wi-Fi ----------

    // The phone measures it only while its main screen is on. The system's own number is always
    // fresh, and is read only while the clock can be seen.
    readonly property bool connected: !!wifi_.connectedWifi
    property int arcs: 0                // 1 to 3
    onConnectedChanged: { arcs = 0; measure() }
    onLitChanged: measure()
    Timer { interval: 3000; repeat: true; running: s.lit && s.connected; onTriggered: s.measure() }
    NetworkManager { id: wifi_ }
    function measure() {
        if (!connected) return
        if (!arcs) take(wifi_.connectedWifi.strength)
        if (!lit) return
        var x = new XMLHttpRequest()
        x.onreadystatechange = function() {
            if (x.readyState !== XMLHttpRequest.DONE || !s.connected) return
            var m = /wlan0:\s*\S+\s+\S+\s+(-?\d+)/.exec(x.responseText), dbm = m ? Number(m[1]) : 0
            if (dbm > 0) dbm -= 256
            if (dbm < 0) s.take(120 + dbm)      // as the phone counts it
        }
        x.open("GET", "file:///proc/net/wireless")
        x.send()
    }
    // One arc less only when it is clearly less, so that the sign does not flicker
    function take(v) { arcs = v >= 55 || (arcs === 3 && v > 51) ? 3 : v >= 50 || (arcs > 1 && v > 46) ? 2 : 1 }

    // A new one only when something in it changes
    readonly property var signs: ({ mobile: mobile, bars: bars, kind: kind, wifi: connected ? arcs : 0 })
}
