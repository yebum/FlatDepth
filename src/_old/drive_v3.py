# Flat Depth - show logic. Runs once per frame, writes the uniform tables S and touches.
# Coordinates (m): front wall z=0, left wall x=-1.95, right wall x=+1.95, floor y=0, entrance z=4.

HW = 1.95
DD = 4.0
ENTR = (0.0, 1.6, 3.7)

# demo visitor: (time, x, z)
KEYS = [(0, 0.0, 5.4), (5, 0.0, 5.0), (10, 0.0, 0.75), (13, 0.0, 0.75), (16, 0.0, 2.3), (27, 0.0, 2.3),
        (31, -1.2, 1.6), (35, -1.2, 1.6), (39, 1.1, 1.2), (41, 1.1, 1.2), (43, 0.3, 2.2), (52, 0.3, 2.2),
        (55, 1.45, 2.6), (62, 1.45, 2.6), (66, 0.0, 3.0), (70, 0.0, 5.4), (94, 0.0, 5.4)]
DEMO_LEN = 94.0
DEMO_EV = [(12.0, ('touch', 0.0, 1.24, 0.0)), (32.0, ('touch', -HW, 1.3, 1.6)), (33.6, ('touch', -HW, 1.8, 2.3)),
           (40.0, ('touch', HW, 1.4, 1.2)), (45.0, ('jump',)), (50.0, ('jump',))]


def sm(a, b, x):
    t = (x - a) / (b - a)
    t = 0.0 if t < 0 else (1.0 if t > 1 else t)
    return t * t * (3 - 2 * t)


def init():
    return {'now': absTime.seconds, 'S': 0.0, 'run': 0, 'clock': 0.0, 'slots': [[0.0, -100.0, 100.0, -1000.0] for i in range(8)],
            'si': 0, 'dirty': True, 'inv': 0.0, 'invt': 0.0, 'flow': 0.0, 'flowv': 0.0, 'hold': -1.0, 'empty': 0.0,
            'eye': list(ENTR), 'foot': [0.0, 3.7], 'gc': [0.0, 1.24, 0.0], 'ev': [], 'dt': 0.0,
            'osc_head': list(ENTR), 'osc_seen': -100.0, 'osc_count': 0, 'osc_count_seen': -100.0,
            'last_touch': [0.0, 0.0, 0.0, -100.0]}


def demo(T, T0):
    x, z = KEYS[-1][1], KEYS[-1][2]
    for i in range(len(KEYS) - 1):
        a, b = KEYS[i], KEYS[i + 1]
        if a[0] <= T <= b[0]:
            k = sm(a[0], b[0], T)
            x = a[1] + (b[1] - a[1]) * k
            z = a[2] + (b[2] - a[2]) * k
            break
    ev = []
    for te, e in DEMO_EV:
        if T0 < te <= T:
            ev.append(e)
    if 56.0 <= T <= 61.0:
        ev.append(('touch', HW, 1.3, 2.6))
    present = 5.0 <= T <= 70.0
    return [x, 1.6, z], present, ev


def add_slot(st, x, y, z):
    lt = st['last_touch']
    d2 = (x - lt[0]) ** 2 + (y - lt[1]) ** 2 + (z - lt[2]) ** 2
    if d2 < 0.04 and st['clock'] - lt[3] < 0.6:
        return
    st['slots'][st['si']] = [x, y, z, st['clock']]
    st['si'] = (st['si'] + 1) % 8
    st['last_touch'] = [x, y, z, st['clock']]
    st['dirty'] = True


