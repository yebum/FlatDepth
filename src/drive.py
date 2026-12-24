# Flat Depth - show logic. Runs once per frame, writes the uniform tables S and touches.
# Coordinates (m): front wall z=0, left wall x=-1.95, right wall x=+1.95, floor y=0, entrance z=4.

HW = 1.95
DD = 4.0
ENTR = (0.0, 1.6, 3.7)

# demo visitor: (time, x, z)
KEYS = [(0, 0.0, 5.4), (5, 0.0, 5.0), (10, 0.0, 0.75), (13, 0.0, 0.75), (16, 0.0, 2.3), (27, 0.0, 2.3),
        (31, -1.2, 1.6), (35, -1.2, 1.6), (39, 1.1, 1.2), (41, 1.1, 1.2), (43, 0.3, 2.2), (52, 0.3, 2.2),
        (55, 1.45, 1.7), (62, 1.45, 1.7), (66, 0.0, 3.0), (70, 0.0, 5.4), (94, 0.0, 5.4)]
DEMO_LEN = 94.0
DEMO_EV = [(12.0, ('touch', 0.0, 1.24, 0.0)), (32.0, ('touch', -HW, 1.3, 1.6)), (33.6, ('touch', -HW, 1.8, 2.3)),
           (40.0, ('touch', HW, 1.4, 1.2)), (45.0, ('jump',)), (50.0, ('jump',))]


# Kinect-style body input: (start, end, right hand position in booth metres) while the dummy visitor touches a wall
K_TOUCH = [(12.0, 12.5, (0.0, 1.24, 0.02)), (32.0, 32.6, (-HW + 0.02, 1.3, 1.6)), (33.6, 34.2, (-HW + 0.02, 1.8, 2.3)),
           (40.0, 40.6, (HW - 0.02, 1.4, 1.2)), (56.0, 61.0, (HW - 0.02, 1.15, 1.7))]
K_JUMP = [45.0, 50.0]
K_JOINTS = ('head', 'handtip_l', 'handtip_r')


def _sin(deg):
    # sine without the math module (scripts written through the bridge cannot use it)
    x = (deg % 360.0) * 0.017453292519943295
    if x > 3.141592653589793:
        x -= 6.283185307179586
    x2 = x * x
    return x * (1 - x2 / 6 * (1 - x2 / 20 * (1 - x2 / 42 * (1 - x2 / 72 * (1 - x2 / 110 * (1 - x2 / 156))))))


def _cos(deg):
    return _sin(deg + 90.0)


def cam_to_booth(fd, c):
    # Kinect camera space (x to the sensor's left, y up, z forward) -> booth metres
    th, ps = fd.par.Sensorpitch.eval(), fd.par.Sensoryaw.eval()
    y1 = c[1] * _cos(th) + c[2] * _sin(th)
    z1 = -c[1] * _sin(th) + c[2] * _cos(th)
    return [c[0] * _cos(ps) + z1 * _sin(ps) + fd.par.Sensorx.eval(), y1 + fd.par.Sensory.eval(),
            -c[0] * _sin(ps) + z1 * _cos(ps) + fd.par.Sensorz.eval()]


def booth_to_cam(fd, w):
    th, ps = fd.par.Sensorpitch.eval(), fd.par.Sensoryaw.eval()
    x, y, z = w[0] - fd.par.Sensorx.eval(), w[1] - fd.par.Sensory.eval(), w[2] - fd.par.Sensorz.eval()
    x1 = x * _cos(ps) - z * _sin(ps)
    z1 = x * _sin(ps) + z * _cos(ps)
    return [x1, y * _cos(th) - z1 * _sin(th), y * _sin(th) + z1 * _cos(th)]


def dummy_body(T):
    # the demo visitor as a skeleton: head, both hands, in booth metres
    head, present, _ = demo(T, T)
    for j in K_JUMP:
        if j <= T <= j + 0.45:
            k = (T - j) / 0.45
            head[1] += 0.25 * 4 * k * (1 - k)
    hl = [head[0] - 0.22, 0.95, head[2]]
    hr = [head[0] + 0.22, 0.95, head[2]]
    for a, b, p in K_TOUCH:
        if a <= T <= b:
            hr = list(p)
    return {'head': head, 'handtip_l': hl, 'handtip_r': hr}, present


