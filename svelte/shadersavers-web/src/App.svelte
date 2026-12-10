<script>
  import ShaderCanvas from './lib/ShaderCanvas.svelte'
</script>

<svelte:head>
  <title>ShaderSavers — Fenix</title>
  <meta
    name="description"
    content="A real-time WebGL shader showcase from Fenix."
  />
</svelte:head>

<main>
  <header class="topbar">
  </header>

  <ShaderCanvas />

  <footer>
    <span>FENIX / SHADERSAVERS</span>
    <span>SDL3 <i></i> WEBGL 2</span>
  </footer>
</main>
