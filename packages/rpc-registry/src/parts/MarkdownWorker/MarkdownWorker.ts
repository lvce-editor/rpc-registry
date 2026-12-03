import { RpcId } from '@lvce-editor/constants'
import type { RpcResult } from '../RpcResult/RpcResult.ts'
import * as RpcFactory from '../RpcFactory/RpcFactory.ts'

export const { dispose, invoke, invokeAndTransfer, registerMockRpc, set } = RpcFactory.create(RpcId.MarkdownWorker)

export const getVirtualDom = async (html: string): Promise<readonly RpcResult[]> => {
  return invoke('Markdown.getVirtualDom', html)
}

export const render = async (markdown: string, options?: unknown): Promise<string> => {
  return invoke('Markdown.render', markdown, options)
}
