# Flat Depth - Script CHOPs that hand the drive DAT's values to the shaders without going through tables.
# u_S: 1 channel x 32 samples (uS), u_V: 1 channel x 48 samples (uV), u_T: channels x y z w x 8 samples (uTouch).

def onCook(scriptOp):
    st = parent().fetch('st', None)
    n = scriptOp.name
    if st is None:
        return
    if n == 'u_S':
        vals = st.get('v')
        if vals is None:
            return
        scriptOp.clear()
        scriptOp.numSamples = 32
        scriptOp.appendChan('v').vals = vals
    elif n == 'u_V':
        vals = st.get('q')
        if vals is None:
            return
        scriptOp.clear()
        scriptOp.numSamples = 48
        scriptOp.appendChan('q').vals = vals
    else:
        t = st.get('tch')
        if t is None:
            t = [[s[j] for s in st['slots']] for j in range(4)]
        scriptOp.clear()
        scriptOp.numSamples = 8
        for j, nm in enumerate(('x', 'y', 'z', 'w')):
            scriptOp.appendChan(nm).vals = t[j]
    return