def rebase(st, shift):
    for k in ('osc_seen', 'osc_count_seen', 'hold'):
        if k in st:
            st[k] += shift
    st['camq'] = [(t + shift, p) for t, p in st.get('camq', [])][-8:]
    vs = st.get('vis')
    if vs and vs.get('rel_at', 0.0):
        vs['rel_at'] += shift


def clamp_head(h):
    # never let a bad sample or a prediction put the eye outside the booth area
    return [max(-3.0, min(3.0, h[0])), max(0.3, min(2.6, h[1])), max(-0.5, min(6.5, h[2]))]


def track(st, new, now):
    # keep the latest sample and a smoothed velocity, used to predict between samples
    gap = now - st['osc_seen']
    if new != st['osc_head']:
        if 0.005 < gap < 0.25:
            for i in range(3):
                v = max(-3.0, min(3.0, (new[i] - st['osc_head'][i]) / gap))
                st['osc_vel'][i] += (v - st['osc_vel'][i]) * 0.45
        elif gap >= 0.25:
            st['osc_vel'] = [0.0, 0.0, 0.0]
        st['osc_head'] = new
        st['osc_seen'] = now


def predict_head(fd, st, now, dt, ev):
    age = max(0.0, min(now - st['osc_seen'], 0.15)) + fd.par.Predict.eval()
    head = [st['osc_head'][i] + st['osc_vel'][i] * age for i in range(3)]
    # jump from head height: rise 0.15 m above the slow baseline, then come back down
    y = st['osc_head'][1]
    if not st['jarm']:
        st['ybase'] += (y - st['ybase']) * min(1.0, dt * 0.8)
        if y - st['ybase'] > 0.15:
            st['jarm'] = True
    elif y - st['ybase'] < 0.05:
        st['jarm'] = False
        ev.append(('jump',))
    return head


def _tan(deg):
    return _sin(deg) / _cos(deg)


def cam_sees(fd, w):
    # is a booth point inside the depth camera's field of view and depth range?
    c = booth_to_cam(fd, w)
    if c[2] <= 0.01:
        return False
    r = (c[0] ** 2 + c[1] ** 2 + c[2] ** 2) ** 0.5
    return (fd.par.Camnear.eval() <= r <= fd.par.Camfar.eval()
            and abs(c[0]) <= c[2] * _tan(fd.par.Camfovh.eval() * 0.5)
            and abs(c[1]) <= c[2] * _tan(fd.par.Camfovv.eval() * 0.5))


def new_vis():
    return {'pos': [0.0, 5.2], 'target': [0.0, 5.2], 'touch': None, 'held': False, 'tt': 0.0, 'hop': -1.0}


def arrow_walk(fd, st, vs, mode, now, dt):
    # arrow keys (keys_cb) walk the virtual visitor; a key held over 20 s is taken as a lost key-up and dropped
    held = st.get('keys')
    if not held:
        return mode
    for k in [k for k, t in held.items() if now - t > 20.0]:
        held.pop(k)
    ax = ('right' in held) - ('left' in held)
    az = ('down' in held) - ('up' in held)
    if not (ax or az):
        return mode
    if mode not in ('sim', 'kinect'):
        fd.par.Input = 'sim'
        mode = 'sim'
    if fd.par.Visitor.eval() != 'manual':
        vs['pos'] = [st['eye'][0], st['eye'][2]]
        fd.par.Visitor = 'manual'
    step = (2.4 if st.get('keys_shift') else 1.2) * dt / ((ax * ax + az * az) ** 0.5)
    vs['pos'] = [max(-HW + 0.3, min(HW - 0.3, vs['pos'][0] + ax * step)),
                 max(0.3, min(5.4, vs['pos'][1] + az * step))]
    vs['target'] = list(vs['pos'])
    vs['touch'] = None
    vs['held'] = False
    return mode


