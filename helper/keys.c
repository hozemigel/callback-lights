// Tells the front screen page (front/) about the volume keys while the phone is shut.
// The phone's service for that screen keeps the keys to itself, so nobody else gets them. This only
// notices that they were read (inotify) and asks the kernel which key is down. It sleeps until then,
// takes nothing from the service and changes nothing.
// The page watches three files: READY is there while this runs, UP and DOWN while that key is held.
// Built by build.sh into the rpm.
// Started as "bell FOLDER PIPE TILE" it does another small thing for the helper: a line goes into the pipe the
// moment the app has saved something in its folder, so that the helper need not wait for its next look. And it
// hands the messages that wait from the app to the front screen, if their text is to show there, see below.
// Started as "dim FILE" it makes the light behind the number keys weaker, see below.
#define _GNU_SOURCE
#include <dirent.h>
#include <fcntl.h>
#include <poll.h>
#include <sched.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>
#include <linux/input.h>
#include <sys/stat.h>
#include <sys/inotify.h>
#include <sys/ioctl.h>
#include <sys/mman.h>
#include <sys/syscall.h>

#define READY "/run/callback-lights-key"
#define HAS(bits, n) ((bits)[(n) / 8] >> ((n) % 8) & 1)

static const struct { int code; const char *file; } key[2] = {
    { KEY_VOLUMEUP, "/run/callback-lights-key-up" }, { KEY_VOLUMEDOWN, "/run/callback-lights-key-down" } };
static struct { int fd, watch, down[2]; } dev[8];
static int devs;

static void clear(void) { unlink(READY); unlink(key[0].file); unlink(key[1].file); }
static void quit(int sig) { (void)sig; clear(); _exit(0); }
static void make(const char *file) { int f = open(file, O_CREAT | O_WRONLY | O_CLOEXEC, 0644); if (f >= 0) close(f); }

// The app's own request to keep the phone awake does not reach the Sailfish side: the closed phone fell asleep
// after ten seconds, and the lights stood still. "awake" in its folder says for how many ms they still need it,
// 0 when they are done. Never longer than the app moves them, and it ends by itself.
static void stay(const char *dir)
{
    char s[64] = "";
    int d = open(dir, O_PATH | O_DIRECTORY | O_CLOEXEC), f = openat(d, "awake", O_RDONLY | O_NOFOLLOW | O_NONBLOCK | O_CLOEXEC);
    if (d >= 0) close(d);
    if (f < 0) return;
    int n = read(f, s, sizeof s - 1);
    close(f);
    if (n <= 0 || *s < '0' || *s > '9') return;     // being written: there will be another line
    long long ms = atoll(s);
    if (ms > 602000) ms = 602000;
    if (ms > 0) snprintf(s, sizeof s, "callback-lights-play %lld000000", ms);
    else strcpy(s, "callback-lights-play");
    f = open(ms > 0 ? "/sys/power/wake_lock" : "/sys/power/wake_unlock", O_WRONLY | O_CLOEXEC);
    if (f >= 0) { if (write(f, s, strlen(s)) < 0) { } close(f); }    // nothing to let go of is no harm
}

// The messages go through a pipe in the app's folder into a file in TILE that only the phone's user can read: both are in
// memory, nothing is written to the storage. The app sends all that wait each time, in one line; "[]" when none do.
static int letters(const char *dir)
{
    struct stat s;
    int d = open(dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC), f = -1;
    if (d < 0) return -1;
    unlinkat(d, "letters", 0);
    if (!fstat(d, &s) && !mkfifoat(d, "letters", 0600) && (f = openat(d, "letters", O_RDWR | O_NONBLOCK | O_NOFOLLOW | O_CLOEXEC)) >= 0) {
        struct stat p;
        if (fstat(f, &p) || !S_ISFIFO(p.st_mode) || fchown(f, s.st_uid, s.st_gid)) { close(f); f = -1; }
        else fcntl(f, F_SETPIPE_SZ, 1 << 18);
    }
    close(d);
    return f;
}

