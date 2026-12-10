interface Window {
  Module?: {
    canvas: HTMLCanvasElement
    locateFile?: (path: string) => string
    print?: (...args: unknown[]) => void
    printErr?: (...args: unknown[]) => void
    setStatus?: (message: string) => void
    monitorRunDependencies?: (remaining: number) => void
    onRuntimeInitialized?: () => void
    onAbort?: (reason: unknown) => void
  }
}