def visitor_body(fd, st, dt):
    # the virtual visitor: either the scripted loop or one steered from the monitor
    if fd.par.Visitor.eval() == 'auto':
        T = st['dt'] + dt * fd.par.Demospeed.eval()
        if T >= DEMO_LEN:
            T = 0.0
        st['dt'] = T
        return dummy_body(T)
    vs = st['vis']
    dx, dz = vs['target'][0] - vs['pos'][0], vs['target'][1] - vs['pos'][1]
    d = (dx * dx + dz * dz) ** 0.5
    step = 1.2 * dt
    if d > step:
        vs['pos'][0] += dx / d * step
        vs['pos'][1] += dz / d * step
    else:
        vs['pos'] = list(vs['target'])
        d = 0.0
    y = fd.par.Visitorheight.eval()
    if vs['hop'] >= 0.0:
        vs['hop'] += dt
        k = vs['hop'] / 0.45
        if k < 1.0:
            y += 0.25 * 4 * k * (1 - k)
        else:
            vs['hop'] = -1.0
    x, z = vs['pos']
    hr = [x + 0.22, 0.95, z]
    if vs.get('rel_at', 0.0) and absTime.seconds > vs['rel_at']:
        vs['held'] = False
        vs['rel_at'] = 0.0
    if vs['touch'] is not None and d < 0.05:
        hr = list(vs['touch'])
        vs['tt'] += dt
        if not vs['held'] and vs['tt'] > 0.6:
            vs['touch'] = None
    return {'head': [x, y, z], 'handtip_l': [x - 0.22, 0.95, z], 'handtip_r': hr}, z < DD


# lidar on each wall: (name, where it sits along the wall, wall point -> booth point)
def gaze(st, eye, dt):
    # where the visitor is looking (eye view on the monitor, gaze cone in the 3D view):
    # a wall they just touched, else the way they walk, else the front wall ahead of them
    tgt = [eye[0] * 0.4, 1.15, min(eye[2] - 2.6, 0.4)]
    lt = st['last_touch']
    pv = st.get('gz_prev', list(eye))
    vx, vz = (eye[0] - pv[0]) / dt, (eye[2] - pv[2]) / dt
    st['gz_prev'] = list(eye)
    wv = st.setdefault('gz_vel', [0.0, 0.0])
    wv[0] += (vx - wv[0]) * min(1.0, dt * 4.0)
    wv[1] += (vz - wv[1]) * min(1.0, dt * 4.0)
    spd = (wv[0] ** 2 + wv[1] ** 2) ** 0.5
    if st['clock'] - lt[3] < 2.0:
        tgt = [lt[0], lt[1], lt[2]]
    elif spd > 0.3 and wv[1] < 0.3 * spd:
        tgt = [eye[0] + wv[0] / spd * 2.0, 1.3, eye[2] + wv[1] / spd * 2.0]
    g = st.setdefault('gz', list(tgt))
    k = min(1.0, dt * 3.0)
    for i in range(3):
        g[i] += (tgt[i] - g[i]) * k
    # never closer than 0.5 m to the eye, so the view direction stays stable
    d = [g[i] - eye[i] for i in range(3)]
    n = (d[0] ** 2 + d[1] ** 2 + d[2] ** 2) ** 0.5
    if n < 0.5:
        return [eye[0], eye[1] - 0.2, eye[2] - 1.0] if n < 1e-4 else [eye[i] + d[i] / n * 0.5 for i in range(3)]
    return list(g)


def wall_uv(w, p):
    # distance from the wall plane, and position on the wall seen from inside (u from its left edge, v height)
    if w == 0:
        return p[2], p[0] + HW, p[1], 2 * HW
    if w == 1:
        return p[0] + HW, DD - p[2], p[1], DD
    return HW - p[0], p[2], p[1], DD


def wall_point(w, u, v):
    if w == 0:
        return [u - HW, v, 0.0]
    if w == 1:
        return [-HW, v, DD - u]
    return [HW, v, u]


