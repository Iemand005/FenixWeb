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
    <a class="wordmark" href="./" aria-label="Fenix ShaderSavers home">
      FENIX<span> / SHADERSAVERS</span>
    </a>
    <span class="platform">REAL-TIME GRAPHICS <i></i> WEBGL 2</span>
  </header>

  <section class="intro">
    <p class="eyebrow">FRAGMENT STUDY <span>001</span></p>
    <h1>Color in<br /><span>constant motion.</span></h1>
    <p class="summary">
      A live shader rendered in your browser. No video, no frames—just pixels.
    </p>
  </section>

  <ShaderCanvas />

  <footer>
    <span>FENIX / SHADERSAVERS</span>
    <span>SDL3 <i></i> WEBGL 2</span>
  </footer>
</main>
