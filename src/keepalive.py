# Flat Depth - turn Active on to cook the two Spout outputs every frame even with no receiver (load tests).

def onFrameStart(frame):
    op('walls_strip').cook(force=True)
    op('floor_out').cook(force=True)
    return
