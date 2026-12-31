var __fenixCurrentScriptSrc = null;
try { if (typeof document !== 'undefined' && document.currentScript) __fenixCurrentScriptSrc = document.currentScript.src; } catch (e) { }

var __fenixHost = (typeof window !== 'undefined' && window.__fenixWebXRHost) ? window.__fenixWebXRHost : null;
if (!__fenixHost) {
	__fenixHost = {
		state: null,
		canvas: null,
		gameScriptUrl: null,
		activeModule: null,
		reloading: false,
		reloadPromise: null,
		frameOwner: null,
		supported: false
	};
	if (typeof window !== 'undefined') window.__fenixWebXRHost = __fenixHost;
}

var __fenixInitialModule = (typeof Module !== 'undefined') ? Module : null;

if (!__fenixHost.state) {
	var __fenixInitialState = (__fenixInitialModule && __fenixInitialModule['__feWebXR']) ? __fenixInitialModule['__feWebXR'] : {};
	__fenixHost.state = __fenixInitialState;
	if (typeof window !== 'undefined') window.__fenixWebXRState = __fenixInitialState;
}
if (!__fenixHost.activeModule) __fenixHost.activeModule = __fenixInitialModule;
if (!__fenixHost.canvas) {
	__fenixHost.canvas = (__fenixInitialModule && __fenixInitialModule.canvas) ? __fenixInitialModule.canvas : (typeof document !== 'undefined' ? document.getElementById('canvas') : null);
}
if (!__fenixHost.gameScriptUrl) {
	__fenixHost.gameScriptUrl = __fenixCurrentScriptSrc || (typeof window !== 'undefined' ? window.FENIX_GAME_SCRIPT_URL : null);
}
if (__fenixInitialModule) {
	__fenixInitialModule['__feWebXR'] = __fenixHost.state;
	__fenixInitialModule['__feWebXRShim'] = __fenixHost.state;
}

function __fenixActiveModule() {
	return __fenixHost.activeModule || (typeof Module !== 'undefined' ? Module : null);
}

function __fenixCacheBust(url, stamp) {
	return url + (url.indexOf('?') >= 0 ? '&' : '?') + '_fenix_reload=' + stamp;
}

function __fenixInferExportName(url) {
	try {
		var base = (url || '').split('?')[0].split('#')[0];
		var slash = base.lastIndexOf('/');
		base = slash >= 0 ? base.substring(slash + 1) : base;
		base = base.replace(/\.js$/i, '');
		if (!base) return null;
		return 'create' + base.charAt(0).toUpperCase() + base.slice(1) + 'Module';
	} catch (e) { return null; }
}

function __fenixResolveFactory(exportName, url) {
	var g = (typeof window !== 'undefined') ? window : (typeof globalThis !== 'undefined' ? globalThis : this);
	var inferred = __fenixInferExportName(url);
	var names = [];
	function add(n) { if (n && names.indexOf(n) < 0) names.push(n); }
	add(exportName);
	add(inferred);
	add('createFenixModule');
	add('createSuperShotModule');
	add('Module');
	for (var i = 0; i < names.length; ++i) {
		var n = names[i];
		if (typeof g[n] === 'function') return { factory: g[n], name: n };
	}
	return { factory: null, name: exportName || inferred || 'createFenixModule' };
}

function __fenixLoadScript(url) {
	return new Promise(function (resolve, reject) {
		if (typeof document === 'undefined') { reject(new Error('No document')); return; }
		var s = document.createElement('script');
		s.src = url;
		s.async = true;
		s.onload = function () { resolve(s); };
		s.onerror = function () { reject(new Error('Fenix hot reload: failed to load script ' + url)); };
		(document.head || document.body || document.documentElement).appendChild(s);
	});
}

function __fenixRemoveScriptTag(s) {
	try { if (s && s.parentNode) s.parentNode.removeChild(s); } catch (e) { }
}

function __fenixIdentity() {
	var s = __fenixHost.state || {};
	return {
		hasSession: !!s.session,
		sessionVisibility: s.session ? s.session.visibilityState : null,
		hasLayer: !!s.layer,
		framebufferWidth: s.layer ? s.layer.framebufferWidth : (s.width || 0),
		framebufferHeight: s.layer ? s.layer.framebufferHeight : (s.height || 0),
		gl: (function () { try { var gl = s.gl; return gl ? { ctor: gl.constructor && gl.constructor.name, lost: !!(gl.isContextLost && gl.isContextLost()) } : null; } catch (e) { return null; } })(),
		activeModule: !!__fenixHost.activeModule,
		reloading: !!__fenixHost.reloading
	};
}

