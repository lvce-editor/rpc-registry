import type { RpcResult } from '../RpcResult/RpcResult.ts'
import * as RpcFactory from '../RpcFactory/RpcFactory.ts'

export const { dispose, invoke, invokeAndTransfer, registerMockRpc, set } = RpcFactory.create(6006)

export const create = async (options: unknown): Promise<RpcResult> => {
  return invoke('ChatDebug.create', options)
}

export const loadContent = async (options: unknown): Promise<RpcResult> => {
  return invoke('ChatDebug.loadContent', options)
}
