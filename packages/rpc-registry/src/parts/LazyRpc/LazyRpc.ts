import type { Rpc } from '@lvce-editor/rpc'
import type { RpcResult } from '../RpcResult/RpcResult.ts'

export interface LazyRpc {
  readonly dispose: () => Promise<void>
  readonly invoke: (method: string, ...params: readonly unknown[]) => Promise<RpcResult>
  readonly invokeAndTransfer: (method: string, ...params: readonly unknown[]) => Promise<RpcResult>
  readonly onDidReset: (listener: (reason: unknown) => void) => () => void
  readonly reset: (reason?: unknown) => Promise<void>
  readonly setFactory: (value: () => Promise<Rpc>) => void
}