static void hand(const char *tile, const char *line, size_t n)
{
    struct stat s;
    int d = open(tile, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC);
    if (d < 0) return;
    unlinkat(d, ".letters", 0);
    if (n <= 2) unlinkat(d, "letters", 0);
    else {
        int f = openat(d, ".letters", O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC, 0600);
        if (f >= 0) {
            // the user's, as the file for the top menu there is
            int ok = !fstatat(d, "keypad", &s, AT_SYMLINK_NOFOLLOW) && !fchown(f, s.st_uid, (gid_t)-1) && write(f, line, n) == (ssize_t)n;
            close(f);
            if (!ok || renameat(d, ".letters", d, "letters")) { unlinkat(d, ".letters", 0); unlinkat(d, "letters", 0); }
        }
    }
    close(d);
}

static void collect(int f, const char *tile)
{
    static char text[1 << 17];
    static size_t have;
    static int skip;                                                    // a line longer than this: none of it
    for (;;) {
        ssize_t n = read(f, text + have, sizeof text - have);
        if (n <= 0) return;
        have += n;
        for (char *end; (end = memchr(text, '\n', have)); ) {
            size_t line = end - text;
            if (!skip) hand(tile, text, line);
            skip = 0;
            have -= line + 1;
            memmove(text, end + 1, have);
        }
        if (have == sizeof text) { have = 0; skip = 1; }
    }
}

static int bell(const char *dir, const char *pipe, const char *at)
{
    static const char *const saved[] = { "front", "show", "wifi-ipv6", "blue-light", "sound", "keypad-light", "keys", "trying", "battery-ask", "listening" };
    int in = inotify_init1(IN_CLOEXEC), out = open(pipe, O_RDWR | O_NONBLOCK | O_CLOEXEC);
    if (in < 0 || out < 0 || inotify_add_watch(in, dir, IN_CLOSE_WRITE | IN_MOVED_TO | IN_ONLYDIR) < 0) return 1;
    int tile = inotify_add_watch(in, at, IN_CLOSE_WRITE | IN_ONLYDIR);    // chosen in the top menu
    int post = letters(dir);
    for (;;) {
        struct pollfd on[2] = { { in, POLLIN, 0 }, { post, POLLIN, 0 } };   // one below 0 is left out
        if (poll(on, 2, -1) < 0) return 1;
        if (on[1].revents) collect(post, at);
        if (!on[0].revents) continue;
        char buf[4096] __attribute__((aligned(8)));
        int n = read(in, buf, sizeof buf), ring = 0;
        if (n <= 0) return 1;
        for (char *p = buf; p < buf + n; p += sizeof(struct inotify_event) + ((struct inotify_event *)p)->len) {
            struct inotify_event *e = (struct inotify_event *)p;
            if (tile >= 0 && e->wd == tile) { ring |= !(e->mask & IN_IGNORED) && !(e->len && strstr(e->name, "letters")); continue; }
            if (e->mask & IN_IGNORED) { hand(at, "", 0); return 0; }     // the folder is gone, with the app
            if (e->len && !strcmp(e->name, "awake")) stay(dir);
            for (unsigned i = 0; e->len && i < sizeof saved / sizeof *saved; i++) ring |= !strcmp(e->name, saved[i]);
        }
        if (ring && write(out, "\n", 1) < 0) { }     // full: it has enough to read already
    }
}