__fenixHost.reloadGame = function (scriptUrlOrConfig) {
	if (__fenixHost.reloadPromise) return __fenixHost.reloadPromise;
	var config = scriptUrlOrConfig;
	if (typeof config === 'string') config = { js: config };
	config = config || {};
	var url = config.js || config.script || __fenixHost.gameScriptUrl;
	var exportName = config.exportName || config.factoryName || null;
	if (url) __fenixHost.gameScriptUrl = url;
	if (!url) {
		return Promise.reject(new Error('Fenix hot reload: game script URL is unknown'));
	}
	__fenixHost.reloading = true;
	var ts = Date.now();
	var oldModule = __fenixHost.activeModule;
	console.log('[FenixWebXR] reload start', { url: url, exportName: exportName, hadModule: !!oldModule, identity: __fenixIdentity() });

	__fenixHost.reloadPromise = new Promise(function (resolve, reject) {
		// Stage 1: download/load new JS glue without touching the old runtime.
		console.log('[FenixWebXR] reload stage: download');
		__fenixLoadScript(__fenixCacheBust(url, ts)).then(function (scriptTag) {
			var factoryInfo = __fenixResolveFactory(exportName, url);
			var factory = factoryInfo.factory;
			console.log('[FenixWebXR] reload stage: factory lookup', { requested: exportName, inferred: __fenixInferExportName(url), resolved: factoryInfo.name, found: !!factory });
			var canvas = __fenixHost.canvas || (typeof document !== 'undefined' ? document.getElementById('canvas') : null);
			var moduleConfig = {
				print: function () { if (typeof console !== 'undefined' && console.log) console.log.apply(console, arguments); },
				printErr: function () { if (typeof console !== 'undefined' && console.error) console.error.apply(console, arguments); },
				canvas: canvas,
				noInitialRun: true,
				webglContextAttributes: { xrCompatible: true, alpha: true, depth: true, stencil: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false },
				setStatus: function (text) { if (text && typeof console !== 'undefined' && console.log) console.log(text); },
				monitorRunDependencies: function () { },
				locateFile: function (path) {
					var base = url.substring(0, url.lastIndexOf('/') + 1) + path;
					return base + (base.indexOf('?') >= 0 ? '&' : '?') + '_fenix_reload=' + ts;
				}
			};
			if (__fenixHost.state.gl) moduleConfig.preinitializedWebGLContext = __fenixHost.state.gl;
			if (typeof window !== 'undefined') window.Module = moduleConfig;

			if (typeof factory === 'function') {
				console.log('[FenixWebXR] reload stage: instantiate modular factory');
				return Promise.resolve(factory(moduleConfig)).then(function (instance) {
					return { newModule: instance || moduleConfig, scriptTag: scriptTag, moduleConfig: moduleConfig };
				});
			}

			// Legacy/non-modular glue: it executed on script load and wrote global Module.
			if (typeof window !== 'undefined' && window.Module && typeof window.Module === 'object' && typeof window.Module._FE_WebXR_OnFrame === 'function') {
				console.warn('[FenixWebXR] reload: no modular factory found; using legacy global Module. Hot reload requires MODULARIZE=1 build.');
				return { newModule: window.Module, scriptTag: scriptTag, moduleConfig: window.Module, legacy: true };
			}

			__fenixRemoveScriptTag(scriptTag);
			throw new Error('Fenix hot reload: no modular factory found and no legacy Module exports. Build with -sMODULARIZE=1 -sEXPORT_NAME=createFenixModule -sINVOKE_RUN=0');
		}).then(function (staged) {
			// Stage 2: shut down old runtime only after new runtime is prepared.
			console.log('[FenixWebXR] reload stage: shutdown old runtime');
			if (oldModule) {
				try { if (typeof oldModule._FE_WebXR_ShutdownRuntime === 'function') oldModule._FE_WebXR_ShutdownRuntime(0); } catch (e) { console.warn('[FenixWebXR] old runtime shutdown export failed', e); }
				try { if (typeof oldModule._FE_WebXR_PauseLoop === 'function') oldModule._FE_WebXR_PauseLoop(); } catch (e2) { }
				if (__fenixHost.state.framePtr && typeof oldModule._free === 'function') {
					try { oldModule._free(__fenixHost.state.framePtr); } catch (e3) { }
				}
				__fenixHost.state.framePtr = 0;
				__fenixHost.state.frameCapacity = 0;
				__fenixHost.state.frameOwner = null;
			}
			__fenixHost.activeModule = null;
			return staged;
		}).then(function (staged) {
			// Stage 3: activate new runtime.
			console.log('[FenixWebXR] reload stage: activate');
			var newModule = staged.newModule;
			__fenixHost.activeModule = newModule;
			newModule.__feWebXR = __fenixHost.state;
			newModule.__feWebXRShim = __fenixHost.state;
			if (typeof window !== 'undefined') window.Module = newModule;
			if (!__fenixHost.state.gl) __fenixHost.state.gl = newModule.ctx || newModule.preinitializedWebGLContext || __fenixHost.state.gl;
			if (!__fenixHost.canvas) __fenixHost.canvas = newModule.canvas || __fenixHost.canvas;

			// Start the program only after old runtime is gone.
			if (!staged.legacy) {
				if (typeof newModule.callMain === 'function') {
					console.log('[FenixWebXR] reload stage: callMain');
					newModule.callMain([]);
				} else if (typeof newModule._main === 'function') {
					console.log('[FenixWebXR] reload stage: _main');
					newModule._main();
				}
			}

			// Rebind active XR session to the new runtime.
			if (__fenixHost.state.session) {
				try { if (typeof newModule._FE_WebXR_OnSupportResult === 'function') newModule._FE_WebXR_OnSupportResult(1); } catch (e0) { }
				try { if (typeof newModule._FE_WebXR_PauseLoop === 'function') newModule._FE_WebXR_PauseLoop(); } catch (e1) { }
				var w = __fenixHost.state.layer ? __fenixHost.state.layer.framebufferWidth : (__fenixHost.state.width || 0);
				var h = __fenixHost.state.layer ? __fenixHost.state.layer.framebufferHeight : (__fenixHost.state.height || 0);
				try { if (typeof newModule._FE_WebXR_OnSessionStart === 'function') newModule._FE_WebXR_OnSessionStart(w, h); } catch (e2) {
					console.error('[FenixWebXR] reload session restore failed:', e2);
				}
				console.log('[FenixWebXR] reload rebound to active XR session', { width: w, height: h, sameSession: !!__fenixHost.state.session });
			}

			__fenixHost.reloading = false;
			__fenixHost.reloadPromise = null;
			__fenixRemoveScriptTag(staged.scriptTag);
			console.log('[FenixWebXR] reload complete', __fenixIdentity());
			resolve(newModule);
		}).catch(function (error) {
			__fenixHost.reloading = false;
			__fenixHost.reloadPromise = null;
			console.error('[FenixWebXR] reload failed:', error);
			// Best-effort rollback if old module is still active.
			if (!__fenixHost.activeModule && oldModule) {
				console.warn('[FenixWebXR] reload failed before activation; old module reference lost (cannot safely rollback non-modular state).');
			}
			reject(error);
		});
	});

	return __fenixHost.reloadPromise;
};

