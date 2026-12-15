<script>
  import { onMount } from 'svelte'

  const monacoBaseUrl =
    'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.52.2/min/vs'

  export let value = ''
  export let onChange = () => {}

  let editorContainer
  let editor
  let loading = true
  let errorMessage = ''

  function loadMonacoLoader() {
    if (window.require) return Promise.resolve()

    return new Promise((resolve, reject) => {
      let script = document.querySelector('script[data-monaco-loader]')
      if (!script) {
        script = document.createElement('script')
        script.dataset.monacoLoader = 'true'
        script.src = `${monacoBaseUrl}/loader.js`
      }

      script.addEventListener('load', resolve, { once: true })
      script.addEventListener(
        'error',
        () => reject(new Error('Could not load Monaco Editor from its CDN.')),
        { once: true },
      )
      if (!script.isConnected) document.head.append(script)
    })
  }

  function registerGlslLanguage(monaco) {
    monaco.languages.register({ id: 'glsl' })
    monaco.languages.setMonarchTokensProvider('glsl', {
      keywords: [
        'attribute', 'const', 'uniform', 'varying', 'layout', 'flat', 'smooth',
        'break', 'continue', 'do', 'for', 'while', 'switch', 'case', 'default',
        'if', 'else', 'in', 'out', 'inout', 'float', 'double', 'int', 'void',
        'bool', 'true', 'false', 'invariant', 'discard', 'return', 'mat2',
        'mat3', 'mat4', 'vec2', 'vec3', 'vec4', 'ivec2', 'ivec3', 'ivec4',
        'uvec2', 'uvec3', 'uvec4', 'bvec2', 'bvec3', 'bvec4', 'sampler2D',
        'samplerCube', 'struct', 'precision', 'highp', 'mediump', 'lowp',
      ],
      tokenizer: {
        root: [
          [/[a-zA-Z_]\w*/, { cases: { '@keywords': 'keyword', '@default': 'identifier' } }],
          [/\d+(\.\d+)?([eE][+-]?\d+)?/, 'number'],
          [/\/\/.*$/, 'comment'],
          [/\/\*/, 'comment', '@comment'],
          [/"([^"\\]|\\.)*$/, 'string.invalid'],
          [/"/, 'string', '@string'],
          [/[{}()[\]]/, '@brackets'],
          [/[;,.]/, 'delimiter'],
          [/[=><!~?:&|+\-*\/^%]+/, 'operator'],
        ],
        comment: [
          [/[^/*]+/, 'comment'],
          [/\*\//, 'comment', '@pop'],
          [/[/*]/, 'comment'],
        ],
        string: [
          [/[^\\"]+/, 'string'],
          [/\\./, 'string.escape'],
          [/"/, 'string', '@pop'],
        ],
      },
    })
  }

  $: if (editor && editor.getValue() !== value) editor.setValue(value)

  onMount(() => {
    let disposed = false
    let contentSubscription

    async function initialize() {
      try {
        await loadMonacoLoader()
        if (disposed) return

        const amdRequire = window.require
        if (!amdRequire) throw new Error('Monaco Editor loader did not initialize.')

        window.MonacoEnvironment = {
          getWorkerUrl: () =>
            `data:text/javascript;charset=utf-8,${encodeURIComponent(
              `self.MonacoEnvironment={baseUrl:"${monacoBaseUrl}/"};importScripts("${monacoBaseUrl}/base/worker/workerMain.js");`,
            )}`,
        }
        amdRequire.config({ paths: { vs: monacoBaseUrl } })
        amdRequire(
          ['vs/editor/editor.main'],
          () => {
            if (disposed || !editorContainer || !window.monaco) return

            const monaco = window.monaco
            registerGlslLanguage(monaco)
            editor = monaco.editor.create(editorContainer, {
              value,
              language: 'glsl',
              theme: 'vs-dark',
              ariaLabel: 'GLSL fragment shader editor',
              automaticLayout: true,
              fontSize: 13,
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              wordWrap: 'on',
            })
            contentSubscription = editor.onDidChangeModelContent(() => {
              value = editor.getValue()
              onChange()
            })
            loading = false
          },
          (error) => {
            if (disposed) return
            errorMessage = error instanceof Error ? error.message : String(error)
            loading = false
          },
        )
      } catch (error) {
        if (disposed) return
        errorMessage = error instanceof Error ? error.message : String(error)
        loading = false
      }
    }

    void initialize()

    return () => {
      disposed = true
      contentSubscription?.dispose()
      editor?.dispose()
    }
  })
</script>

<div class="editor-container" bind:this={editorContainer}>
  {#if loading}
    <p class="editor-message">Loading Monaco Editor…</p>
  {:else if errorMessage}
    <p class="editor-message error" role="alert">{errorMessage}</p>
  {/if}
</div>

<style>
  .editor-container {
    position: relative;
    flex: 1;
    width: 100%;
    min-height: 0;
    overflow: hidden;
    border: 1px solid #303033;
    border-radius: 3px;
    background: #0c0d0f;
  }

  .editor-message {
    margin: 0;
    padding: 18px;
    color: #a7a6a3;
    font: 12px/1.5 "Segoe UI Mono", Consolas, monospace;
  }

  .editor-message.error {
    color: #ffb4a7;
  }

  @media (max-width: 760px) {
    .editor-container {
      flex: none;
      height: clamp(320px, 62vh, 640px);
      min-height: 320px;
    }
  }
</style>
