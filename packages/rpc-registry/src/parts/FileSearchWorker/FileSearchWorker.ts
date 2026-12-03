import type { RpcResult } from '../RpcResult/RpcResult.ts'
import * as RpcFactory from '../RpcFactory/RpcFactory.ts'

export const { dispose, invoke, invokeAndTransfer, set } = RpcFactory.create(7013)

export const showQuickInput = async (options: unknown): Promise<RpcResult> => {
  return invoke('QuickPick.showQuickInput', options)
}
