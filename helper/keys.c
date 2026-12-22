// Tells the front screen page (front/) about the volume keys while the phone is shut.
// The phone's service for that screen keeps the keys to itself, so nobody else gets them. This only
// notices that they were read (inotify) and asks the kernel which key is down. It sleeps until then,
// takes nothing from the service and changes nothing.
// The page watches three files: READY is there while this runs, UP and DOWN while that key is held.
// Built by build.sh into the rpm.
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

int main(void)
{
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
