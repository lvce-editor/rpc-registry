import { RpcId } from '@lvce-editor/constants'
import type { RpcResult } from '../RpcResult/RpcResult.ts'
import * as RpcFactory from '../RpcFactory/RpcFactory.ts'

export const { dispose, invoke, invokeAndTransfer, registerMockRpc, set } = RpcFactory.create(RpcId.ChatNetworkWorker)

export const makeApiRequest = async (options: unknown): Promise<RpcResult> => {
  return invoke('ChatNetwork.makeApiRequest', options)
}

export const makeStreamingApiRequest = async (options: unknown): Promise<RpcResult> => {
  return invoke('ChatNetwork.makeStreamingApiRequest', options)
}