def sim_sensors(fd, st, body, inside, now, dt, ev):
    # depth camera: 30 samples a second, noise, a transport delay, and nothing at all outside its view
    st['cam_acc'] = st.get('cam_acc', 0.0) + dt
    if st['cam_acc'] >= 1.0 / 30.0:
        st['cam_acc'] = min(st['cam_acc'] - 1.0 / 30.0, 1.0 / 30.0)
        st['sn'] = st.get('sn', 0) + 1
        seen = inside and cam_sees(fd, body['head'])
        st['head_seen'] = seen
        if seen:
            n = fd.par.Camnoise.eval()
            smp = [body['head'][i] + (tdu.rand(st['sn'] * 7.0 + i) - 0.5) * 2.0 * n for i in range(3)]
            st['camq'].append((now + fd.par.Camlatency.eval(), smp))
    if len(st['camq']) > 30:
        st['camq'] = st['camq'][-8:]
    while st['camq'] and st['camq'][0][0] <= now:
        track(st, st['camq'].pop(0)[1], now)
    # lidars: a hand that crosses the scan plane is measured as range and bearing from the lidar
    st['lid_acc'] = st.get('lid_acc', 0.0) + dt
    hz = max(1.0, fd.par.Lidarhz.eval())
    if st['lid_acc'] >= 1.0 / hz:
        st['lid_acc'] = min(st['lid_acc'] - 1.0 / hz, 1.0 / hz)
        st['ln'] = st.get('ln', 0) + 1
        off, lh = fd.par.Lidaroffset.eval(), fd.par.Lidarheight.eval()
        res = fd.par.Lidarres.eval() * 0.0174533
        for w in range(3):
            pts = []
            for jn in ('handtip_l', 'handtip_r'):
                dw, u, v, wlen = wall_uv(w, body[jn])
                if inside and dw < off + 0.035 and 0.0 <= u <= wlen and 0.0 <= v <= 2.75:
                    du, dv = u - wlen * 0.5, v - lh
                    r = (du * du + dv * dv) ** 0.5
                    if 0.05 <= r <= fd.par.Lidarrange.eval() and not (dv > 0 and abs(du) < dv):
                        pts.append((r, du, dv))
            pts.sort()
            keep = []
            for r, du, dv in pts:
                # a nearer hand on almost the same bearing hides this one
                if all((du * k[1] + dv * k[2]) / (r * k[0]) < 0.9986 for k in keep):
                    keep.append((r, du, dv))
            for i, (r, du, dv) in enumerate(keep):
                sd = st['ln'] * 11.0 + w * 3.0 + i
                rn = r + (tdu.rand(sd) - 0.5) * 2.0 * fd.par.Lidarnoise.eval()
                tn = (tdu.rand(sd + 0.5) - 0.5) * r * res
                u = wlen_of(w) * 0.5 + du / r * rn - dv / r * tn
                v = lh + dv / r * rn + du / r * tn
                p = wall_point(w, u, v)
                ev.append(('touch', p[0], p[1], p[2]))
                st['lidar_hit'][w] = [p[0], p[1], p[2], now]


def wlen_of(w):
    return 2 * HW if w == 0 else DD


def sm(a, b, x):
    t = (x - a) / (b - a)
    t = 0.0 if t < 0 else (1.0 if t > 1 else t)
    return t * t * (3 - 2 * t)


