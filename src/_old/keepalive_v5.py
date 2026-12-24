# Flat Depth - turn Active on to cook the outputs every frame without a receiver or window (fps tests).

def onFrameStart(frame):
    fd = parent()
    if fd.par.Outputmode.eval() == 'madmapper':
        names = ('walls_strip', 'floor_out')
    elif fd.par.Windowmode.eval() == 'span':
        names = ('out_all',)
    else:
        names = ('out1', 'out2', 'out3', 'out4')
    for n in names:
        op(n).cook(force=True)
    return
