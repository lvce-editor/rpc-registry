import { RpcId } from '@lvce-editor/constants'
import type { RpcResult } from '../RpcResult/RpcResult.ts'
import * as RpcFactory from '../RpcFactory/RpcFactory.ts'

export const { dispose, invoke, invokeAndTransfer, registerMockRpc, set } = RpcFactory.create(RpcId.TextSearchWorker)

export const getIncrementalResults = async (searchId: string, minLineY: number, maxLineY: number): Promise<RpcResult> => {
  return invoke('TextSearch.getIncrementalResults', searchId, minLineY, maxLineY)
}

export const getPullResults = async (searchId: string): Promise<RpcResult> => {
  return invoke('TextSearch.getPullResults', searchId)
}

export const search = async (...args: readonly unknown[]): Promise<RpcResult> => {
  return invoke('TextSearch.search', ...args)
}

export const searchIncremental = async (...args: readonly unknown[]): Promise<RpcResult> => {
  return invoke('TextSearch.searchIncremental', ...args)
}