def init():
    return {'now': absTime.seconds, 'S': 0.0, 'run': 0, 'clock': 0.0, 'slots': [[0.0, -100.0, 100.0, -1000.0] for i in range(8)],
            'si': 0, 'dirty': True, 'inv': 0.0, 'invt': 0.0, 'flow': 0.0, 'flowv': 0.0, 'hold': -1.0, 'empty': 0.0,
            'eye': list(ENTR), 'foot': [0.0, 3.7], 'gc': [0.0, 1.24, 0.0], 'ev': [], 'dt': 0.0,
            'osc_head': list(ENTR), 'osc_seen': -100.0, 'osc_count': 0, 'osc_count_seen': -100.0,
            'last_touch': [0.0, 0.0, 0.0, -100.0],
            'osc_vel': [0.0, 0.0, 0.0], 'ybase': 1.6, 'jarm': False, 'fvel': [0.0, 0.0, 0.0],
            'gov_t': 0.0, 'gov_n': 0, 'gov_drop': 0, 'gov_good': 0.0, 'fps': 60.0,
            'vis': new_vis(), 'camq': [], 'head_seen': False, 'lidar_hit': [[0.0, 0.0, 0.0, -100.0] for i in range(3)],
            'body': None, 'drag': None}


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
        ev.append(('touch', HW, 1.15, 1.7))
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
    if dt < -0.5 or dt > 5.0:
        # TouchDesigner's clock restarted (file reopened) or jumped: move every stored time stamp with it
        rebase(st, now - st['now'] - 1.0 / 60.0)
    if st.get('osc_seen', 0.0) > now + 1.0:
        # a sample stamped in the future can only be left over from an earlier run
        st['osc_seen'] = -100.0
        st['camq'] = []
    st['now'] = now
    if dt <= 0 or dt > 0.2:
        dt = 1.0 / 60.0
    mode = fd.par.Input.eval()
    if mode == 'osc':
        # take in this frame's sensor messages now; otherwise they would only be used next frame (+16.7 ms)
        op('osc').cook(force=True)
    ev = st['ev']
    st['ev'] = []
    known = True
    tracked = True
    body = None
    inside = False
    if 'vis' not in st:
        st['vis'] = new_vis(); st['camq'] = []; st['head_seen'] = False
        st['lidar_hit'] = [[0.0, 0.0, 0.0, -100.0] for i in range(3)]
    # steering events from the monitor go to the virtual visitor
    vs = st['vis']
    mode = arrow_walk(fd, st, vs, mode, now, dt)
    rest = []
    for e in ev:
        if e[0] == 'goto':
            vs['target'] = [max(-HW + 0.3, min(HW - 0.3, e[1])), max(0.3, min(5.4, e[2]))]
            vs['touch'] = None
        elif e[0] == 'walltouch':
            x, y, z = e[1], e[2], e[3]
            if z < 0.01:
                vs['target'] = [max(-HW + 0.35, min(HW - 0.35, x)), 0.5]
                vs['touch'] = [x, y, 0.02]
            elif x < 0:
                vs['target'] = [-HW + 0.5, max(0.35, min(DD - 0.35, z))]
                vs['touch'] = [-HW + 0.02, y, z]
            else:
                vs['target'] = [HW - 0.5, max(0.35, min(DD - 0.35, z))]
                vs['touch'] = [HW - 0.02, y, z]
            vs['held'] = True
            vs['tt'] = 0.0
        elif e[0] == 'release':
            vs['held'] = False
        elif e[0] == 'hop':
            vs['hop'] = 0.0
        else:
            rest.append(e)
    ev = rest
    if mode == 'sim':
        # virtual visitor -> virtual depth camera and lidars -> the same tracking code the real sensors use
        body, inside = visitor_body(fd, st, dt)
        sim_sensors(fd, st, body, inside, now, dt, ev)
        tracked = (now - st['osc_seen']) < 3.0
        present = inside
        if tracked:
            head = predict_head(fd, st, now, dt, ev)
        else:
            head = list(ENTR)
            st['jarm'] = False
    elif mode == 'demo':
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
        if tracked:
            head = predict_head(fd, st, now, dt, ev)
        else:
            head = list(ENTR)
            st['jarm'] = False
        if st['osc_seen'] != st.get('seen_used', -1.0):
            # frames between a sensor message arriving and this code using it (0 = same frame)
            st['seen_used'] = st['osc_seen']
            st['osc_uselag'] = absTime.frame - st.get('osc_frame', absTime.frame)
    elif mode == 'kinect':
        if fd.par.Kinectsource.eval() == 'dummy':
            # dummy skeleton: same channel names as the Kinect CHOP, 30 Hz with a few mm of noise
            body, here = visitor_body(fd, st, dt)
            inside = here
            tick = int(now * 30.0)
            if tick != st.get('ktick', -1):
                st['ktick'] = tick
                kd = {'p1/id': 1.0 if here else 0.0}
                n = 0
                for jn in K_JOINTS:
                    c = booth_to_cam(fd, body[jn])
                    for a in range(3):
                        n += 1
                        kd['p1/%s:t%s' % (jn, 'xyz'[a])] = c[a] + (tdu.rand(tick * 13.0 + n) - 0.5) * 0.008
                st['kdummy'] = kd
            op('kinect_dummy').cook(force=True)
        k = op('kinect_in')
        cid = k['p1/id']
        ch = [k['p1/head:t' + a] for a in 'xyz']
        tracked = cid is not None and cid[0] != 0 and None not in ch
        present = tracked
        if tracked:
            track(st, cam_to_booth(fd, [c[0] for c in ch]), now)
            head = predict_head(fd, st, now, dt, ev)
            # a hand close to a wall counts as a touch on that wall
            td = fd.par.Touchdist.eval()
            for jn in ('handtip_l', 'handtip_r'):
                hc = [k['p1/%s:t%s' % (jn, a)] for a in 'xyz']
                if None in hc:
                    continue
                h = cam_to_booth(fd, [c[0] for c in hc])
                if 0.0 < h[1] < 2.75:
                    if h[2] < td and abs(h[0]) < HW:
                        ev.append(('touch', h[0], h[1], 0.0))
                    elif h[0] < -HW + td and 0.0 < h[2] < DD:
                        ev.append(('touch', -HW, h[1], h[2]))
                    elif h[0] > HW - td and 0.0 < h[2] < DD:
                        ev.append(('touch', HW, h[1], h[2]))
        else:
            head = list(ENTR)
            st['jarm'] = False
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
                if st['S'] > 16.0 and x > HW - 0.1 and abs(z - 1.7) < 0.3 and abs(y - 1.15) < 0.3:
                    st['hold'] = now + 0.4
                elif st['S'] > 1.0:
                    add_slot(st, x, y, z)
        elif e[0] == 'jump':
            if st['run'] == 1 and st['S'] > 15.0:
                st['invt'] = 1.0 - st['invt']
        elif e[0] == 'reset':
            if st['run'] == 1:
                st['run'] = 2
        elif e[0] == 'scene':
            # jump straight to a point of the show from the monitor
            st['S'] = e[1]
            st['run'] = 1 if e[1] > 0 else 0
            st['empty'] = 0.0
            st['invt'] = 0.0
            if e[1] <= 0:
                st['flow'] = 0.0
                st['clock'] = 0.0
                st['slots'] = [[0.0, -100.0, 100.0, -1000.0] for i in range(8)]
                st['last_touch'] = [0.0, 0.0, 0.0, -100.0]
                st['dirty'] = True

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
        if fd.par.Autoreset.eval() and st['empty'] >= fd.par.Emptysec.eval():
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

    head = clamp_head(head)
    for i in range(3):
        if not (-50.0 < st['eye'][i] < 50.0):
            st['eye'] = list(head)
            st['foot'] = [head[0], head[2]]
            break
    # speed-adaptive smoothing: steady when still, almost no lag when moving
    mc = fd.par.Smooth.eval()
    sp = 0.0
    for i in range(3):
        v0 = (head[i] - st['eye'][i]) / dt
        st['fvel'][i] += (v0 - st['fvel'][i]) * min(1.0, dt * 6.0)
        sp += st['fvel'][i] ** 2
    cut = mc + fd.par.Smoothbeta.eval() * sp ** 0.5
    k = 1.0 / (1.0 + 1.0 / (6.2832 * cut * dt))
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
    v[3] = -40.0 + max(0.0, S - 6.2) * 6.2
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
    vy, vp, vd = fd.par.Viewyaw.eval(), fd.par.Viewpitch.eval(), fd.par.Viewdist.eval()
    v[21], v[22], v[23] = vd * _cos(vp) * _sin(vy), 1.2 + vd * _sin(vp), 2.0 + vd * _cos(vp) * _cos(vy)
    v[24], v[25], v[26] = gaze(st, eye, dt)
    v[27], v[28], v[29] = 0.0, 1.2, 2.0
    # 30 = number of live touches, 31 = which faces they are on (1 left, 2 right, 4 front)
    v[30] = sum(1 for sl in st['slots'] if st['clock'] - sl[3] < 16.5)
    fl = 0
    for sl in st['slots']:
        if st['clock'] - sl[3] < 16.5:
            if sl[0] < -HW + 0.06:
                fl |= 1
            elif sl[0] > HW - 0.06:
                fl |= 2
            if sl[2] < 0.06:
                fl |= 4
    v[31] = fl
    # values for the 3D drawing view: sensors, the visitor's body, lidar hits
    if body is None:
        body = {'head': list(eye), 'handtip_l': [eye[0] - 0.22, 0.95, eye[2]], 'handtip_r': [eye[0] + 0.22, 0.95, eye[2]]}
        inside = present
    q = [0.0] * 48
    q[0] = 1.0 if fd.par.Viewortho.eval() else 0.0
    q[1] = vd * 0.36
    q[2] = fd.par.Viewcontent.eval()
    q[4], q[5], q[6] = fd.par.Sensorx.eval(), fd.par.Sensory.eval(), fd.par.Sensorz.eval()
    q[7], q[8] = fd.par.Sensoryaw.eval(), fd.par.Sensorpitch.eval()
    q[9], q[10], q[11], q[12] = fd.par.Camfovh.eval(), fd.par.Camfovv.eval(), fd.par.Camnear.eval(), fd.par.Camfar.eval()
    q[13] = 1.0 if (st['head_seen'] if mode == 'sim' else tracked) else 0.0
    q[14] = 1.0 if mode in ('sim', 'kinect', 'osc') else 0.0
    q[15], q[16] = fd.par.Lidarheight.eval(), fd.par.Lidaroffset.eval()
    q[17] = 1.0 if mode in ('sim', 'osc') else 0.0
    q[18], q[19], q[20] = body['head']
    q[21], q[22], q[23] = body['handtip_l']
    q[24], q[25], q[26] = body['handtip_r']
    q[27] = 1.0 if (inside or body['head'][2] < 5.6) else 0.0
    for w in range(3):
        hx = st['lidar_hit'][w]
        q[28 + w * 4], q[29 + w * 4], q[30 + w * 4] = hx[0], hx[1], hx[2]
        q[31 + w * 4] = 1.0 if now - hx[3] < 0.25 else 0.0
    st['q'] = q
    # resolution governor: steps Rscale down when frames are being dropped, back up when stable
    st['gov_t'] += dt
    st['gov_n'] += 1
    if dt > 0.025:
        st['gov_drop'] += 1
    if st['gov_t'] >= 2.0:
        st['fps'] = st['gov_n'] / st['gov_t']
        ratio = st['gov_drop'] / float(st['gov_n'])
        if fd.par.Autores.eval():
            rs = fd.par.Rscale.eval()
            if ratio > 0.08:
                # two bad windows in a row, so a single hitch does not lower the resolution
                st['gov_bad'] = st.get('gov_bad', 0) + 1
                st['gov_good'] = 0.0
                if st['gov_bad'] >= 2 and rs > fd.par.Minres.eval() + 0.001:
                    fd.par.Rscale = max(fd.par.Minres.eval(), round(rs - 0.1, 2))
                    st['gov_bad'] = 0
            elif ratio < 0.01:
                st['gov_bad'] = 0
                st['gov_good'] += st['gov_t']
                if st['gov_good'] >= 30.0 and rs < 0.999:
                    fd.par.Rscale = min(1.0, round(rs + 0.1, 2))
                    st['gov_good'] = 0.0
            else:
                st['gov_good'] = 0.0
        st['gov_t'] = 0.0; st['gov_n'] = 0; st['gov_drop'] = 0
    # status lines for the operator monitor, four times a second
    st['stat_t'] = st.get('stat_t', 0.0) + dt
    if st['stat_t'] >= 0.25:
        st['stat_t'] = 0.0
        state = ('대기', '진행 중', '초기화 중')[st['run']]
        stage = '방' if st['run'] == 0 or S < 0.5 else ('격자' if S < 7.5 else ('초록' if S < 15.0 else '인터랙션'))
        src = {'sim': '가상 센서', 'osc': '실제 센서', 'kinect': 'Kinect', 'demo': '데모', 'manual': '수동'}[mode]
        if mode == 'osc':
            ppl = str(st['osc_count']) if known else '?'
        else:
            ppl = '1' if present else '0'
        cam = ('보임' if q[13] > 0.5 else '안 보임') if mode in ('sim', 'kinect', 'osc') else '-'
        lh = ' '.join(n for n, w in (('정면', 0), ('왼쪽', 1), ('오른쪽', 2)) if q[31 + w * 4] > 0.5) or '-'
        ts = op('status')
        rows = ['%s  |  %s' % (state, stage),
                '%.0f fps' % st['fps'],
                '',
                '입력  %s' % src,
                '사람  %s' % ppl,
                '머리  %s' % cam,
                '손  %s' % lh,
                '',
                '화살표, 바닥 클릭  이동',
                '벽 클릭  터치']
        for i0 in range(ts.numRows):
            ts[i0, 0] = rows[i0] if i0 < len(rows) else ''
        # which monitor buttons are lit
        tb = op('buttons')
        sc = 'sc0' if stage == '방' else ('sc1' if stage == '격자' else ('sc3' if stage == '초록' else 'sc4'))
        on = {sc: True, 'in_' + mode: True, 'test': bool(fd.par.Testpattern.eval()), 'v_top': bool(fd.par.Viewortho.eval())}
        for r0 in range(1, tb.numRows):
            tb[r0, 'on'] = 1 if on.get(tb[r0, 'id'].val, False) else 0
    # hand the values to the shaders in one go (uniforms_cb reads these; no table cells are written)
    st['v'] = v
    op('u_S').cook(force=True)
    op('u_V').cook(force=True)
    if st['dirty']:
        st['tch'] = [[st['slots'][i][j] for i in range(8)] for j in range(4)]
        op('u_T').cook(force=True)
        st['dirty'] = False
    return
