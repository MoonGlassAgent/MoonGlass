/**
 * 单飞 + 尾随合并加载器：
 * - schedule(delayMs)：事件风暴去抖合并，只保留最后一次定时触发；
 * - 进行中再次触发仅置 pending 标志，当前轮完成后最多补跑一次最新加载；
 * - runNow() 立即执行（取消未到期去抖），用于首屏、手动刷新与保活面板恢复激活补拉。
 */
export class TrailingSingleFlight {
  private running = false
  private pending = false
  private timer: ReturnType<typeof setTimeout> | null = null
  private disposed = false

  constructor(
    private readonly task: (forceRefresh?: boolean) => Promise<void> | void,
    private readonly onError?: (reason: unknown) => void
  ) {}

  isRunning(): boolean {
    return this.running
  }

  schedule(delayMs = 500): void {
    if (this.disposed) return
    if (this.timer !== null) clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      this.timer = null
      void this.run(false).catch(() => undefined)
    }, delayMs)
  }

  async runNow(forceRefresh = false): Promise<void> {
    if (this.disposed) return
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
    return this.run(forceRefresh)
  }

  private async run(forceRefresh: boolean): Promise<void> {
    if (this.disposed) return
    if (this.running) {
      this.pending = true
      return
    }
    this.running = true
    try {
      await this.task(forceRefresh)
    } catch (reason) {
      this.onError?.(reason)
      throw reason
    } finally {
      this.running = false
    }
    if (!this.disposed && this.pending) {
      this.pending = false
      await this.run(false)
    }
  }

  dispose(): void {
    this.disposed = true
    this.pending = false
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
  }
}
