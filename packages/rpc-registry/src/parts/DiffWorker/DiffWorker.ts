import type { RpcResult } from '../RpcResult/RpcResult.ts'
import * as RpcFactory from '../RpcFactory/RpcFactory.ts'

export const { dispose, invoke, invokeAndTransfer, registerMockRpc, set } = RpcFactory.create(218_933)

export const execute = async (name: string, rawArguments: unknown, options: unknown): Promise<RpcResult> => {
  return invoke('Diff.execute', name, rawArguments, options)
}

export const getTools = async (): Promise<readonly RpcResult[]> => {
  return invoke('Diff.getTools')
}
