# Flat Depth - buttons on the FLATDEPTH component.
# Test buttons push the same events the sensors send; the monitor buttons open and close the operator window.

def onPulse(par):
    n = par.name
    if n == 'Openmonitor':
        op('win_monitor').par.winopen.pulse()
        return
    if n == 'Closemonitor':
        op('win_monitor').par.winclose.pulse()
        return
    st = parent().fetch('st', None)
    if st is None:
        return
    eye = st['eye']
    if n == 'Touchfront':
        st['ev'].append(('touch', 0.0, 1.24, 0.0))
    elif n == 'Touchleft':
        st['ev'].append(('touch', -1.95, 1.3, max(0.3, min(3.7, eye[2]))))
    elif n == 'Touchright':
        st['ev'].append(('touch', 1.95, 1.3, max(0.3, min(3.7, eye[2]))))
    elif n == 'Jump':
        st['ev'].append(('jump',))
    elif n == 'Reset':
        st['ev'].append(('reset',))
    return


def onValueChange(par, prev):
    return
