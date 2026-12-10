<script>
  import { onMount } from 'svelte'

  /** @type {HTMLCanvasElement | undefined} */
  let canvas
  /** @type {HTMLElement | undefined} */
  let viewer
  let status = 'Loading WebGL runtime…'
  let errorMessage = ''
  let fullscreen = false
  let shaderSource = ''
  let defaultShaderSource = ''
  let shaderStatus = 'Loading default shader…'
  let engineReady = false
  let compileTimer

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
      } else {
        await viewer?.requestFullscreen()
      }
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : 'Fullscreen is unavailable.'
    }
  }

  function compileShader() {
    if (!engineReady || !shaderSource) return

    const result = window.Module?.ccall?.(
      'ShaderSaverSetFragmentShader',
      'number',
      ['string'],
      [shaderSource],
    )
    if (result === 1) {
      shaderStatus = 'Compiled and running'
    } else if (result === 0) {
      shaderStatus = 'Compile failed; the last working shader is still running. Check the browser console for details.'
    } else {
      shaderStatus = 'Shader compiler is unavailable.'
    }
  }

  function scheduleCompile() {
    if (compileTimer) window.clearTimeout(compileTimer)
    shaderStatus = 'Applying changes…'
    compileTimer = window.setTimeout(compileShader, 250)
  }

  function resetShader() {
    shaderSource = defaultShaderSource
    scheduleCompile()
  }

  onMount(() => {
    if (!canvas) return

    let mounted = true
    fetch(`${import.meta.env.BASE_URL}FragmentShader.glsl`)
      .then((response) => {
        if (!response.ok) throw new Error(`Could not load default shader (${response.status}).`)
        return response.text()
      })
      .then((source) => {
        if (!mounted) return
        defaultShaderSource = source
        shaderSource = source
        if (engineReady) compileShader()
        else shaderStatus = 'Waiting for the WebGL renderer…'
      })
      .catch((error) => {
        if (!mounted) return
        shaderStatus = error instanceof Error ? error.message : 'Could not load the default shader.'
      })

    const script = document.createElement('script')
    script.src = `${import.meta.env.BASE_URL}ShaderSaver.js`
    script.async = true

    const runtime = {
      canvas,
      locateFile: (path) => new URL(path, script.src).href,
      print: (...args) => console.log(...args),
      printErr: (...args) => console.error(...args),
      setStatus: (message) => {
        if (message) status = message
      },
      monitorRunDependencies: (remaining) => {
        if (remaining > 0) status = 'Loading shader runtime…'
      },
      onRuntimeInitialized: () => {
        status = 'Starting shader…'
        window.setTimeout(() => {
          if (!mounted) return
          engineReady = true
          status = 'Shader running'
          if (shaderSource) compileShader()
        }, 0)
      },
      onAbort: (reason) => {
        errorMessage = `Shader runtime failed: ${String(reason)}`
      },
    }

    window.Module = runtime
    script.onerror = () => {
      errorMessage = 'Could not load the ShaderSaver WebAssembly runtime.'
    }
    document.addEventListener('fullscreenchange', updateFullscreen)
    document.head.append(script)

    return () => {
      mounted = false
      if (compileTimer) window.clearTimeout(compileTimer)
      if (window.Module === runtime) runtime._ShaderSaverStop?.()
      document.removeEventListener('fullscreenchange', updateFullscreen)
      script.remove()
      if (window.Module === runtime) delete window.Module
    }
  })

  function updateFullscreen() {
    fullscreen = document.fullscreenElement === viewer
  }
</script>