// ---- The light behind the number keys ----
// The phone can only switch it on and off: its service mce writes 1 or 0 to LIGHT, after a key was pressed and
// when it is dark, as set in the phone's settings. While it is on, the light's pin is taken from that switch
// and given back 400 times a second. It is dark for most of the time then, and looks weaker. The phone goes on
// deciding when it is lit, and without this program it is as bright as ever.
// FILE holds how much of the time it is lit, in percent. 0 keeps it dark whatever the phone does: put on the
// charger and closed, the phone lights the keys for a minute, also when its own setting says off. "show" and the phone's uptime after it say that this
// was chosen just now: then the light comes on for a few seconds. While the light is off this sleeps.
#define LIGHT "/sys/keylight_ctrl/control"
#define PIN 19
#define GPIOS "/sys/kernel/debug/gpio"
#define PINS "/sys/kernel/debug/pinctrl/10005000.pinctrl-pinctrl_mtk_v2/pinmux-select"
#define TURN 2500000LL          // ns: 400 a second
#define EARLY 120000LL          // waking up takes this long at most, nearly always
#define SHOW 4000000000LL
#define WAKE "callback-lights-dim"
// The keys go with the five lights while the phone is shut. ALONG says how: "MODE HALF FROM UNTIL", 0 steady,
// 1 blinking, 2 fading, how long half of a round is, since when and until when, in ms since the phone started.
#define ALONG "/run/callback-lights-along"
#define ALONG_WAKE "callback-lights-along"
#define ALONG_MOST 60000        // ms

static int light, pins;
static volatile sig_atomic_t showing, lent;     // on by this program and not by the phone

static void put(int f, const char *s) { if (write(f, s, strlen(s)) < 0) { } }
static void put_in(const char *file, const char *s) { int f = open(file, O_WRONLY | O_CLOEXEC); if (f >= 0) { put(f, s); close(f); } }
static void give(void) { put(pins, "GPIO19 func0\n"); }   // the switch has its pin
static void take(void) { put(pins, "GPIO19 func2\n"); }   // the pin is one end of a bus nothing hangs on: low, so dark
static long long now(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec * 1000000000LL + t.tv_nsec; }
// Does one of the two and says when it happened, which is near the end of the call
static long long at(void (*turn)(void)) { long long a = now(); turn(); return a + (now() - a) * 3 / 4; }
static struct timespec in_time(long long ns) { struct timespec t = { ns / 1000000000LL, ns % 1000000000LL }; return t; }
static void dim_quit(int sig) { (void)sig; if (showing || lent) { take(); put(light, "0"); } give(); _exit(0); }

// Only where the light is on the pin that is meant here
static int known(void)
{
    char l[256];
    int base = -1, pin = -1;
    FILE *f = fopen(GPIOS, "re");
    while (f && fgets(l, sizeof l, f)) {
        if (base < 0) sscanf(l, "gpiochip0: GPIOs %d-", &base);
        if (strstr(l, "|keylight ")) sscanf(l, " gpio-%d", &pin);
    }
    if (f) fclose(f);
    return base >= 0 && pin - base == PIN && !access(LIGHT, W_OK) && !access(PINS, W_OK);
}

// Chosen in the last few seconds? Not again after a restart, say.
static int just_now(const char *s)
{
    struct timespec t;
    const char *at = strstr(s, "show ");
    clock_gettime(CLOCK_BOOTTIME, &t);      // the same as /proc/uptime
    return at && llabs((long long)t.tv_sec - atoll(at + 5)) < 5;
}

// What happened since the last look: SWITCHED = someone switched the light, CHOSEN = FILE was written
enum { SWITCHED = 1, CHOSEN = 2, LOOK = 4, GO = 8 };
static int w_along = -1;
static int news(int in, int w_light)
{
    char buf[2048] __attribute__((aligned(8)));
    int n, what = 0;
    while ((n = read(in, buf, sizeof buf)) > 0)
        for (char *p = buf; p < buf + n; p += sizeof(struct inotify_event) + ((struct inotify_event *)p)->len)
            {
            int wd = ((struct inotify_event *)p)->wd;
            what |= wd == w_light ? SWITCHED : wd == w_along ? GO : CHOSEN;
        }
    return what;
}

static long long since_start(void) { struct timespec t; clock_gettime(CLOCK_BOOTTIME, &t); return t.tv_sec * 1000LL + t.tv_nsec / 1000000; }

