# Flat Depth - mouse on the operator monitor: one row of buttons, click the floor to walk the virtual visitor,
# click a wall to touch it, drag the 3D view to turn it.
# The rectangles must match monitor_frag (1920 x 1080 pixels, origin bottom-left).

HW = 1.95
DD = 4.0
SCENES = {'sc0': 0.0, 'sc1': 2.0, 'sc3': 9.0, 'sc4': 20.0}
STRIP = (20, 636, 1880, 424)
FLOOR = (20, 106, 500, 513)
VIEW = (536, 106, 560, 513)
BTN_Y0, BTN_Y1 = 20, 76


def hit(px, py, r):
    return r[0] <= px <= r[0] + r[2] and r[1] <= py <= r[1] + r[3]


def steer(fd, st):
    # moving the visitor by hand needs the virtual sensors and the steered visitor
    if fd.par.Input.eval() not in ('sim', 'kinect'):
        fd.par.Input = 'sim'
    if fd.par.Visitor.eval() != 'manual':
        st['vis']['pos'] = [st['eye'][0], st['eye'][2]]
        st['vis']['target'] = list(st['vis']['pos'])
        fd.par.Visitor = 'manual'


def press(fd, st, b):
    ev = st['ev']
    sensors = fd.par.Input.eval() in ('sim', 'kinect')
    if b in SCENES:
        ev.append(('scene', SCENES[b]))
    elif b in ('tf', 'tl'):
        z = max(0.4, min(3.6, st['eye'][2]))
        pt = (0.0, 1.24, 0.0) if b == 'tf' else (-HW, 1.3, z)
        if sensors:
            steer(fd, st)
            ev.append(('walltouch', pt[0], pt[1], pt[2]))
            ev.append(('release',))
        else:
            ev.append(('touch', pt[0], pt[1], pt[2]))
    elif b == 'jump':
        if sensors:
            steer(fd, st)
            ev.append(('hop',))
        else:
            ev.append(('jump',))
    elif b == 'in_sim':
        # virtual sensors with the scripted visitor walking its loop
        fd.par.Input = 'sim'
        fd.par.Visitor = 'auto'
    elif b == 'in_osc':
        fd.par.Input = 'osc'
    elif b == 'v_top':
        if fd.par.Viewortho.eval():
            fd.par.Viewortho = False; fd.par.Viewyaw = 35; fd.par.Viewpitch = 28; fd.par.Viewdist = 9.5
        else:
            fd.par.Viewortho = True; fd.par.Viewyaw = 0; fd.par.Viewpitch = 89.5; fd.par.Viewdist = 6.3
    elif b == 'test':
        fd.par.Testpattern = not fd.par.Testpattern.eval()


def onOffToOn(panelValue):
    fd = parent()
    st = fd.fetch('st', None)
    if st is None:
        return
    c = op('MONITOR')
    px, py = c.panel.u.val * 1920.0, c.panel.v.val * 1080.0
    st['drag'] = None
    if BTN_Y0 <= py <= BTN_Y1:
        tb = op('buttons')
        for r in range(1, tb.numRows):
            if tb[r, 'id'].val and float(tb[r, 'x0']) <= px <= float(tb[r, 'x1']):
                press(fd, st, tb[r, 'id'].val)
                return
        return
    if hit(px, py, STRIP):
        xm = (px - STRIP[0]) / STRIP[2] * (2 * DD + 2 * HW)
        y = (py - STRIP[1]) / STRIP[3] * 2.75
        steer(fd, st)
        if xm < DD:
            st['ev'].append(('walltouch', -HW, y, DD - xm))
        elif xm < DD + 2 * HW:
            st['ev'].append(('walltouch', xm - DD - HW, y, 0.0))
        else:
            st['ev'].append(('walltouch', HW, y, xm - DD - 2 * HW))
        st['drag'] = 'touch'
    elif hit(px, py, FLOOR):
        steer(fd, st)
        st['ev'].append(('goto', -HW + (px - FLOOR[0]) / FLOOR[2] * 2 * HW, DD * (1.0 - (py - FLOOR[1]) / FLOOR[3])))
    elif hit(px, py, VIEW):
        st['drag'] = 'orbit'
        st['drag_uv'] = [c.panel.u.val, c.panel.v.val]
    return


def whileOn(panelValue):
    fd = parent()
    st = fd.fetch('st', None)
    if st is None or st.get('drag') != 'orbit':
        return
    c = op('MONITOR')
    u, v = c.panel.u.val, c.panel.v.val
    du, dv = u - st['drag_uv'][0], v - st['drag_uv'][1]
    st['drag_uv'] = [u, v]
    fd.par.Viewyaw = fd.par.Viewyaw.eval() - du * 260.0
    fd.par.Viewpitch = max(-5.0, min(89.5, fd.par.Viewpitch.eval() - dv * 150.0))
    return


def onOnToOff(panelValue):
    st = parent().fetch('st', None)
    if st is None:
        return
    if st.get('drag') == 'touch':
        st['ev'].append(('release',))
    st['drag'] = None
    return