def onFrameStart(frame):
    fd = parent()
    st = fd.fetch('st', None)
    if st is None:
        st = init()
        fd.store('st', st)
    now = absTime.seconds
    dt = now - st['now']
    st['now'] = now
    if dt <= 0 or dt > 0.2:
        dt = 1.0 / 60.0
    mode = fd.par.Input.eval()
    ev = st['ev']
    st['ev'] = []
    known = True
    tracked = True
    if mode == 'demo':
        T0 = st['dt']
        T = T0 + dt * fd.par.Demospeed.eval()
        if T >= DEMO_LEN:
            T = 0.0
            T0 = -1.0
        st['dt'] = T
        head, present, dev = demo(T, T0)
        ev = ev + dev
    elif mode == 'osc':
        tracked = (now - st['osc_seen']) < 3.0
        known = (now - st['osc_count_seen']) < 3.0
        present = st['osc_count'] > 0
        head = st['osc_head'] if tracked else list(ENTR)
    else:
        head = [fd.par.Eyex.eval(), fd.par.Eyey.eval(), fd.par.Eyez.eval()]
        present = bool(fd.par.Present.eval())

    st['clock'] += dt
    for e in ev:
        if e[0] == 'touch':
            x, y, z = e[1], e[2], e[3]
            if st['run'] == 0:
                if z < 0.12 and abs(x) < 0.45 and abs(y - 1.24) < 0.45:
                    st['run'] = 1
                    st['S'] = 0.0
                    st['gc'] = [x, y, 0.0]
                    add_slot(st, x, y, 0.0)
            elif st['run'] == 1:
                if st['S'] > 16.0 and x > HW - 0.1 and abs(z - 2.6) < 0.3 and abs(y - 1.3) < 0.3:
                    st['hold'] = now + 0.4
                elif st['S'] > 1.0:
                    add_slot(st, x, y, z)
        elif e[0] == 'jump':
            if st['run'] == 1 and st['S'] > 15.0:
                st['invt'] = 1.0 - st['invt']
        elif e[0] == 'reset':
            if st['run'] == 1:
                st['run'] = 2

    forced = fd.par.Showtime.eval() if mode == 'manual' else -1.0
    if forced >= 0:
        st['S'] = forced
        st['run'] = 1 if forced > 0 else 0
    elif st['run'] == 1:
        st['S'] = min(st['S'] + dt, 30.0)
        if known and not present:
            st['empty'] += dt
        elif present:
            st['empty'] = 0.0
        if st['empty'] >= fd.par.Emptysec.eval():
            st['run'] = 2
            st['empty'] = 0.0
    elif st['run'] == 2:
        st['S'] = min(st['S'], 21.0) - dt * 2.2
        st['invt'] = 0.0
        if st['S'] <= 0:
            st['S'] = 0.0
            st['run'] = 0
            st['flow'] = 0.0
            st['clock'] = 0.0
            st['slots'] = [[0.0, -100.0, 100.0, -1000.0] for i in range(8)]
            st['last_touch'] = [0.0, 0.0, 0.0, -100.0]
            st['dirty'] = True
    S = st['S']

    k = min(1.0, dt * 9.0)
    for i in range(3):
        st['eye'][i] += (head[i] - st['eye'][i]) * k
    kf = min(1.0, dt * 3.5)
    st['foot'][0] += (st['eye'][0] - st['foot'][0]) * kf
    st['foot'][1] += (st['eye'][2] - st['foot'][1]) * kf
    st['inv'] += (st['invt'] - st['inv']) * min(1.0, dt * 2.5)
    tv = 1.3 if now < st['hold'] else 0.0
    st['flowv'] += (tv - st['flowv']) * min(1.0, dt * 2.0)
    st['flow'] += st['flowv'] * dt

    eye = st['eye']
    v = [0.0] * 32
    v[0] = st['clock']
    v[1] = max(0.0, S - 0.5) * 2.4
    v[2] = S - 4.5
    v[3] = -40.0 + max(0.0, S - 7.5) * 6.0
    v[4] = sm(15.5, 19.0, S)
    v[5] = st['inv']
    v[6] = st['flow']
    v[7] = sm(16.0, 20.0, S)
    v[8] = 1.0 - sm(0.0, 0.6, S)
    v[9] = sm(0.3, 2.0, S)
    v[10] = st['foot'][0]
    v[11] = st['foot'][1]
    v[12], v[13], v[14] = st['gc']
    v[15] = sm(17.0, 19.0, S)
    v[16] = sm(13.0, 18.0, S)
    v[17] = fd.par.Gain.eval()
    v[18], v[19], v[20] = eye
    v[21], v[22], v[23] = fd.par.Camx.eval(), fd.par.Camy.eval(), fd.par.Camz.eval()
    v[24], v[25], v[26] = eye[0] * 0.4, 1.15, min(eye[2] - 2.6, 0.4)
    v[27], v[28], v[29] = 0.0, 1.15, 1.7
    v[30] = sum(1 for sl in st['slots'] if st['clock'] - sl[3] < 16.5)
    v[31] = st['run']
    tS = op('S')
    for i in range(32):
        tS[i, 0] = v[i]
    if st['dirty']:
        tt = op('touches')
        for i in range(8):
            for j in range(4):
                tt[i + 1, j] = st['slots'][i][j]
        st['dirty'] = False
    return