// The switch that tells whether the phone is shut
static int lid(void)
{
    char name[32];
    for (int i = 0; i < 32; i++) {
        unsigned char has[(SW_MAX + 8) / 8] = { 0 };
        snprintf(name, sizeof name, "/dev/input/event%d", i);
        int f = open(name, O_RDONLY | O_NONBLOCK | O_CLOEXEC);
        if (f < 0) continue;
        if (ioctl(f, EVIOCGBIT(EV_SW, sizeof has), has) > 0 && HAS(has, SW_LID)) return f;
        close(f);
    }
    return -1;
}
static int shut(int f)
{
    unsigned char is[(SW_MAX + 8) / 8] = { 0 };
    char skip[1024] __attribute__((aligned(8)));
    while (read(f, skip, sizeof skip) > 0) { }
    return ioctl(f, EVIOCGSW(sizeof is), is) >= 0 && HAS(is, SW_LID);
}

// Plays what ALONG says, at full, and gives back what else happened meanwhile. The switch stays on for as long as
// this takes and only the pin goes back and forth. Afterwards the pin is taken, and the light is as the phone wants it.
static int along(int in, int w_light)
{
    long long half = 1, from = 0, until = 0, t;
    int mode = 0, what = GO, all = 0, mine = 0, quick = -1, f = lid();
    char theirs = '0', c;
    struct pollfd wait[2] = { { in, POLLIN, 0 }, { f, POLLIN, 0 } };
    while (f >= 0 && shut(f)) {
        t = since_start();
        if (what & GO) {
            char s[96] = "";
            int a = open(ALONG, O_RDONLY | O_CLOEXEC);
            if (a >= 0) { if (read(a, s, sizeof s - 1) < 0) { } close(a); }
            // One from before a restart does not count
            if (sscanf(s, "%d %lld %lld %lld", &mode, &half, &from, &until) != 4 || half < 50 || half > 60000 || from > t + 1000 || until > t + ALONG_MOST) break;
        }
        if (t >= until) break;
        if (!mine || what & SWITCHED) {     // the phone switched it: remembered for later
            if (pread(light, &c, 1, 0) == 1) theirs = c;
            if (!mine) {
                char s[64];
                snprintf(s, sizeof s, ALONG_WAKE " %lld000000", until - t + 1000);
                put_in("/sys/power/wake_lock", s);
                take();
            }
            lent = theirs != '1';
            if (lent) put(light, "1");
            what = news(in, w_light) & ~SWITCHED;
            mine = 1; all |= what;
            if (what) continue;
        }
        long long gone = t > from ? t - from : 0, left = until - t;
        struct timespec nap = in_time(0);
        if (mode == 2) {
            // 0 to 1 and back, as the lights do it; for the eye it is even when squared
            double x = (double)(gone % (2 * half)) / half, y = x < 1 ? x : 2 - x;
            y = y * y * (3 - 2 * y); y *= y;
            if (quick < 0) { int us = 100; quick = open("/dev/cpu_dma_latency", O_WRONLY | O_CLOEXEC); if (quick >= 0 && write(quick, &us, sizeof us) < 0) { } }
            long long begin = now(), share = TURN * y;
            if (share > TURN / 200) {
                begin = at(give);
                if (share < TURN - EARLY) {
                    if (share > 3 * EARLY) { struct timespec d = in_time(begin + share - EARLY); clock_nanosleep(CLOCK_MONOTONIC, TIMER_ABSTIME, &d, 0); }
                    while (now() < begin + share) { }
                    take();
                }
            } else take();
            long long rest = begin + TURN - now();
            nap = in_time(rest > 0 ? rest : 0);
        } else {
            if (quick >= 0) { close(quick); quick = -1; }
            if (mode == 1 && gone / half % 2) take(); else give();
            if (mode == 1 && half - gone % half < left) left = half - gone % half;
            nap = in_time(left * 1000000);
        }
        what = ppoll(wait, 2, &nap, 0) > 0 ? news(in, w_light) : 0;
        all |= what;
    }
    if (quick >= 0) close(quick);
    if (mine) {
        take();
        what = news(in, w_light); all |= what;
        if (what & SWITCHED && pread(light, &c, 1, 0) == 1) theirs = c;
        if (theirs != '1') { put(light, "0"); all |= news(in, w_light); }
        lent = 0;
        put_in("/sys/power/wake_unlock", ALONG_WAKE);
    }
    if (f >= 0) close(f);
    return (all & ~(SWITCHED | GO)) | LOOK;
}

