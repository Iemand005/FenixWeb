<script>
  import { onMount } from 'svelte'
  import ShaderEditor from './ShaderEditor.svelte'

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
    const baseUrl = document.baseURI
    fetch(new URL('FragmentShaderES.glsl', baseUrl), { cache: 'no-store' })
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
    script.src = new URL('ShaderSaver.js', baseUrl).href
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

<div class="workspace">
  <section class="preview-pane" bind:this={viewer} aria-label="Live ShaderSaver canvas">
    <div class="canvas-frame">
      <canvas id="canvas" bind:this={canvas} aria-label="Live WebGL fragment shader"></canvas>
    </div>
    <div class="preview-toolbar">
      {#if errorMessage}
        <p class="error" role="alert">{errorMessage}</p>
      {:else}
        <span class="runtime-status"><i></i>{status}</span>
      {/if}
      <button
        class="fullscreen-button"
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
    <ShaderEditor bind:value={shaderSource} onChange={scheduleCompile} />
    <p class="editor-hint">
      Changes compile as you type. If compilation fails, the last working shader stays on screen.
    </p>
  </section>
</div>

<style>
  .workspace {
    display: flex;
    flex: 1;
    align-items: stretch;
    gap: 16px;
  }

  .preview-pane {
    display: flex;
    flex: 0 0 calc((100% - 16px) / 2);
    min-width: 0;
    flex-direction: column;
  }

  .preview-toolbar {
    display: flex;
    min-height: 36px;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 8px;
  }

  .canvas-frame {
    flex: 1;
    min-height: 320px;
    overflow: hidden;
    border: 1px solid #303033;
    border-radius: 5px;
    background: #070609;
  }

  .preview-pane:fullscreen {
    width: 100vw;
    height: 100dvh;
    padding: 16px;
    border: 0;
    border-radius: 0;
    background: #101113;
  }

  .preview-pane:fullscreen .canvas-frame {
    height: auto;
    min-height: 0;
    flex: 1;
  }

  canvas {
    display: block;
    width: 100%;
    height: 100%;
    background: #070609;
    outline: none;
    pointer-events: none;
  }

  .editor {
    display: flex;
    flex: 0 0 calc((100% - 16px) / 2);
    flex-direction: column;
    min-width: 0;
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

  .editor-hint {
    margin-top: 10px;
    color: #77787a;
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

  .fullscreen-button {
    display: grid;
    width: 36px;
    height: 36px;
    place-items: center;
    border: 1px solid rgb(255 255 255 / 16%);
    border-radius: 3px;
    background: rgb(12 12 14 / 76%);
    color: #f3f1ed;
    cursor: pointer;
  }

  .fullscreen-button:hover {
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

  @media (max-width: 760px) {
    .workspace {
      flex-direction: column;
      flex: none;
    }

    .canvas-frame {
      height: min(58vh, 520px);
      min-height: 320px;
      flex: none;
    }

    .preview-pane,
    .editor {
      flex: none;
      width: 100%;
    }
  }
</style>
