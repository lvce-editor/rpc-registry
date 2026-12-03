import { RpcId } from '@lvce-editor/constants'
import type { RpcResult } from '../RpcResult/RpcResult.ts'
import * as RpcFactory from '../RpcFactory/RpcFactory.ts'

export const { dispose, invoke, invokeAndTransfer, registerMockRpc, set } = RpcFactory.create(RpcId.OpenerWorker)

export const enableMemoryOpener = async (): Promise<void> => {
  return invoke('Open.enableMemoryOpener')
}

export const openExternal = async (url: string): Promise<void> => {
  return invoke('Open.openExternal', url)
}

export const openUrl = async (url: string, platform: number): Promise<void> => {
  return invoke('Open.openUrl', url, platform)
}

export const readOpenedUrl = async (): Promise<string> => {
  return invoke('Open.readOpenedUrl')
}

export const showSaveDialog = async (title: string, options: readonly string[]): Promise<RpcResult> => {
  return invoke('Open.showSaveDialog', title, options)
}