static int dim(const char *file)
{
    int in = inotify_init1(IN_CLOEXEC | IN_NONBLOCK), quick = -1, percent = 100, on = 0, dims = 0, held = 0, turns = 0, what = CHOSEN;
    long long next = 0, owed = 0, end = 0;
    what |= GO;     // started for it, maybe
    light = open(LIGHT, O_RDWR | O_CLOEXEC);
    pins = open(PINS, O_WRONLY | O_CLOEXEC);
    int w = inotify_add_watch(in, LIGHT, IN_MODIFY);
    close(open(ALONG, O_CREAT | O_WRONLY | O_CLOEXEC, 0644));
    w_along = inotify_add_watch(in, ALONG, IN_CLOSE_WRITE);
    if (light < 0 || pins < 0 || w < 0 || inotify_add_watch(in, file, IN_CLOSE_WRITE) < 0) return 1;
    signal(SIGTERM, dim_quit);
    signal(SIGINT, dim_quit);
    // Late by a tenth of a thousandth of a second, and the light would flicker: it goes before the others
    int first = 10;
    syscall(SYS_sched_setscheduler, 0, SCHED_FIFO, &first);     // musl's own function for this does nothing
    mlockall(MCL_CURRENT | MCL_FUTURE);
    struct pollfd wait = { in, POLLIN, 0 };
    for (;;) {
        if (what & GO) {
            if (quick >= 0) close(quick);
            quick = -1; dims = 0;
            if (showing) { put(light, "0"); showing = 0; put_in("/sys/power/wake_unlock", WAKE); }
            what = (what & CHOSEN) | along(in, w);
            held = 1;       // it leaves the pin taken
        }
        if (what) {
            int show = 0, was = dims;
            if (what & SWITCHED) showing = 0;   // the phone switched it: from now on it is the phone's again
            if (what & CHOSEN) {
                char s[32] = "";
                int f = open(file, O_RDONLY | O_CLOEXEC);
                if (f >= 0) { if (read(f, s, sizeof s - 1) < 0) { } close(f); }
                percent = atoi(s);
                if (percent < 0 || percent > 100 || (!percent && *s != '0')) percent = 100;
                show = just_now(s);
            }
            if (!percent) {     // dark: the pin stays taken, and there is nothing more to do
                if (showing) { put(light, "0"); showing = 0; put_in("/sys/power/wake_unlock", WAKE); }
                if (quick >= 0) close(quick);
                quick = -1; dims = 0; held = 1;
                take();
                what = 0;
                if (poll(&wait, 1, -1) > 0) what = news(in, w);
                continue;
            }
            if (held) { give(); held = 0; }
            what = 0;
            char c = '0';
            on = pread(light, &c, 1, 0) == 1 && c == '1';
            if (show && (showing || !on)) {
                // Awake until it is off again, or it would stay lit while the phone sleeps
                put_in("/sys/power/wake_lock", WAKE " 6000000000");
                put(light, "1");
                what = news(in, w) & CHOSEN;    // that was not the phone
                showing = on = 1;
                end = now() + SHOW;
            }
            if (percent == 100 && !showing) { give(); return 0; }   // nothing to do here
            dims = on && percent < 100;
            if (dims && !was) {
                int us = 100;                   // the processor must not sleep so deep that it wakes too late
                take();
                quick = open("/dev/cpu_dma_latency", O_WRONLY | O_CLOEXEC);
                if (quick < 0 || write(quick, &us, sizeof us) < 0) { }
                next = now(); owed = 0;
            } else if (!dims && was) {
                give();
                if (quick >= 0) close(quick);
                quick = -1;
            }
        }
        if (showing && now() >= end) {
            put(light, "0");
            what = LOOK | (news(in, w) & CHOSEN);
            showing = 0;
            put_in("/sys/power/wake_unlock", WAKE);
            continue;
        }
        if (dims) {
            // Lit for its share of this turn. What was too much or too little is made up for in the next one.
            long long share = TURN * percent / 100, from = at(give), until = from + share - owed;
            if (until < from + share / 4) until = from + share / 4;
            // Asleep for most of it, and awake in time to end it to the point: the eye would see the difference
            if (until - now() > 3 * EARLY) { struct timespec t = in_time(until - EARLY); clock_nanosleep(CLOCK_MONOTONIC, TIMER_ABSTIME, &t, 0); }
            while (now() < until) { }
            owed += at(take) - from - share;
            if (owed > share) owed = share;
            if (owed < -share) owed = -share;
            next += TURN;
            if (next < now()) next = now();
            struct timespec t = in_time(next - now());
            if (t.tv_nsec < 0) t = in_time(0);
            if (ppoll(&wait, 1, &t, 0) > 0) what = news(in, w);
            else if (++turns % 400 == 0) what = LOOK;   // still on? Whatever put it out, this must not go on for ever
        } else {
            struct timespec t = in_time(showing ? end - now() : 0);
            if (t.tv_sec < 0 || t.tv_nsec < 0) continue;
            if (ppoll(&wait, 1, showing ? &t : 0, 0) > 0) what = news(in, w);
        }
    }
}

