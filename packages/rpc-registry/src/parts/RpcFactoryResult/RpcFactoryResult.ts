import type { Rpc } from '@lvce-editor/rpc'
import type { DisposableMockRpc } from '../DisposableMockRpc/DisposableMockRpc.ts'
import type { RpcResult } from '../RpcResult/RpcResult.ts'

export interface RpcFactoryResult {
  readonly dispose: () => Promise<void>
  readonly invoke: (method: string, ...params: readonly unknown[]) => Promise<RpcResult>
  readonly invokeAndTransfer: (method: string, ...params: readonly unknown[]) => Promise<RpcResult>
  readonly isConnected: () => boolean
  readonly registerMockRpc: (commandMap: Record<string, unknown>) => DisposableMockRpc
  readonly set: (rpc: Rpc) => void
}
