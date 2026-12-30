// ── snapshot：会话快照取数（轮询 / 可见性 / 网络 / 宿主连接恢复）──────
function isHidden(): boolean {
  return typeof document !== 'undefined' && document.visibilityState === 'hidden'
}

interface PollerHandlers {
  onSnapshot: (snapshot: StatusSnapshot, receivedAt: number, latencyMs: number) => void
  onFailure: (message: string, latencyMs: number) => void
  onOffline: () => void
}

class SnapshotPoller {
  private disposed = false
  private timer: ReturnType<typeof setTimeout> | null = null
  private controller: AbortController | null = null
  private seq = 0
  private lastSuccessAt = 0
  private offlineFlag = false
  private readonly cleanups: Array<() => void> = []

  constructor(
    private readonly sessionId: string,
    private readonly pollMs: number,
    private readonly runtime: DockRuntime,
    private readonly handlers: PollerHandlers,
  ) {}

  start(): void {
    this.bindConnection()
    this.cleanups.push(this.runtime.subscribeReset(() => this.trigger()))
    if (typeof window !== 'undefined') {
      this.addWindow('online', () => this.trigger())
      this.addWindow('offline', () => this.markOffline())
      this.addWindow('focus', () => this.trigger())
      this.addWindow('pageshow', () => this.trigger())
    }
    if (typeof document !== 'undefined') {
      const handler = (): void => this.onVisibility()
      document.addEventListener('visibilitychange', handler)
      this.cleanups.push(() => document.removeEventListener('visibilitychange', handler))
    }
    const disconnected =
      this.runtime.connection?.state?.getSnapshot?.() === 'disconnected' ||
      (typeof navigator !== 'undefined' && navigator.onLine === false)
    if (disconnected) this.markOffline()
    if (!isHidden()) void this.refresh()
  }

  stop(): void {
    this.disposed = true
    this.clearTimer()
    if (this.controller !== null) this.controller.abort()
    this.controller = null
    for (const cleanup of this.cleanups.splice(0)) {
      try {
        cleanup()
      } catch {
        // cleanup errors never escape
      }
    }
  }

  private clearTimer(): void {
    if (this.timer === null) return
    clearTimeout(this.timer)
    this.timer = null
  }

  private addWindow(event: string, handler: () => void): void {
    window.addEventListener(event, handler)
    this.cleanups.push(() => window.removeEventListener(event, handler))
  }

  private bindConnection(): void {
    const connection = this.runtime.connection
    if (connection === null || connection === undefined) return
    const offState = connection.state?.subscribe?.(() => {
      const current = connection.state?.getSnapshot?.()
      if (current === 'disconnected') this.markOffline()
      else if (current === 'connected') this.trigger()
    })
    if (typeof offState === 'function') this.cleanups.push(offState)
    const offGeneration = connection.generation?.subscribe?.(() => {
      if (connection.state?.getSnapshot?.() !== 'disconnected') this.trigger()
    })
    if (typeof offGeneration === 'function') this.cleanups.push(offGeneration)
  }

  private markOffline(): void {
    this.offlineFlag = true
    if (!this.disposed) this.handlers.onOffline()
  }

  private trigger(): void {
    if (this.disposed || isHidden()) return
    void this.refresh()
  }

  private onVisibility(): void {
    if (this.disposed) return
    if (isHidden()) {
      this.clearTimer()
      return
    }
    const stale = Date.now() - this.lastSuccessAt >= this.pollMs
    if (stale || this.offlineFlag) this.trigger()
    else this.schedule()
  }

  private schedule(): void {
    if (this.disposed || isHidden()) return
    this.clearTimer()
    const delay = this.offlineFlag ? Math.max(this.pollMs, 10000) : this.pollMs
    this.timer = setTimeout(() => {
      this.timer = null
      void this.refresh()
    }, delay)
  }

  private isStale(mySeq: number): boolean {
    return this.disposed || mySeq !== this.seq
  }

  private beginRequest(): { ac: AbortController; mySeq: number } {
    this.clearTimer()
    if (this.controller !== null) this.controller.abort()
    const ac = new AbortController()
    this.controller = ac
    return { ac, mySeq: ++this.seq }
  }

  private async refresh(): Promise<void> {
    if (this.disposed) return
    const { ac, mySeq } = this.beginRequest()
    const startedAt = Date.now()
    try {
      const snapshot = await apiFetchSnapshot(this.sessionId, ac.signal)
      if (this.isStale(mySeq)) return
      this.lastSuccessAt = Date.now()
      const latencyMs = Math.max(0, this.lastSuccessAt - startedAt)
      this.offlineFlag = false
      this.handlers.onSnapshot(snapshot, this.lastSuccessAt, latencyMs)
    } catch (error) {
      if (this.isStale(mySeq)) return
      this.offlineFlag = true
      this.handlers.onFailure(errorText(error), Math.max(0, Date.now() - startedAt))
    } finally {
      if (this.controller === ac) this.controller = null
      if (!this.isStale(mySeq)) this.schedule()
    }
  }
}

function useSnapshot(sessionId: string, pollMs: number, runtime: DockRuntime): SnapshotState {
  const connection = runtime.connection
  const initialOffline =
    (typeof navigator !== 'undefined' && navigator.onLine === false) ||
    connection?.state?.getSnapshot?.() === 'disconnected'
  const [state, setState] = useState<SnapshotState>(() => ({
    snapshot: null,
    offline: initialOffline,
    receivedAt: 0,
    loading: true,
    error: '',
    latencyMs: null,
  }))

  useEffect(() => {
    if (sessionId === '') return
    const poller = new SnapshotPoller(sessionId, pollMs, runtime, {
      onSnapshot: (snapshot, receivedAt, latencyMs) =>
        setState({ snapshot, offline: false, receivedAt, loading: false, error: '', latencyMs }),
      onFailure: (message, latencyMs) =>
        setState((prev) => ({ ...prev, offline: true, loading: false, error: message, latencyMs })),
      onOffline: () => setState((prev) => (prev.offline ? prev : { ...prev, offline: true, loading: false })),
    })
    poller.start()
    return () => poller.stop()
  }, [sessionId, pollMs, runtime])

  useEffect(() => {
    setRuntimeState({ snapshot: state.snapshot, offline: state.offline, receivedAt: state.receivedAt })
  }, [state.snapshot, state.offline, state.receivedAt])

  return state
}
