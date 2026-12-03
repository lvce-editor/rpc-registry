import type { RpcResult } from '../RpcResult/RpcResult.ts'
import * as RpcFactory from '../RpcFactory/RpcFactory.ts'

export const { dispose, invoke, invokeAndTransfer, registerMockRpc, set } = RpcFactory.create(6040)

export const createOauthServer = async (options: unknown): Promise<RpcResult> => {
  return invoke('OAuthServer.create', options)
}

export const disposeOauthServer = async (options: unknown): Promise<RpcResult> => {
  return invoke('OAuthServer.dispose', options)
}

export const getCode = async (): Promise<void> => {
  return invoke('OAuthServer.getCode')
}
