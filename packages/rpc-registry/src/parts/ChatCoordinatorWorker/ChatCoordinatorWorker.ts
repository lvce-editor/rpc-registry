import type { RpcResult } from '../RpcResult/RpcResult.ts'
import * as RpcFactory from '../RpcFactory/RpcFactory.ts'

export const { dispose, invoke, invokeAndTransfer, registerMockRpc, set } = RpcFactory.create(6008)

export const makeApiRequest = async (options: unknown): Promise<RpcResult> => {
  return invoke('ChatNetwork.makeApiRequest', options)
}

export const makeStreamingApiRequest = async (options: unknown): Promise<RpcResult> => {
  return invoke('ChatNetwork.makeStreamingApiRequest', options)
}
