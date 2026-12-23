// Tells the front screen page (front/) about the volume keys while the phone is shut.
// The phone's service for that screen keeps the keys to itself, so nobody else gets them. This only
// notices that they were read (inotify) and asks the kernel which key is down. It sleeps until then,
// takes nothing from the service and changes nothing.
// The page watches three files: READY is there while this runs, UP and DOWN while that key is held.
// Built by build.sh into the rpm.
// Started as "bell FOLDER PIPE" it does another small thing for the helper: a line goes into the pipe the
// moment the app has saved something in its folder, so that the helper need not wait for its next look.
#include <dirent.h>
#include <fcntl.h>
#include <signal.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>
#include <linux/input.h>
#include <sys/inotify.h>
#include <sys/ioctl.h>

#define READY "/run/callback-lights-key"
#define HAS(bits, n) ((bits)[(n) / 8] >> ((n) % 8) & 1)

static const struct { int code; const char *file; } key[2] = {
    { KEY_VOLUMEUP, "/run/callback-lights-key-up" }, { KEY_VOLUMEDOWN, "/run/callback-lights-key-down" } };
static struct { int fd, watch, down[2]; } dev[8];
static int devs;

static void clear(void) { unlink(READY); unlink(key[0].file); unlink(key[1].file); }
static void quit(int sig) { (void)sig; clear(); _exit(0); }
static void make(const char *file) { int f = open(file, O_CREAT | O_WRONLY | O_CLOEXEC, 0644); if (f >= 0) close(f); }

static int bell(const char *dir, const char *pipe)
{
    static const char *const saved[] = { "front", "show", "wifi-ipv6", "blue-light", "sound", "battery-ask" };
    int in = inotify_init1(IN_CLOEXEC), out = open(pipe, O_RDWR | O_NONBLOCK | O_CLOEXEC);
    if (in < 0 || out < 0 || inotify_add_watch(in, dir, IN_CLOSE_WRITE | IN_MOVED_TO | IN_ONLYDIR) < 0) return 1;
    for (;;) {
        char buf[4096] __attribute__((aligned(8)));
        int n = read(in, buf, sizeof buf), ring = 0;
        if (n <= 0) return 1;
        for (char *p = buf; p < buf + n; p += sizeof(struct inotify_event) + ((struct inotify_event *)p)->len) {
            struct inotify_event *e = (struct inotify_event *)p;
            if (e->mask & IN_IGNORED) return 0;     // the folder is gone, with the app
            for (unsigned i = 0; e->len && i < sizeof saved / sizeof *saved; i++) ring |= !strcmp(e->name, saved[i]);
        }
        if (ring && write(out, "\n", 1) < 0) { }     // full: it has enough to read already
    }
}

int main(int argc, char **argv)
{
    if (argc == 4 && !strcmp(argv[1], "bell")) return bell(argv[2], argv[3]);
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