int main(int argc, char **argv)
{
    if (argc == 5 && !strcmp(argv[1], "bell")) return bell(argv[2], argv[3], argv[4]);
    if (argc >= 2 && !strcmp(argv[1], "dim")) return !known() ? 2 : argc == 3 ? dim(argv[2]) : 0;   // without FILE: can it be done here?
    int in = inotify_init1(IN_CLOEXEC);
    DIR *d = opendir("/dev/input");
    if (in < 0 || !d) return 1;
    for (struct dirent *e; devs < 8 && (e = readdir(d)); ) {
        unsigned char keys[KEY_MAX / 8 + 1] = { 0 }, sw[SW_MAX / 8 + 1] = { 0 };
        char path[280];
        int fd, switches = 0;
        if (strncmp(e->d_name, "event", 5)) continue;
        snprintf(path, sizeof path, "/dev/input/%s", e->d_name);
        if ((fd = open(path, O_RDONLY | O_NONBLOCK | O_CLOEXEC)) < 0) continue;
        ioctl(fd, EVIOCGBIT(EV_KEY, sizeof keys), keys);
        ioctl(fd, EVIOCGBIT(EV_SW, sizeof sw), sw);
        for (unsigned i = 0; i < sizeof sw; i++) switches |= sw[i];
        // The phone's own keys only: the headphone socket has switches, and volume keys of its own
        if (switches || !(HAS(keys, KEY_VOLUMEUP) || HAS(keys, KEY_VOLUMEDOWN))) { close(fd); continue; }
        dev[devs].fd = fd;
        if ((dev[devs].watch = inotify_add_watch(in, path, IN_ACCESS)) < 0) { close(fd); continue; }
        printf("%s\n", path);
        devs++;
    }
    closedir(d);
    fflush(stdout);
    if (!devs) return 1;
    clear();
    signal(SIGTERM, quit);
    signal(SIGINT, quit);
    make(READY);
    for (;;) {
        char buf[4096] __attribute__((aligned(8)));
        int n = read(in, buf, sizeof buf);
        if (n <= 0) { clear(); return 1; }
        for (int i = 0; i < devs; i++) {
            unsigned char now[KEY_MAX / 8 + 1] = { 0 };
            int read_ = 0;
            for (char *p = buf; p < buf + n; p += sizeof(struct inotify_event) + ((struct inotify_event *)p)->len)
                read_ |= ((struct inotify_event *)p)->wd == dev[i].watch;
            if (!read_ || ioctl(dev[i].fd, EVIOCGKEY(sizeof now), now) < 0) continue;
            for (int k = 0; k < 2; k++) {
                int down = HAS(now, key[k].code);
                if (down && !dev[i].down[k]) make(key[k].file);
                if (!down && dev[i].down[k]) unlink(key[k].file);
                dev[i].down[k] = down;
            }
        }
    }
}
