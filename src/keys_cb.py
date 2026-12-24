# Flat Depth - arrow keys walk the virtual visitor (drive reads st['keys'] every frame).
# up = toward the front wall, down = back to the entrance, left / right = sideways, Shift = walk faster.

ARROWS = {'up': 'up', 'down': 'down', 'left': 'left', 'right': 'right',
          'arrowup': 'up', 'arrowdown': 'down', 'arrowleft': 'left', 'arrowright': 'right'}


def onKey(dat, keyInfo):
    st = parent().fetch('st', None)
    if st is None:
        return
    k = ARROWS.get(str(keyInfo.key).lower()) or ARROWS.get(str(keyInfo.webCode).lower())
    held = st.setdefault('keys', {})
    st['keys_shift'] = bool(keyInfo.shift)
    if k is None:
        return
    if keyInfo.state:
        held[k] = absTime.seconds
    else:
        held.pop(k, None)
    return


def onShortcut(dat, shortcutName, time):
    return
