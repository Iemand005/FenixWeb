mergeInto(LibraryManager.library, {
  FE_WebXR_Js_CheckSupport: function() {
    var m = typeof Module !== 'undefined' ? Module : this;
    function log() { if (typeof console !== 'undefined' && console.log) console.log.apply(console, ['[FenixWebXR]'].concat([].slice.call(arguments))); }
    function warn() { if (typeof console !== 'undefined' && console.warn) console.warn.apply(console, ['[FenixWebXR]'].concat([].slice.call(arguments))); }
    log('CheckSupport: start', {
      hasNavigator: typeof navigator !== 'undefined',
      hasXR: typeof navigator !== 'undefined' && !!navigator['xr'],
      isSecureContext: typeof window !== 'undefined' ? window.isSecureContext : undefined,
      origin: typeof location !== 'undefined' ? location.origin : undefined,
      protocol: typeof location !== 'undefined' ? location.protocol : undefined,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined
    });
    if (typeof navigator === 'undefined' || !navigator['xr']) {
      warn('CheckSupport: navigator.xr unavailable');
      if (typeof m["_FE_WebXR_OnSupportResult"] === 'function') m["_FE_WebXR_OnSupportResult"](0);
      return;
    }
    navigator['xr']['isSessionSupported']('immersive-vr').then(function(supported) {
      log('CheckSupport: immersive-vr supported =', supported);
      if (typeof m["_FE_WebXR_OnSupportResult"] === 'function') m["_FE_WebXR_OnSupportResult"](supported ? 1 : 0);
    }).catch(function(err) {
      warn('CheckSupport: isSessionSupported failed', err);
      if (typeof m["_FE_WebXR_OnSupportResult"] === 'function') m["_FE_WebXR_OnSupportResult"](0);
    });
  },

  FE_WebXR_Js_RequestSession: function() {
    var m = typeof Module !== 'undefined' ? Module : this;
    function notify(name, detail) {
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
        window.dispatchEvent(new CustomEvent(name, { detail: detail }));
      }
    }
    function log() { if (typeof console !== 'undefined' && console.log) console.log.apply(console, ['[FenixWebXR]'].concat([].slice.call(arguments))); }
    function warn() { if (typeof console !== 'undefined' && console.warn) console.warn.apply(console, ['[FenixWebXR]'].concat([].slice.call(arguments))); }
    function err() { if (typeof console !== 'undefined' && console.error) console.error.apply(console, ['[FenixWebXR]'].concat([].slice.call(arguments))); }

    var state = m["__feWebXR"] || {};
    m["__feWebXR"] = state;

    function fail(detail, error) {
      state.requesting = false;
      err('RequestSession failed:', detail, error || '');
      if (error && error.name) err('Error name:', error.name, 'message:', error.message, 'stack:', error.stack);
      notify('fenix-webxr-error', detail);
      if (typeof m["_FE_WebXR_OnSessionEnd"] === 'function') m["_FE_WebXR_OnSessionEnd"]();
    }

    log('RequestSession: start', {
      hasNavigator: typeof navigator !== 'undefined',
      hasXR: typeof navigator !== 'undefined' && !!navigator['xr'],
      isSecureContext: typeof window !== 'undefined' ? window.isSecureContext : undefined,
      origin: typeof location !== 'undefined' ? location.origin : undefined,
      protocol: typeof location !== 'undefined' ? location.protocol : undefined,
      visibilityState: typeof document !== 'undefined' ? document.visibilityState : undefined,
      hasFocus: typeof document !== 'undefined' && document.hasFocus ? document.hasFocus() : undefined,
      hasModule: typeof Module !== 'undefined',
      moduleKeys: m ? Object.keys(m).filter(function(k){ return /webgl|canvas|ctx|xr|GL/i.test(k); }).slice(0, 30) : []
    });

    if (typeof navigator === 'undefined') {
      fail('WebXR unavailable: navigator is undefined (non-browser context).');
      return;
    }
    var xr = navigator['xr'];
    if (!xr) {
      var reason = 'navigator.xr is missing';
      if (typeof window !== 'undefined' && window.isSecureContext === false) reason += '; page is not a secure context';
      if (typeof location !== 'undefined') reason += '; origin=' + location.origin;
      fail('WebXR unavailable: ' + reason + '.');
      return;
    }
    log('RequestSession: navigator.xr present', { xrType: typeof xr, hasRequestSession: typeof xr['requestSession'] });

    if (state.session || state.requesting) {
      warn('RequestSession: already active/starting', { hasSession: !!state.session, requesting: !!state.requesting });
      notify('fenix-webxr-error', 'A VR session is already active or starting.');
      return;
    }

    var canvas = m["canvas"] || (typeof document !== 'undefined' ? document.getElementById('canvas') : null);
    var candidates = [];
    function addCandidate(name, value) {
      if (!value) return;
      for (var i = 0; i < candidates.length; ++i) if (candidates[i].value === value) return;
      candidates.push({ name: name, value: value });
    }
    addCandidate('state.gl', state.gl);
    addCandidate('Module.ctx', m['ctx']);
    addCandidate('Module.preinitializedWebGLContext', m['preinitializedWebGLContext']);
    if (typeof GL !== 'undefined' && GL.currentContext && GL.currentContext['GLctx']) addCandidate('GL.currentContext.GLctx', GL.currentContext['GLctx']);
    if (canvas) {
      addCandidate('canvas.getContext(webgl2)', canvas.getContext('webgl2'));
      addCandidate('canvas.getContext(webgl)', canvas.getContext('webgl'));
    }
    var gl = null;
    var glSource = null;
    for (var ci = 0; ci < candidates.length; ++ci) {
      var cnd = candidates[ci];
      var hasMake = !!(cnd.value && typeof cnd.value['makeXRCompatible'] === 'function');
      log('RequestSession: GL candidate', { name: cnd.name, hasMakeXRCompatible: hasMake, ctor: cnd.value && cnd.value.constructor ? cnd.value.constructor.name : undefined });
      if (!gl) { gl = cnd.value; glSource = cnd.name; }
      if (!glSource || (hasMake && !(gl && typeof gl['makeXRCompatible'] === 'function'))) { gl = cnd.value; glSource = cnd.name; }
    }
    // Prefer any candidate that actually supports makeXRCompatible.
    for (var cj = 0; cj < candidates.length; ++cj) {
      if (candidates[cj].value && typeof candidates[cj].value['makeXRCompatible'] === 'function') { gl = candidates[cj].value; glSource = candidates[cj].name; break; }
    }
    log('RequestSession: context selected', {
      hasCanvas: !!canvas,
      canvasId: canvas && canvas.id,
      candidateCount: candidates.length,
      selected: glSource,
      glFound: !!gl,
      hasMakeXRCompatible: !!(gl && gl['makeXRCompatible']),
      glConstructor: gl && gl.constructor ? gl.constructor.name : undefined
    });
    if (!gl) {
      fail('WebXR unavailable: no WebGL context found (checked Module.ctx/preinitializedWebGLContext/GL.currentContext/canvas).');
      return;
    }
    var makeXRCompatible = gl['makeXRCompatible'];
    if (typeof makeXRCompatible !== 'function') {
      fail('WebXR unavailable: selected WebGL context does not expose makeXRCompatible().');
      return;
    }
    state.gl = gl;
    state.prevButtons = 0;
    state.prevGrip = 0;
    state.requesting = true;

    // NOTE: do not request 'layers' when using XRWebGLLayer/baseLayer.
    // baseLayer (XRWebGLLayer) and renderState.layers (XRCompositionLayer) are mutually exclusive.
    var sessionInit = { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] };
    log('RequestSession: calling xr.requestSession(immersive-vr)', sessionInit);
    xr['requestSession']('immersive-vr', sessionInit).then(function(session) {
      log('RequestSession: session created', {
        hasSession: !!session,
        visibilityState: session ? session['visibilityState'] : undefined,
        inputSources: session && session['inputSources'] ? session['inputSources'].length : undefined
      });
      state.session = session;
      log('RequestSession: calling gl.makeXRCompatible()');
      return Promise.resolve(makeXRCompatible.call(gl)).then(function() {
        log('RequestSession: makeXRCompatible resolved');
        return { session: session, gl: gl };
      }, function(makeXRError) {
        warn('RequestSession: makeXRCompatible failed', makeXRError);
        throw makeXRError;
      });
    }).then(function(result) {
      var session = result.session;
      var gl = result.gl;
      state.gl = gl;
      log('RequestSession: creating XRWebGLLayer');
      var layer = new (window["XRWebGLLayer"])(session, gl, { alpha: true, depth: true, stencil: false });
      session['updateRenderState']({ baseLayer: layer });
      state.layer = layer;
      log('RequestSession: base layer set', { framebufferWidth: layer.framebufferWidth, framebufferHeight: layer.framebufferHeight });

      state.leftSqueeze = false;
      state.rightSqueeze = false;
      state.leftSelect = false;
      state.rightSelect = false;
      function setSourceFlag(source, prop, value) {
        if (!source) return;
        var hand = source['handedness'];
        if (hand === 'left') state['left' + prop] = !!value;
        else if (hand === 'right') state['right' + prop] = !!value;
        else {
          // If handedness is unknown, remember so frame loop can still use it.
          state['unknown' + prop] = !!value;
          state['unknown' + prop + 'Source'] = source;
        }
      }

      session['addEventListener']('end', function() {
        log('Session event: end');
        state.session = null;
        state.requesting = false;
        state.layer = null;
        state.refSpace = null;
        state.leftSource = null;
        state.rightSource = null;
        state.leftSqueeze = false;
        state.rightSqueeze = false;
        state.leftSelect = false;
        state.rightSelect = false;
        state.unknownSqueeze = false;
        state.unknownSelect = false;
        if (state.gl) state.gl['bindFramebuffer'](state.gl.FRAMEBUFFER, null);
        if (typeof m["_FE_WebXR_OnSessionEnd"] === 'function') m["_FE_WebXR_OnSessionEnd"]();
        if (typeof m["_FE_WebXR_ResumeLoop"] === 'function') m["_FE_WebXR_ResumeLoop"]();
        notify('fenix-webxr-session-end');
      });
      session['addEventListener']('inputsourceschange', function(ev) {
        log('Session event: inputsourceschange', { added: ev.added ? ev.added.length : 0, removed: ev.removed ? ev.removed.length : 0 });
      });
      session['addEventListener']('visibilitychange', function() {
        log('Session event: visibilitychange', { visibilityState: session['visibilityState'] });
      });
      // Fallback for runtimes/emulators that fire XR input events but do not
      // expose reliable gamepad button state (or use unexpected mappings).
      session['addEventListener']('squeezestart', function(ev) {
        log('Session event: squeezestart', { handedness: ev.inputSource && ev.inputSource.handedness, targetRayMode: ev.inputSource && ev.inputSource.targetRayMode });
        setSourceFlag(ev.inputSource, 'Squeeze', true);
      });
      session['addEventListener']('squeezeend', function(ev) {
        log('Session event: squeezeend', { handedness: ev.inputSource && ev.inputSource.handedness });
        setSourceFlag(ev.inputSource, 'Squeeze', false);
      });
      session['addEventListener']('selectstart', function(ev) {
        log('Session event: selectstart', { handedness: ev.inputSource && ev.inputSource.handedness, targetRayMode: ev.inputSource && ev.inputSource.targetRayMode });
        setSourceFlag(ev.inputSource, 'Select', true);
      });
      session['addEventListener']('selectend', function(ev) {
        log('Session event: selectend', { handedness: ev.inputSource && ev.inputSource.handedness });
        setSourceFlag(ev.inputSource, 'Select', false);
      });

      log('RequestSession: requesting reference space local-floor');
      return session['requestReferenceSpace']('local-floor').catch(function(refErr) {
        warn('RequestSession: local-floor failed, falling back to local', refErr);
        return session['requestReferenceSpace']('local');
      }).then(function(refSpace) {
        state.refSpace = refSpace;
        log('RequestSession: reference space acquired');
        state.onFrame = function(time, frame) {
          if (!state.session) return;
          state.session['requestAnimationFrame'](state.onFrame);

          var pose = frame['getViewerPose'](refSpace);
          if (!pose || !state.layer) return;

          var views = pose.views;
          // 104 floats: existing packet. +2 floats: left/right analog grip values.
          var needed = 106;
          if (!state.framePtr || state.frameCapacity < needed) {
            if (state.framePtr && typeof m["_free"] === 'function') m["_free"](state.framePtr);
            state.framePtr = typeof m["_malloc"] === 'function' ? m["_malloc"](needed * 4) : 0;
            state.frameCapacity = state.framePtr ? needed : 0;
          }
          if (!state.framePtr) return;

          var f = new Float32Array(needed);
          f[0] = views.length;
          f[1] = state.layer['framebufferWidth'];
          f[2] = state.layer['framebufferHeight'];

          f[3] = pose['transform'].position.x;
          f[4] = pose['transform'].position.y;
          f[5] = pose['transform'].position.z;
          f[6] = pose['transform'].orientation.x;
          f[7] = pose['transform'].orientation.y;
          f[8] = pose['transform'].orientation.z;
          f[9] = pose['transform'].orientation.w;

          function writeView(base, view) {
            var t = view['transform'];
            var p = view['projectionMatrix'];
            f[base] = t.position.x;
            f[base + 1] = t.position.y;
            f[base + 2] = t.position.z;
            f[base + 3] = t.orientation.x;
            f[base + 4] = t.orientation.y;
            f[base + 5] = t.orientation.z;
            f[base + 6] = t.orientation.w;
            for (var matrixIndex = 0; matrixIndex < 16; ++matrixIndex)
              f[base + 7 + matrixIndex] = p[matrixIndex];
          }

          writeView(10, views[0]);
          if (views.length > 1) writeView(33, views[1]);

          state.leftSource = null;
          state.rightSource = null;
          var left = null;
          var right = null;
          var i;
          for (i = 0; i < session['inputSources'].length; ++i) {
            var source = session['inputSources'][i];
            if (source['handedness'] === 'left') left = source;
            if (source['handedness'] === 'right') right = source;
          }
          state.leftSource = left;
          state.rightSource = right;

          function writePose(base, xrPose) {
            if (!xrPose) return;
            f[base] = xrPose.transform['position'].x;
            f[base + 1] = xrPose.transform['position'].y;
            f[base + 2] = xrPose.transform['position'].z;
            f[base + 3] = xrPose.transform['orientation'].x;
            f[base + 4] = xrPose.transform['orientation'].y;
            f[base + 5] = xrPose.transform['orientation'].z;
            f[base + 6] = xrPose.transform['orientation'].w;
          }

          var leftGrip = left && left.gripSpace ? frame['getPose'](left.gripSpace, refSpace) : null;
          var leftAim = left ? frame['getPose'](left.targetRaySpace, refSpace) : null;
          var rightGrip = right && right.gripSpace ? frame['getPose'](right.gripSpace, refSpace) : null;
          var rightAim = right ? frame['getPose'](right.targetRaySpace, refSpace) : null;

          writePose(56, leftGrip);
          f[63] = leftGrip ? 1 : 0;
          writePose(64, leftAim);
          f[71] = leftAim ? 1 : 0;
          writePose(72, rightGrip);
          f[79] = rightGrip ? 1 : 0;
          writePose(80, rightAim);
          f[87] = rightAim ? 1 : 0;

          function axes(source) {
            var a = source && source['gamepad'] ? source['gamepad'].axes : null;
            if (!a || a.length < 2) return [0, 0];
            var x = a.length >= 4 ? a[2] : a[0];
            var y = a.length >= 4 ? a[3] : a[1];
            return [x || 0, y || 0];
          }

          var lm = axes(left);
          var rm = axes(right);
          f[88] = lm[0];
          f[89] = lm[1];
          f[90] = rm[0];
          f[91] = rm[1];

          function pressed(source, index) {
            var b = source && source['gamepad'] && source['gamepad'].buttons ? source['gamepad'].buttons[index] : null;
            // WebXR grip/squeeze buttons are often analog (0..1) on Quest and other
            // runtimes; use a low threshold so partial squeezes register. Some
            // emulators (e.g. Immersive Web Emulator) may only surface `touched`.
            return b ? (b.pressed || b.touched || b.value > 0.15) : false;
          }

          function buttonValue(source, index) {
            var b = source && source['gamepad'] && source['gamepad'].buttons ? source['gamepad'].buttons[index] : null;
            return b ? (+b.value || 0) : 0;
          }

          function describeGamepad(source) {
            var gp = source && source['gamepad'];
            if (!gp) return null;
            var buttons = [];
            for (var bi = 0; bi < (gp.buttons ? gp.buttons.length : 0); ++bi) {
              var b = gp.buttons[bi];
              buttons.push({
                i: bi,
                pressed: !!b.pressed,
                touched: !!b.touched,
                value: +(+b.value || 0).toFixed(3)
              });
            }
            var ax = [];
            for (var ai = 0; ai < (gp.axes ? gp.axes.length : 0); ++ai)
              ax.push(+((+gp.axes[ai] || 0).toFixed(3)));
            return {
              hand: source['handedness'],
              mapping: gp.mapping || '',
              id: gp.id || '',
              connected: !!gp.connected,
              buttons: buttons,
              axes: ax
            };
          }

          // Debug: log full controller state periodically and on changes, and report
          // any pressed buttons that are not mapped by this integration.
          var debugNow = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
          var debugSources = [left, right];
          var sawGamepad = false;
          for (var dsi = 0; dsi < debugSources.length; ++dsi) {
            var ds = debugSources[dsi];
            if (!ds || !ds['gamepad']) continue;
            sawGamepad = true;
            var dgp = ds['gamepad'];
            var sigParts = [ds['handedness'], dgp.mapping || '', dgp.connected ? 1 : 0, dgp.buttons ? dgp.buttons.length : 0, dgp.axes ? dgp.axes.length : 0];
            for (var dbi = 0; dbi < (dgp.buttons ? dgp.buttons.length : 0); ++dbi) {
              var db = dgp.buttons[dbi];
              sigParts.push(dbi, db.pressed ? 1 : 0, db.touched ? 1 : 0, Math.round((+db.value || 0) * 100));
            }
            for (var dai = 0; dai < (dgp.axes ? dgp.axes.length : 0); ++dai)
              sigParts.push(Math.round((+dgp.axes[dai] || 0) * 100));
            var sig = sigParts.join(',');
            var prevSigKey = ds['handedness'] === 'left' ? 'leftDebugSig' : 'rightDebugSig';
            var prevLogKey = ds['handedness'] === 'left' ? 'leftDebugAt' : 'rightDebugAt';
            var changed = state[prevSigKey] !== sig;
            var due = !state[prevLogKey] || (debugNow - state[prevLogKey]) > 2000;
            if (changed || due) {
              state[prevSigKey] = sig;
              state[prevLogKey] = debugNow;
              log('Input debug (' + ds['handedness'] + '):', describeGamepad(ds));
              if (changed) {
                // Report pressed buttons outside the indices we explicitly consume.
                // Mapped: 0=trigger, 1=squeeze, 4=X/A, 5=Y/B. Thumbstick press is commonly 3.
                var known = { 0: 'trigger', 1: 'squeeze', 2: 'touchpad/unused', 3: 'thumbstick', 4: 'X/A', 5: 'Y/B' };
                for (var ubi = 0; ubi < (dgp.buttons ? dgp.buttons.length : 0); ++ubi) {
                  var ub = dgp.buttons[ubi];
                  if ((ub.pressed || ub.touched || (+ub.value || 0) > 0.15) && !known.hasOwnProperty(String(ubi))) {
                    warn('Unmapped button active (' + ds['handedness'] + '): index=' + ubi, {
                      pressed: !!ub.pressed,
                      touched: !!ub.touched,
                      value: +(+ub.value || 0)
                    });
                  }
                }
              }
            }
          }
          if (!sawGamepad && (!state.lastNoGamepadLogAt || (debugNow - state.lastNoGamepadLogAt) > 2000)) {
            state.lastNoGamepadLogAt = debugNow;
            var srcSummary = [];
            for (var ssi = 0; ssi < session['inputSources'].length; ++ssi) {
              var ss = session['inputSources'][ssi];
              srcSummary.push({
                handedness: ss['handedness'],
                targetRayMode: ss['targetRayMode'],
                hasGamepad: !!ss['gamepad'],
                profiles: ss.profiles ? Array.prototype.slice.call(ss.profiles) : []
              });
            }
            warn('Input debug: no gamepad on left/right sources', {
              inputSourceCount: session['inputSources'].length,
              sources: srcSummary,
              leftFound: !!left,
              rightFound: !!right,
              leftSqueezeEvent: !!state.leftSqueeze,
              rightSqueezeEvent: !!state.rightSqueeze,
              leftSelectEvent: !!state.leftSelect,
              rightSelectEvent: !!state.rightSelect
            });
          }

          var held = 0;
          if (pressed(left, 4)) held |= 1 << 0;
          if (pressed(left, 5)) held |= 1 << 1;
          if (pressed(right, 4)) held |= 1 << 2;
          if (pressed(right, 5)) held |= 1 << 3;
          // Trigger: prefer gamepad button 0, but also accept WebXR select events.
          if (pressed(left, 0) || state.leftSelect) held |= 1 << 4;
          if (pressed(right, 0) || state.rightSelect) held |= 1 << 5;

          var grip = 0;
          // Standard "xr-standard" mapping: button 1 is the squeeze/grip.
          // Some runtimes/emulators may expose squeeze differently; fall back to any
          // non-trigger, non-face, non-thumbstick pressed button that looks like a grip.
          // Also accept WebXR squeeze events as a runtime-agnostic fallback.
          if (pressed(left, 1) || state.leftSqueeze) grip |= 1;
          if (pressed(right, 1) || state.rightSqueeze) grip |= 2;
          var gripFallbackLeft = -1;
          var gripFallbackRight = -1;
          if (!(grip & 1) && left && left['gamepad'] && left['gamepad'].buttons) {
            for (var lbi = 0; lbi < left['gamepad'].buttons.length; ++lbi) {
              if (lbi === 0 || lbi === 3 || lbi === 4 || lbi === 5) continue; // trigger/thumbstick/face
              if (lbi === 1) continue;
              if (pressed(left, lbi)) { grip |= 1; gripFallbackLeft = lbi; break; }
            }
          }
          if (!(grip & 2) && right && right['gamepad'] && right['gamepad'].buttons) {
            for (var rbi = 0; rbi < right['gamepad'].buttons.length; ++rbi) {
              if (rbi === 0 || rbi === 3 || rbi === 4 || rbi === 5) continue;
              if (rbi === 1) continue;
              if (pressed(right, rbi)) { grip |= 2; gripFallbackRight = rbi; break; }
            }
          }
          if (gripFallbackLeft >= 0 && state.lastGripFallbackLeft !== gripFallbackLeft) {
            state.lastGripFallbackLeft = gripFallbackLeft;
            warn('Grip fallback used (left): button index=' + gripFallbackLeft, { value: buttonValue(left, gripFallbackLeft) });
          } else if (gripFallbackLeft < 0) {
            state.lastGripFallbackLeft = -1;
          }
          if (gripFallbackRight >= 0 && state.lastGripFallbackRight !== gripFallbackRight) {
            state.lastGripFallbackRight = gripFallbackRight;
            warn('Grip fallback used (right): button index=' + gripFallbackRight, { value: buttonValue(right, gripFallbackRight) });
          } else if (gripFallbackRight < 0) {
            state.lastGripFallbackRight = -1;
          }

          // Analog grip values (0..1). Prefer xr-standard squeeze button value.
          // IWER/WebXR exposes analog squeeze as gamepad.buttons[1].value (0..1).
          // Fall back to a detected non-standard grip button, then to squeeze-event
          // state (binary) only when no analog value is available.
          var leftGripValue = buttonValue(left, 1);
          var rightGripValue = buttonValue(right, 1);
          if (gripFallbackLeft >= 0) leftGripValue = Math.max(leftGripValue, buttonValue(left, gripFallbackLeft));
          if (gripFallbackRight >= 0) rightGripValue = Math.max(rightGripValue, buttonValue(right, gripFallbackRight));
          if (leftGripValue <= 0 && (state.leftSqueeze || (grip & 1))) leftGripValue = 1;
          if (rightGripValue <= 0 && (state.rightSqueeze || (grip & 2))) rightGripValue = 1;
          leftGripValue = Math.max(0, Math.min(1, leftGripValue));
          rightGripValue = Math.max(0, Math.min(1, rightGripValue));

          f[92] = held;
          f[93] = held & ~state.prevButtons;
          f[94] = grip;
          f[95] = grip & ~state.prevGrip;
          state.prevButtons = held;
          state.prevGrip = grip;
          // Extra analog grip values for engine hand animation.
          f[104] = leftGripValue;
          f[105] = rightGripValue;

          var vp0 = state.layer['getViewport'](views[0]);
          var vp1 = views.length > 1 ? state.layer['getViewport'](views[1]) : vp0;
          f[96] = vp0.x;
          f[97] = vp0.y;
          f[98] = vp0.width;
          f[99] = vp0.height;
          f[100] = vp1.x;
          f[101] = vp1.y;
          f[102] = vp1.width;
          f[103] = vp1.height;

          var heap = m["HEAPF32"];
          if (!heap) return;
          heap.set(f, state.framePtr >> 2);
          gl['bindFramebuffer'](gl.FRAMEBUFFER, state.layer['framebuffer']);
          if (typeof m["_FE_WebXR_OnFrame"] === 'function') m["_FE_WebXR_OnFrame"](state.framePtr, needed);
        };

        if (typeof m["_FE_WebXR_PauseLoop"] === 'function') m["_FE_WebXR_PauseLoop"]();
        if (typeof m["_FE_WebXR_OnSessionStart"] === 'function') m["_FE_WebXR_OnSessionStart"](state.layer['framebufferWidth'], state.layer['framebufferHeight']);
        state.requesting = false;
        notify('fenix-webxr-session-start');
        log('RequestSession: VR session started; requesting first XR animation frame', {
          framebufferWidth: state.layer['framebufferWidth'],
          framebufferHeight: state.layer['framebufferHeight']
        });
        session['requestAnimationFrame'](state.onFrame);
      });
    }).catch(function(error) {
      state.requesting = false;
      state.session = null;
      err('WebXR session failed:', error);
      notify('fenix-webxr-error', error && error.message ? error.message : String(error));
      if (typeof m["_FE_WebXR_OnSessionEnd"] === 'function') m["_FE_WebXR_OnSessionEnd"]();
    });
  },

  FE_WebXR_Js_ExitSession: function() {
    var m = typeof Module !== 'undefined' ? Module : this;
    var state = m["__feWebXR"] || {};
    if (state.session) state.session['end']();
  },

  FE_WebXR_Js_SetHaptic: function(hand, amplitude, durationMs) {
    var m = typeof Module !== 'undefined' ? Module : this;
    var state = m["__feWebXR"] || {};
    var source = hand === 0 ? state.leftSource : state.rightSource;
    var gamepad = source && source['gamepad'];
    var handName = hand === 0 ? 'left' : 'right';
    var actuators = [];
    if (gamepad && gamepad['hapticActuators']) {
      for (var i = 0; i < gamepad['hapticActuators'].length; ++i) {
        if (gamepad['hapticActuators'][i]) actuators.push(gamepad['hapticActuators'][i]);
      }
    }
    if (gamepad && gamepad['vibrationActuator']) actuators.push(gamepad['vibrationActuator']);
    var amp = Math.max(0, Math.min(1, +amplitude || 0));
    var dur = Math.max(1, (durationMs | 0));
    console.log('[FenixWebXR] Haptic pulse entry', { hand: handName, amplitude: amp, durationMs: dur, hasSource: !!source, hasGamepad: !!gamepad, actuatorCount: actuators.length });
    if (!actuators.length) {
      if (!state._feNoHapticLogged) {
        state._feNoHapticLogged = true;
        console.warn('[FenixWebXR] No haptic actuator on', handName, 'source=', !!source, 'gamepad=', !!gamepad);
      }
      return;
    }
    for (var j = 0; j < actuators.length; ++j) {
      var actuator = actuators[j];
      if (!actuator) continue;
      try {
        if (typeof actuator.playEffect === 'function') {
          console.log('[FenixWebXR] Haptic playEffect dual-rumble', { hand: handName, amplitude: amp, durationMs: dur });
          var p = actuator.playEffect('dual-rumble', {
            duration: dur,
            startDelay: 0,
            strongMagnitude: amp,
            weakMagnitude: Math.max(0, Math.min(1, amp * 0.5))
          });
          if (p && typeof p.then === 'function') {
            p.then(function(result) { console.log('[FenixWebXR] Haptic playEffect result', { hand: handName, result: result }); })
             .catch(function(e) { console.warn('[FenixWebXR] Haptic playEffect rejected', { hand: handName, error: String(e) }); });
          }
          return;
        }
        if (typeof actuator.pulse === 'function') {
          console.log('[FenixWebXR] Haptic pulse() call', { hand: handName, amplitude: amp, durationMs: dur });
          var p2 = actuator.pulse(amp, dur);
          if (p2 && typeof p2.then === 'function') {
            p2.then(function(result) { console.log('[FenixWebXR] Haptic pulse() result', { hand: handName, result: result }); })
              .catch(function(e) { console.warn('[FenixWebXR] Haptic pulse() rejected', { hand: handName, error: String(e) }); });
          }
          return;
        }
      } catch (e) {
        console.warn('[FenixWebXR] Haptic call failed', { hand: handName, error: String(e) });
      }
    }
    console.warn('[FenixWebXR] No supported haptic method on actuators', { hand: handName, actuatorCount: actuators.length });
  }
});




