import { RpcId } from '@lvce-editor/constants'
import type { RpcResult } from '../RpcResult/RpcResult.ts'
import * as RpcFactory from '../RpcFactory/RpcFactory.ts'

export const { dispose, invoke, invokeAndTransfer, registerMockRpc, set } = RpcFactory.create(RpcId.MarkdownWorker)

export const tokenizeIncremental = (
  uid: number,
  languageId: string,
  oldLine: string,
  newLine: string,
  rowIndex: number,
  minLineY: number,
): Promise<readonly RpcResult[]> => {
  return invoke('TokenizeIncremental.tokenizeIncremental', uid, languageId, oldLine, newLine, rowIndex, minLineY)
}

export const getTokensViewPort = (
  slimEditor: unknown,
  startLineIndex: number,
  endLineIndex: number,
  hasLinesToSend: boolean,
  id: unknown,
  linesToSend: unknown,
): Promise<readonly RpcResult[]> => {
  return invoke('GetTokensViewport.getTokensViewport', slimEditor, startLineIndex, endLineIndex, hasLinesToSend, id, linesToSend)
}

export const loadTokenizer = (languageId: string, tokenizerPath: string): Promise<RpcResult> => {
  return invoke('Tokenizer.load', languageId, tokenizerPath)
}
