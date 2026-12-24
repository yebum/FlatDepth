"""Flat Depth sensor simulator. Sends what the real sensor program will send, over OSC/UDP to 127.0.0.1:7400.

  python sensor_sim.py [seconds] [head_hz] [touch_hz]

Depth camera: /fd/head x y z at head_hz (default 30) with a few mm of noise, /fd/count once a second.
Lidar: /fd/touch face u v at touch_hz (default 20) while a hand is at a wall.
Scenario (loops): walk in, press the hand sign, look around, touch both side walls, jump, hold the arrow, leave.
No third-party packages needed.
"""
import math, random, socket, struct, sys, time

HOST, PORT = '127.0.0.1', 7400
HW, DD = 1.95, 4.0


def pad(b):
    return b + b'\x00' * (4 - len(b) % 4)


def msg(addr, *args):
    tags, data = ',', b''
    for a in args:
        if isinstance(a, int):
            tags += 'i'; data += struct.pack('>i', a)
        else:
            tags += 'f'; data += struct.pack('>f', float(a))
    return pad(addr.encode()) + pad(tags.encode()) + data


KEYS = [(0, 0.0, 5.2), (3, 0.0, 0.75), (6, 0.0, 0.75), (9, 0.0, 2.3), (20, 0.0, 2.3), (23, -1.2, 1.6), (27, -1.2, 1.6),
        (30, 1.1, 1.2), (33, 1.1, 1.2), (35, 0.3, 2.2), (42, 0.3, 2.2), (44, 1.45, 1.7), (51, 1.45, 1.7), (54, 0.0, 3.0), (57, 0.0, 5.4), (75, 0.0, 5.4)]
LOOP = 75.0
# (start, end, face, u, v): hand at a wall
TOUCH = [(5.0, 5.6, 0, HW, 1.24), (24.0, 25.2, 1, DD - 1.6, 1.3), (25.6, 26.4, 1, DD - 2.3, 1.8), (31.0, 32.0, 2, 1.2, 1.4), (45.0, 50.0, 2, 1.7, 1.15)]
JUMPS = [37.0, 40.0]


def sm(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def head(T):
    x, z = KEYS[-1][1], KEYS[-1][2]
    for a, b in zip(KEYS, KEYS[1:]):
        if a[0] <= T <= b[0]:
            k = sm(a[0], b[0], T)
            x, z = a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k
            break
    y = 1.6 + 0.012 * math.sin(T * 7.0)
    for j in JUMPS:                      # 0.45 s hop, 0.25 m high
        if j <= T <= j + 0.45:
            y += 0.25 * math.sin((T - j) / 0.45 * math.pi)
    return x, y, z


def main():
    dur = float(sys.argv[1]) if len(sys.argv) > 1 else 75.0
    hz = float(sys.argv[2]) if len(sys.argv) > 2 else 30.0
    thz = float(sys.argv[3]) if len(sys.argv) > 3 else 20.0
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    t0 = time.perf_counter(); nh = nt = 0; last_c = -9.0; next_h = 0.0; next_t = 0.0
    while True:
        now = time.perf_counter() - t0
        if now >= dur:
            break
        T = now % LOOP
        if now >= next_h:
            next_h += 1.0 / hz
            x, y, z = head(T)
            inside = z < DD and 3.0 <= T <= 57.0
            if inside:
                n = 0.004
                s.sendto(msg('/fd/head', x + random.gauss(0, n), y + random.gauss(0, n), z + random.gauss(0, n)), (HOST, PORT)); nh += 1
            if now - last_c >= 1.0:
                last_c = now
                s.sendto(msg('/fd/count', 1 if inside else 0), (HOST, PORT))
        if now >= next_t:
            next_t += 1.0 / thz
            for a, b, f, u, v in TOUCH:
                if a <= T <= b:
                    s.sendto(msg('/fd/touch', f, u + random.gauss(0, 0.01), v + random.gauss(0, 0.01)), (HOST, PORT)); nt += 1
        time.sleep(0.001)
    print('sent head %d, touch %d in %.1f s' % (nh, nt, dur))


if __name__ == '__main__':
    main()
