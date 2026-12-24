# Flat Depth - sensor input over OSC (port 7400). Units are metres.
#   /fd/head  x y z      head of the tracked visitor (depth camera), booth coordinates
#   /fd/count n          number of people inside the booth (send at least once a second)
#   /fd/touch face u v   hand near a wall (lidar). face 0 front, 1 left, 2 right.
#                        u = metres from the left edge of that wall seen from inside, v = height
#   /fd/jump             the tracked visitor landed from a jump
#   /fd/reset            operator reset

def onReceiveOSC(dat, rowIndex, message, byteData, timeStamp, address, args, peer):
    st = parent().fetch('st', None)
    if st is None:
        return
    if address == '/fd/head' and len(args) >= 3:
        mod('drive').track(st, [float(args[0]), float(args[1]), float(args[2])], absTime.seconds)
        st['osc_frame'] = absTime.frame
    elif address == '/fd/count' and len(args) >= 1:
        st['osc_count'] = int(args[0])
        st['osc_count_seen'] = absTime.seconds
    elif address == '/fd/touch' and len(args) >= 3:
        face, u, v = int(args[0]), float(args[1]), float(args[2])
        if face == 0:
            st['ev'].append(('touch', u - 1.95, v, 0.0))
        elif face == 1:
            st['ev'].append(('touch', -1.95, v, 4.0 - u))
        else:
            st['ev'].append(('touch', 1.95, v, u))
    elif address == '/fd/jump':
        st['ev'].append(('jump',))
    elif address == '/fd/reset':
        st['ev'].append(('reset',))
    return
