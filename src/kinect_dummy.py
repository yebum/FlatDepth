# Flat Depth - dummy skeleton with the same channel names as the Kinect CHOP.
# The values are made by the drive DAT (demo visitor moved into the sensor's camera space).

def onCook(scriptOp):
    scriptOp.clear()
    st = parent().fetch('st', None)
    kd = st.get('kdummy', None) if st is not None else None
    if kd is None:
        return
    scriptOp.numSamples = 1
    for name in kd:
        scriptOp.appendChan(name)[0] = kd[name]
    return