__fenixHost.restartGame = function () {
	return __fenixHost.reloadGame(__fenixHost.gameScriptUrl);
};

__fenixHost.stopGame = function () {
	var m = __fenixHost.activeModule;
	if (m && typeof m._FE_WebXR_PauseLoop === 'function') {
		try { m._FE_WebXR_PauseLoop(); } catch (e) { }
	}
	__fenixHost.activeModule = null;
	__fenixHost.reloading = false;
};

__fenixHost.getGameRuntime = function () {
	return __fenixHost.activeModule;
};

__fenixHost.isGameReloading = function () {
	return !!__fenixHost.reloading;
};

if (typeof window !== 'undefined') {
	window.reloadGame = function (scriptUrl) { return __fenixHost.reloadGame(scriptUrl); };
	window.restartGame = function () { return __fenixHost.restartGame(); };
	window.stopGame = function () { return __fenixHost.stopGame(); };
	window.getGameRuntime = function () { return __fenixHost.getGameRuntime(); };
	window.isGameReloading = function () { return __fenixHost.isGameReloading(); };
	if (!window.FenixWebXR) window.FenixWebXR = {};
	window.FenixWebXR.reloadGame = window.reloadGame;
	window.FenixWebXR.restartGame = window.restartGame;
	window.FenixWebXR.stopGame = window.stopGame;
	window.FenixWebXR.getGameRuntime = window.getGameRuntime;
	window.FenixWebXR.isGameReloading = window.isGameReloading;
}

