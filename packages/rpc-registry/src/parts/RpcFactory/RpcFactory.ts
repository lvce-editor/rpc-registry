/* eslint-disable  @typescript-eslint/explicit-function-return-type */
import { createMockRpc } from '@lvce-editor/rpc'
import type { DisposableMockRpc } from '../DisposableMockRpc/DisposableMockRpc.ts'
import type { RpcFactoryResult } from '../RpcFactoryResult/RpcFactoryResult.ts'
import * as RpcRegistry from '../RpcRegistry/RpcRegistry.ts'

export const create = (rpcId: number): RpcFactoryResult => {
  return {
    async dispose() {
      const rpc = RpcRegistry.get(rpcId)
      await rpc.dispose()
    },
    invoke(method, ...params) {
      const rpc = RpcRegistry.get(rpcId)
      return rpc.invoke(method, ...params)
    },
    invokeAndTransfer(method, ...params) {
      const rpc = RpcRegistry.get(rpcId)
      return rpc.invokeAndTransfer(method, ...params)
    },
    registerMockRpc(commandMap): DisposableMockRpc {
      const mockRpc = createMockRpc({ commandMap }) as DisposableMockRpc
      RpcRegistry.set(rpcId, mockRpc)
      mockRpc[Symbol.dispose] = (): void => {
        RpcRegistry.remove(rpcId)
      }
      return mockRpc
    },
    set(rpc) {
      RpcRegistry.set(rpcId, rpc)
    },
  }
}
