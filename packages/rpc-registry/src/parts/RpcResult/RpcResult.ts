import type { Rpc } from '@lvce-editor/rpc'

// RPC methods return values through a shared transport. Use its result type so untyped callers keep their existing contract.
export type RpcResult = Awaited<ReturnType<Rpc['invoke']>>