mergeInto(LibraryManager.library, {
	FE_WebXR_Js_CheckSupport: function () {
		var m = __fenixActiveModule();
		var state = __fenixHost.state;
		function log() { if (typeof console !== 'undefined' && console.log) console.log.apply(console, ['[FenixWebXR]'].concat([].slice.call(arguments))); }
		function warn() { if (typeof console !== 'undefined' && console.warn) console.warn.apply(console, ['[FenixWebXR]'].concat([].slice.call(arguments))); }

		if (m) { m['__feWebXR'] = state; m['__feWebXRShim'] = state; }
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
			if (m && typeof m['_FE_WebXR_OnSupportResult'] === 'function') m['_FE_WebXR_OnSupportResult'](0);
			return;
		}
		navigator['xr']['isSessionSupported']('immersive-vr').then(function (supported) {
			log('CheckSupport: immersive-vr supported =', supported);
			if (m && typeof m['_FE_WebXR_OnSupportResult'] === 'function') m['_FE_WebXR_OnSupportResult'](supported ? 1 : 0);
		}).catch(function (err) {
			warn('CheckSupport: isSessionSupported failed', err);
			if (m && typeof m['_FE_WebXR_OnSupportResult'] === 'function') m['_FE_WebXR_OnSupportResult'](0);
		});
	},

	FE_WebXR_Js_RequestSession: function () {
		var m = __fenixActiveModule();
		var state = __fenixHost.state;
		function notify(name, detail) {
			if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
				window.dispatchEvent(new CustomEvent(name, { detail: detail }));
			}
		}
		function log() { if (typeof console !== 'undefined' && console.log) console.log.apply(console, ['[FenixWebXR]'].concat([].slice.call(arguments))); }
		function warn() { if (typeof console !== 'undefined' && console.warn) console.warn.apply(console, ['[FenixWebXR]'].concat([].slice.call(arguments))); }
		function err() { if (typeof console !== 'undefined' && console.error) console.error.apply(console, ['[FenixWebXR]'].concat([].slice.call(arguments))); }

		if (m) { m['__feWebXR'] = state; m['__feWebXRShim'] = state; }

		function fail(detail, error) {
			state.requesting = false;
			err('RequestSession failed:', detail, error || '');
			if (error && error.name) err('Error name:', error.name, 'message:', error.message, 'stack:', error.stack);
			notify('fenix-webxr-error', detail);
			var cbModule = __fenixActiveModule();
			if (cbModule && typeof cbModule['_FE_WebXR_OnSessionEnd'] === 'function') cbModule['_FE_WebXR_OnSessionEnd']();
		}

		log('RequestSession: start', {
			hasNavigator: typeof navigator !== 'undefined',
			hasXR: typeof navigator !== 'undefined' && !!navigator['xr'],
			isSecureContext: typeof window !== 'undefined' ? window.isSecureContext : undefined,
			origin: typeof location !== 'undefined' ? location.origin : undefined,
			protocol: typeof location !== 'undefined' ? location.protocol : undefined,
			visibilityState: typeof document !== 'undefined' ? document.visibilityState : undefined,
			hasFocus: typeof document !== 'undefined' && document.hasFocus ? document.hasFocus() : undefined,
			hasModule: !!m,
			moduleKeys: m ? Object.keys(m).filter(function (k) { return /webgl|canvas|ctx|xr|GL/i.test(k); }).slice(0, 30) : []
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

		var canvas = (m && m['canvas']) || (typeof document !== 'undefined' ? document.getElementById('canvas') : null);
		var candidates = [];
		function addCandidate(name, value) {
			if (!value) return;
			for (var i = 0; i < candidates.length; ++i) if (candidates[i].value === value) return;
			candidates.push({ name: name, value: value });
		}
		addCandidate('state.gl', state.gl);
		addCandidate('Module.ctx', m ? m['ctx'] : null);
		addCandidate('Module.preinitializedWebGLContext', m ? m['preinitializedWebGLContext'] : null);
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
		if (!__fenixHost.canvas) __fenixHost.canvas = canvas;
		state.prevButtons = 0;
		state.prevGrip = 0;
		state.requesting = true;

		var sessionInit = { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] };
		log('RequestSession: calling xr.requestSession(immersive-vr)', sessionInit);
		xr['requestSession']('immersive-vr', sessionInit).then(function (session) {
			log('RequestSession: session created', {
				hasSession: !!session,
				visibilityState: session ? session['visibilityState'] : undefined,
				inputSources: session && session['inputSources'] ? session['inputSources'].length : undefined
			});
			state.session = session;
			log('RequestSession: calling gl.makeXRCompatible()');
			return Promise.resolve(makeXRCompatible.call(gl)).then(function () {
				log('RequestSession: makeXRCompatible resolved');
				return { session: session, gl: gl };
			}, function (makeXRError) {
				warn('RequestSession: makeXRCompatible failed', makeXRError);
				throw makeXRError;
			});
		}).then(function (result) {
			var session = result.session;
			var gl = result.gl;
			state.gl = gl;
			log('RequestSession: creating XRWebGLLayer');
			var layer = new (window['XRWebGLLayer'])(session, gl, { alpha: true, depth: true, stencil: false });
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
					state['unknown' + prop] = !!value;
					state['unknown' + prop + 'Source'] = source;
				}
			}

			session['addEventListener']('end', function () {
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
				var cbModule = __fenixActiveModule();
				if (cbModule && typeof cbModule['_FE_WebXR_OnSessionEnd'] === 'function') cbModule['_FE_WebXR_OnSessionEnd']();
				if (cbModule && typeof cbModule['_FE_WebXR_ResumeLoop'] === 'function') cbModule['_FE_WebXR_ResumeLoop']();
				notify('fenix-webxr-session-end');
			});
			session['addEventListener']('inputsourceschange', function (ev) {
				log('Session event: inputsourceschange', { added: ev.added ? ev.added.length : 0, removed: ev.removed ? ev.removed.length : 0 });
			});
			session['addEventListener']('visibilitychange', function () {
				log('Session event: visibilitychange', { visibilityState: session['visibilityState'] });
			});
			session['addEventListener']('squeezestart', function (ev) {
				log('Session event: squeezestart', { handedness: ev.inputSource && ev.inputSource.handedness, targetRayMode: ev.inputSource && ev.inputSource.targetRayMode });
				setSourceFlag(ev.inputSource, 'Squeeze', true);
			});
			session['addEventListener']('squeezeend', function (ev) {
				log('Session event: squeezeend', { handedness: ev.inputSource && ev.inputSource.handedness });
				setSourceFlag(ev.inputSource, 'Squeeze', false);
			});
			session['addEventListener']('selectstart', function (ev) {
				log('Session event: selectstart', { handedness: ev.inputSource && ev.inputSource.handedness, targetRayMode: ev.inputSource && ev.inputSource.targetRayMode });
				setSourceFlag(ev.inputSource, 'Select', true);
			});
			session['addEventListener']('selectend', function (ev) {
				log('Session event: selectend', { handedness: ev.inputSource && ev.inputSource.handedness });
				setSourceFlag(ev.inputSource, 'Select', false);
			});

			log('RequestSession: requesting reference space local-floor');
			return session['requestReferenceSpace']('local-floor').catch(function (refErr) {
				warn('RequestSession: local-floor failed, falling back to local', refErr);
				return session['requestReferenceSpace']('local');
			}).then(function (refSpace) {
				state.refSpace = refSpace;
				log('RequestSession: reference space acquired');
				state.onFrame = function (time, frame) {
					if (!state.session) return;
					state.session['requestAnimationFrame'](state.onFrame);

					var active = __fenixActiveModule();
					if (!active) return;

					var pose = frame['getViewerPose'](refSpace);
					if (!pose || !state.layer) return;

					var views = pose.views;
					var needed = 106;
					if (!state.framePtr || state.frameCapacity < needed || state.frameOwner !== active) {
						if (state.framePtr && state.frameOwner && typeof state.frameOwner['_free'] === 'function') {
							try { state.frameOwner['_free'](state.framePtr); } catch (e) { }
						}
						state.framePtr = typeof active['_malloc'] === 'function' ? active['_malloc'](needed * 4) : 0;
						state.frameCapacity = state.framePtr ? needed : 0;
						state.frameOwner = active;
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
					if (pressed(left, 0) || state.leftSelect) held |= 1 << 4;
					if (pressed(right, 0) || state.rightSelect) held |= 1 << 5;

					var grip = 0;
					if (pressed(left, 1) || state.leftSqueeze) grip |= 1;
					if (pressed(right, 1) || state.rightSqueeze) grip |= 2;
					var gripFallbackLeft = -1;
					var gripFallbackRight = -1;
					if (!(grip & 1) && left && left['gamepad'] && left['gamepad'].buttons) {
						for (var lbi = 0; lbi < left['gamepad'].buttons.length; ++lbi) {
							if (lbi === 0 || lbi === 3 || lbi === 4 || lbi === 5) continue;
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

					var heap = active['HEAPF32'];
					if (!heap) return;
					heap.set(f, state.framePtr >> 2);
					gl['bindFramebuffer'](gl.FRAMEBUFFER, state.layer['framebuffer']);
					if (typeof active['_FE_WebXR_OnFrame'] === 'function') active['_FE_WebXR_OnFrame'](state.framePtr, needed);
				};

				if (m && typeof m['_FE_WebXR_PauseLoop'] === 'function') m['_FE_WebXR_PauseLoop']();
				var cbModule = __fenixActiveModule();
				if (cbModule && typeof cbModule['_FE_WebXR_OnSessionStart'] === 'function') cbModule['_FE_WebXR_OnSessionStart'](state.layer['framebufferWidth'], state.layer['framebufferHeight']);
				state.requesting = false;
				notify('fenix-webxr-session-start');
				log('RequestSession: VR session started; requesting first XR animation frame', {
					framebufferWidth: state.layer['framebufferWidth'],
					framebufferHeight: state.layer['framebufferHeight']
				});
				session['requestAnimationFrame'](state.onFrame);
			});
		}).catch(function (error) {
			state.requesting = false;
			state.session = null;
			err('WebXR session failed:', error);
			notify('fenix-webxr-error', error && error.message ? error.message : String(error));
			var cbModule = __fenixActiveModule();
			if (cbModule && typeof cbModule['_FE_WebXR_OnSessionEnd'] === 'function') cbModule['_FE_WebXR_OnSessionEnd']();
		});
	},

	FE_WebXR_Js_ExitSession: function () {
		var state = __fenixHost.state;
		if (state.session) state.session['end']();
	},

	FE_WebXR_Js_SetHaptic: function (hand, amplitude, durationMs) {
		var state = __fenixHost.state;
		var m = __fenixActiveModule();
		var shimState = m ? m['__feWebXRShim'] : null;
		var handName = hand === 0 ? 'left' : 'right';

		if (shimState && (shimState.session || shimState.leftSource || shimState.rightSource)) {
			state = shimState;
		}

		var source = hand === 0 ? state.leftSource : state.rightSource;
		var gamepad = source && source['gamepad'];
		var actuator = gamepad && gamepad['hapticActuators'] && gamepad['hapticActuators'][0];

		if (!actuator || typeof actuator['pulse'] !== 'function') {
			console.warn('[FenixWebXR] No pulse() actuator', {
				hand: handName,
				hasSource: !!source,
				hasGamepad: !!gamepad,
				state: state === shimState ? '__feWebXRShim' : '__feWebXR'
			});
			return;
		}

		var amp = Math.max(0, Math.min(1, +amplitude || 0));
		var dur = Math.max(1, durationMs | 0);

		try {
			Promise.resolve(actuator['pulse'](amp, dur)).then(function (result) {
				console.log('[FenixWebXR] pulse result', {
					hand: handName,
					amplitude: amp,
					durationMs: dur,
					result: result
				});
			}).catch(function (e) {
				console.warn('[FenixWebXR] pulse rejected', {
					hand: handName,
					error: String(e)
				});
			});
		} catch (e) {
			console.warn('[FenixWebXR] pulse failed', {
				hand: handName,
				error: String(e)
			});
		}
	}
});