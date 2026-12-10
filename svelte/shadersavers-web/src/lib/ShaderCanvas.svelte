<script>
  import { onMount } from 'svelte'

  /** @type {HTMLCanvasElement | undefined} */
  let canvas
  /** @type {HTMLElement | undefined} */
  let viewer
  let status = 'Loading WebGL runtime…'
  let errorMessage = ''
  let fullscreen = false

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

  onMount(() => {
    if (!canvas) return

    const script = document.createElement('script')
    script.src = `${import.meta.env.BASE_URL}shadersaver/ShaderSaver.js`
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
        status = 'Shader running'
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

  button {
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

  button:hover {
    background: #29292c;
  }

  button:focus-visible {
    outline: 2px solid #df8d64;
    outline-offset: 2px;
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