<section class="viewer" bind:this={viewer} aria-label="Live ShaderSaver canvas">
  <canvas
    id="canvas"
    bind:this={canvas}
    aria-label="Live WebGL fragment shader"
    tabindex="0"
  ></canvas>

  <div class="hud">
    {#if errorMessage}
      <p class="error" role="alert">{errorMessage}</p>
    {:else}
      <span class="runtime-status"><i></i>{status}</span>
    {/if}
    <button
      type="button"
      aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
      title={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
      onclick={toggleFullscreen}
    >
      {#if fullscreen}
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M7 3v4H3M13 3v4h4M7 17v-4H3m10 4v-4h4" />
        </svg>
      {:else}
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M3 7V3h4m6 0h4v4M17 13v4h-4m-6 0H3v-4" />
        </svg>
      {/if}
    </button>
  </div>
</section>

<section class="editor" aria-label="Fragment shader editor">
  <header class="editor-header">
    <div>
      <p class="eyebrow">FRAGMENT SHADER</p>
      <p class="shader-status" aria-live="polite">{shaderStatus}</p>
    </div>
    <button
      class="reset-button"
      type="button"
      onclick={resetShader}
      disabled={!defaultShaderSource}
    >
      Reset
    </button>
  </header>
  <label class="sr-only" for="shader-source">GLSL fragment shader source</label>
  <textarea
    id="shader-source"
    bind:value={shaderSource}
    oninput={scheduleCompile}
    spellcheck="false"
    autocomplete="off"
    autocapitalize="off"
    autocorrect="off"
  ></textarea>
  <p class="editor-hint">
    Changes compile as you type. If compilation fails, the last working shader stays on screen.
  </p>
</section>

<style>
  .viewer {
    position: relative;
    isolation: isolate;
    width: 100%;
    height: clamp(320px, 62vh, 640px);
    overflow: hidden;
    border: 1px solid #303033;
    border-radius: 5px;
    background: #070609;
  }

  .viewer:fullscreen {
    width: 100vw;
    height: 100dvh;
    border: 0;
    border-radius: 0;
  }

  canvas {
    display: block;
    width: 100%;
    height: 100%;
    background: #070609;
    outline: none;
    touch-action: none;
  }

  .hud {
    position: absolute;
    inset: auto 16px 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    pointer-events: none;
  }

  .editor {
    margin-top: 16px;
    padding: 18px;
    border: 1px solid #303033;
    border-radius: 5px;
    background: #151619;
  }

  .editor-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 12px;
  }

  .editor-header .eyebrow {
    margin: 0 0 6px;
  }

  .shader-status,
  .editor-hint {
    margin: 0;
    color: #a7a6a3;
    font: 11px/1.5 "Segoe UI Mono", Consolas, monospace;
  }

  textarea {
    display: block;
    width: 100%;
    min-height: 360px;
    padding: 14px;
    resize: vertical;
    border: 1px solid #303033;
    border-radius: 3px;
    outline: none;
    background: #0c0d0f;
    color: #e6e2dc;
    font: 12px/1.55 "Segoe UI Mono", Consolas, monospace;
    tab-size: 4;
  }

  textarea:focus {
    border-color: #df8d64;
  }

  .editor-hint {
    margin-top: 10px;
    color: #77787a;
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }

  .runtime-status,
  .error {
    margin: 0;
    padding: 8px 11px;
    border: 1px solid rgb(255 255 255 / 12%);
    border-radius: 3px;
    background: rgb(12 12 14 / 76%);
    color: #d3d0cb;
    font: 11px/1.3 "Segoe UI Mono", Consolas, monospace;
    backdrop-filter: blur(8px);
  }

  .runtime-status {
    display: inline-flex;
    align-items: center;
  }

  .runtime-status i {
    width: 6px;
    height: 6px;
    margin-right: 8px;
    border-radius: 50%;
    background: #df8d64;
  }

  .error {
    color: #ffb4a7;
  }

  .hud button {
    display: grid;
    width: 36px;
    height: 36px;
    place-items: center;
    border: 1px solid rgb(255 255 255 / 16%);
    border-radius: 3px;
    background: rgb(12 12 14 / 76%);
    color: #f3f1ed;
    cursor: pointer;
    pointer-events: auto;
  }

  .hud button:hover {
    background: #29292c;
  }

  button:focus-visible {
    outline: 2px solid #df8d64;
    outline-offset: 2px;
  }

  .reset-button {
    padding: 8px 12px;
    border: 1px solid #454548;
    border-radius: 3px;
    background: #202124;
    color: #f3f1ed;
    font-size: 12px;
    cursor: pointer;
  }

  .reset-button:hover:not(:disabled) {
    background: #29292c;
  }

  .reset-button:disabled {
    opacity: 0.5;
    cursor: default;
  }

  svg {
    width: 17px;
    height: 17px;
    fill: none;
    stroke: currentColor;
    stroke-linecap: square;
    stroke-width: 1.4;
  }
</style>
