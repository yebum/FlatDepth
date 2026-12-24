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


# Kinect-style body input: (start, end, right hand position in booth metres) while the dummy visitor touches a wall
K_TOUCH = [(12.0, 12.5, (0.0, 1.24, 0.02)), (32.0, 32.6, (-HW + 0.02, 1.3, 1.6)), (33.6, 34.2, (-HW + 0.02, 1.8, 2.3)),
           (40.0, 40.6, (HW - 0.02, 1.4, 1.2)), (56.0, 61.0, (HW - 0.02, 1.3, 2.6))]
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
    age = min(now - st['osc_seen'], 0.15) + fd.par.Predict.eval()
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
            'gov_t': 0.0, 'gov_n': 0, 'gov_drop': 0, 'gov_good': 0.0, 'fps': 60.0}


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
        if tracked:
            head = predict_head(fd, st, now, dt, ev)
        else:
            head = list(ENTR)
            st['jarm'] = False
    elif mode == 'kinect':
        if fd.par.Kinectsource.eval() == 'dummy':
            # dummy skeleton: same channel names as the Kinect CHOP, 30 Hz with a few mm of noise
            T = st['dt'] + dt * fd.par.Demospeed.eval()
            if T >= DEMO_LEN:
                T = 0.0
            st['dt'] = T
            tick = int(T * 30.0)
            if tick != st.get('ktick', -1):
                st['ktick'] = tick
                body, here = dummy_body(T)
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

    # speed-adaptive smoothing: steady when still, almost no lag when moving
    mc = fd.par.Smooth.eval()
    sp = 0.0
    for i in range(3):
        v0 = (head[i] - st['eye'][i]) / dt
        st['fvel'][i] += (v0 - st['fvel'][i]) * min(1.0, dt * 6.0)
        sp += st['fvel'][i] ** 2
    cut = mc + 5.0 * sp ** 0.5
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
        state = ('대기 (방)', '진행 중', '초기화 중')[st['run']]
        if mode == 'kinect':
            trk = ('Kinect 더미' if fd.par.Kinectsource.eval() == 'dummy' else 'Kinect 실제') + (' 추적 중' if tracked else ' 사람 없음, 입구 고정 시점')
            ppl = '1' if present else '0'
        elif mode == 'osc':
            trk = '센서 추적 중' if tracked else '추적 끊김, 입구 고정 시점'
            ppl = str(st['osc_count']) if known else '알 수 없음'
        else:
            trk = '데모 관람객' if mode == 'demo' else '수동'
            ppl = '1' if present else '0'
        ts = op('status')
        ts[0, 0] = '%s   쇼 시계 %.1f s   |   %.0f fps   |   해상도 배율 %.1f' % (state, S, st['fps'], fd.par.Rscale.eval())
        ts[1, 0] = '입력: %s   |   사람 %s   |   눈 위치 (%.2f, %.2f, %.2f)   |   터치 %d   |   지형 반전 %s' % (
            trk, ppl, eye[0], eye[1], eye[2], int(v[30]), '켜짐' if st['invt'] > 0.5 else '꺼짐')
        ts[2, 0] = '위: 벽 영상 (왼쪽 | 정면 | 오른쪽)      아래: 바닥, 체험자 시점, 옆에서 본 모습'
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
