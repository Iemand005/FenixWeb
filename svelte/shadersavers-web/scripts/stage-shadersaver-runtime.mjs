import { copyFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const appDirectory = fileURLToPath(new URL('..', import.meta.url))
const runtimeDirectory = resolve(appDirectory, '../../docs/ShaderSaver')
const publicDirectory = resolve(appDirectory, 'public')
const runtimeFiles = ['ShaderSaver.js', 'ShaderSaver.wasm', 'ShaderSaver.data']

for (const file of runtimeFiles) {
  const source = resolve(runtimeDirectory, file)
  const destination = resolve(publicDirectory, file)
  if (existsSync(source)) {
    copyFileSync(source, destination)
  } else if (!existsSync(destination)) {
    throw new Error(
      `Missing ${source}. Build ShaderSaver with ` +
        '`cmake --build --preset Emscripten-Release --target ShaderSaver` first.',
    )
  }
}
