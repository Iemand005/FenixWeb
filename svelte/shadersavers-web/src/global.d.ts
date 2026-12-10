interface Window {
  Module?: {
    canvas: HTMLCanvasElement
    locateFile?: (path: string) => string
    print?: (...args: unknown[]) => void
    printErr?: (...args: unknown[]) => void
    ccall?: (
      identifier: string,
      returnType: string | null,
      argumentTypes: string[],
      args: (string | number | boolean | null)[],
    ) => number | string | null
    setStatus?: (message: string) => void
    monitorRunDependencies?: (remaining: number) => void
    onRuntimeInitialized?: () => void
    onAbort?: (reason: unknown) => void
    _ShaderSaverStop?: () => void
  }
}
