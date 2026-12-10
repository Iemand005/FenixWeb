interface Window {
  require?: {
    config: (options: { paths: Record<string, string> }) => void
    (
      modules: string[],
      callback: () => void,
      errorCallback?: (error: Error) => void,
    ): void
  }
  monaco?: {
    languages: {
      register: (language: { id: string }) => void
      setMonarchTokensProvider: (id: string, language: Record<string, unknown>) => void
    }
    editor: {
      create: (
        container: HTMLElement,
        options: Record<string, unknown>,
      ) => {
        getValue: () => string
        setValue: (value: string) => void
        onDidChangeModelContent: (listener: () => void) => { dispose: () => void }
        dispose: () => void
      }
    }
  }
  MonacoEnvironment?: {
    getWorkerUrl: (moduleId: string, label: string) => string
  }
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
