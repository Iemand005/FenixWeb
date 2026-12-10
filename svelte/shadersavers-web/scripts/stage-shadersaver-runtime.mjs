import { copyFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const appDirectory = fileURLToPath(new URL('..', import.meta.url))
const runtimeDirectory = resolve(appDirectory, '../../docs/ShaderSaver')
const publicDirectory = resolve(appDirectory, 'public')
const runtimeFiles = ['ShaderSaver.js', 'ShaderSaver.wasm', 'ShaderSaver.data']
const fragmentShader = resolve(appDirectory, '../../../ShaderSavers/FragmentShaderES.glsl')

for (const file of runtimeFiles) {
  const source = resolve(runtimeDirectory, file)
  if (!existsSync(source)) {
    throw new Error(
      `Missing ${source}. Build ShaderSaver with ` +
        '`cmake --build --preset Emscripten-Release --target ShaderSaver` first.',
    )
  }
}

for (const file of runtimeFiles) {
  copyFileSync(resolve(runtimeDirectory, file), resolve(publicDirectory, file))
}

if (!existsSync(fragmentShader)) {
  throw new Error(`Missing default fragment shader: ${fragmentShader}`)
}

copyFileSync(fragmentShader, resolve(publicDirectory, 'FragmentShaderES.glsl'))
