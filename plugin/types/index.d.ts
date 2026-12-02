export type Limit = { kind: string; percentUsed: number; resetsAt?: string }

declare module 'claude-code' {
  interface PluginState {
    'dot-workshop': {
      isWorking: boolean
      limits: Shaped<Limit[]>
      sid: string
    }
  }
}
