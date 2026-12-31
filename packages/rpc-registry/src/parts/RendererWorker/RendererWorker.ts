import * as Assert from '@lvce-editor/assert'
import { InputSource, RpcId } from '@lvce-editor/constants'
import { LazyTransferMessagePortRpcParent, PlainMessagePortRpc, WebWorkerRpcClient, type Rpc } from '@lvce-editor/rpc'
import type { RpcResult } from '../RpcResult/RpcResult.ts'
import type { WidgetLifecycleAttachRequest, WidgetLifecycleRemoveRequest } from '../WidgetLifecycleRequest/WidgetLifecycleRequest.ts'
import * as AuthProcess from '../AuthProcess/AuthProcess.ts'
import * as CacheWorker from '../CacheWorker/CacheWorker.ts'
import * as ClipBoardWorker from '../ClipBoardWorker/ClipBoardWorker.ts'
import * as DialogWorker from '../DialogWorker/DialogWorker.ts'
import * as DragAndDropWorker from '../DragAndDropWorker/DragAndDropWorker.ts'
import * as EditorWorker from '../EditorWorker/EditorWorker.ts'
import * as ErrorWorker from '../ErrorWorker/ErrorWorker.ts'
import * as ExtensionManagementWorker from '../ExtensionManagementWorker/ExtensionManagementWorker.ts'
import * as FileSystemWorker from '../FileSystemWorker/FileSystemWorker.ts'
import * as MainAreaWorker from '../MainAreaWorker/MainAreaWorker.ts'
import * as MainProcess from '../MainProcess/MainProcess.ts'
import * as OpenerWorker from '../OpenerWorker/OpenerWorker.ts'
import * as ProcessExplorer from '../ProcessExplorer/ProcessExplorer.ts'
import * as RpcFactory from '../RpcFactory/RpcFactory.ts'
import * as TextMeasurementWorker from '../TextMeasurementWorker/TextMeasurementWorker.ts'

export const { dispose, invoke, invokeAndTransfer, registerMockRpc, set } = RpcFactory.create(RpcId.RendererWorker)

export const initializeRendererWorkerForWorker = async (commandMap: Readonly<Record<string, (...args: never[]) => unknown>>): Promise<void> => {
  const rpc = await WebWorkerRpcClient.create({ commandMap })
  set(rpc)
}

const createAuthProcessRpc = (create: () => Promise<Rpc>): Rpc => {
  let pending: Promise<Rpc> | undefined
  const get = (): Promise<Rpc> => {
    if (!pending) {
      pending = create()
    }
    return pending
  }
  return {
    async dispose(): Promise<void> {
      const previous = pending
      pending = undefined
      if (!previous) {
        return
      }
      const rpc = await previous
      await rpc.dispose()
    },
    async invoke(method: string, ...params: readonly unknown[]): Promise<unknown> {
      const rpc = await get()
      return rpc.invoke(method, ...params)
    },
    async invokeAndTransfer(method: string, ...params: readonly unknown[]): Promise<unknown> {
      const rpc = await get()
      return rpc.invokeAndTransfer(method, ...params)
    },
    send(method: string, ...params: readonly unknown[]): void {
      void get().then((rpc) => rpc.send(method, ...params))
    },
  }
}

export const initializeAuthProcess = async (): Promise<void> => {
  const rpc = createAuthProcessRpc(async () => {
    const { port1, port2 } = new MessageChannel()
    let resolveClosed!: (error: Error) => void
    // Promise.withResolvers requires Node 22, while this package supports Node 16.
    // eslint-disable-next-line unicorn/prefer-promise-with-resolvers
    const closed = new Promise<Error>((resolve) => {
      resolveClosed = resolve
    })
    const handleClose = (): void => resolveClosed(new Error('Auth process connection closed'))
    port2.addEventListener('close', handleClose, { once: true })
    const failOnClose = async (): Promise<never> => {
      throw await closed
    }
    const raceClose = (promise: Readonly<Promise<unknown>>): Promise<unknown> => Promise.race([promise, failOnClose()])
    try {
      await raceClose(
        invokeAndTransfer(
          'SendMessagePortToExtensionHostWorker.sendMessagePortToSharedProcess',
          port1,
          'HandleMessagePortForAuthProcess.handleMessagePortForAuthProcess',
        ),
      )
      const messagePortRpc = await PlainMessagePortRpc.create({ commandMap: {}, messagePort: port2 })
      return {
        async dispose(): Promise<void> {
          handleClose()
          port2.removeEventListener('close', handleClose)
          await messagePortRpc.dispose()
        },
        invoke: (method: string, ...params: readonly unknown[]): Promise<unknown> => raceClose(messagePortRpc.invoke(method, ...params)),
        invokeAndTransfer: (method: string, ...params: readonly unknown[]): Promise<unknown> =>
          raceClose(messagePortRpc.invokeAndTransfer(method, ...params)),
        send: messagePortRpc.send,
      }
    } catch (error) {
      port2.removeEventListener('close', handleClose)
      port1.close()
      port2.close()
      throw error
    }
  })
  AuthProcess.set(rpc)
}

const initializeLazyTransferPortRpc = async (sendPort: (port: MessagePort) => Promise<void>, setRpc: (rpc: Rpc) => void): Promise<void> => {
  const rpc = await LazyTransferMessagePortRpcParent.create({
    commandMap: {},
    async send(port: MessagePort): Promise<void> {
      try {
        await sendPort(port)
      } catch (error) {
        // The lazy RPC retains a failed connection promise. Register a fresh one so the next call can retry.
        await initializeLazyTransferPortRpc(sendPort, setRpc)
        throw error
      }
    },
  })
  setRpc(rpc)
}

export const initializeMainProcess = async (): Promise<void> => {
  await initializeLazyTransferPortRpc(async (port: MessagePort): Promise<void> => {
    await invokeAndTransfer(
      'SendMessagePortToMainProcess.sendMessagePortToMainProcess',
      port,
      'HandleElectronMessagePort.handleElectronMessagePort',
      0,
    )
  }, MainProcess.set)
}

export const initializeErrorWorkerForWorker = async (sourceId: number = RpcId.TestWorker): Promise<void> => {
  await initializeLazyTransferPortRpc((port: MessagePort) => sendMessagePortToErrorWorker(port, sourceId), ErrorWorker.set)
}

export const initializeMainAreaWorkerForWorker = async (sourceId: number = RpcId.TestWorker): Promise<void> => {
  await initializeLazyTransferPortRpc(
    (port: MessagePort) =>
      invokeAndTransfer(
        'SendMessagePortToExtensionHostWorker.sendMessagePortToMainAreaWorker',
        port,
        'MainArea.handleTestWorkerMessagePort',
        sourceId,
      ),
    MainAreaWorker.set,
  )
}

export const initializeDragAndDropWorker = async (): Promise<void> => {
  await initializeLazyTransferPortRpc(sendMessagePortToDragAndDropWorker, DragAndDropWorker.set)
}

export const allocateWidgetRendererId = async (): Promise<number> => {
  return invoke('WidgetLifecycle.allocateRendererId')
}

export const attachWidget = async (request: WidgetLifecycleAttachRequest): Promise<boolean> => {
  return invoke('WidgetLifecycle.attach', request)
}

export const removeWidget = async (request: WidgetLifecycleRemoveRequest): Promise<void> => {
  await invoke('WidgetLifecycle.remove', request)
}

export const removeWidgets = async (requests: readonly WidgetLifecycleRemoveRequest[]): Promise<void> => {
  await invoke('WidgetLifecycle.removeMany', requests)
}

export const updateWidget = async (request: WidgetLifecycleAttachRequest): Promise<boolean> => {
  return invoke('WidgetLifecycle.update', request)
}

export const searchFileHtml = async (uri: string): Promise<readonly string[]> => {
  return invoke('ExtensionHost.searchFileWithHtml', uri)
}

export const getFilePathElectron = async (file: File): Promise<string> => {
  return invoke('FileSystemHandle.getFilePathElectron', file)
}

export const handleModifiedStatusChange = async (uri: string, modified: boolean): Promise<void> => {
  return invoke('Main.handleModifiedStatusChange', uri, modified)
}

/**
@deprecated
*/
export const showContextMenu = async (x: number, y: number, id: number, ...args: readonly unknown[]): Promise<void> => {
  return invoke('ContextMenu.show', x, y, id, ...args)
}

export const showContextMenu2 = async (uid: number, menuId: unknown, x: number, y: number, args: unknown): Promise<void> => {
  Assert.number(uid)
  Assert.number(menuId)
  Assert.number(x)
  Assert.number(y)
  await invoke('ContextMenu.show2', uid, menuId, x, y, args)
}

export const getElectronVersion = async (): Promise<string> => {
  return invoke('Process.getElectronVersion')
}

export const applyBulkReplacement = async (bulkEdits: readonly unknown[]): Promise<void> => {
  await invoke('BulkReplacement.applyBulkReplacement', bulkEdits)
}

export const setColorTheme = async (id: string): Promise<string> => {
  return invoke(/* ColorTheme.setColorTheme */ 'ColorTheme.setColorTheme', /* colorThemeId */ id)
}

export const getNodeVersion = async (): Promise<string> => {
  return invoke('Process.getNodeVersion')
}

export const getBadgeCounts = async (): Promise<string> => {
  return invoke('Layout.getBadgeCounts')
}

export const getChromeVersion = async (): Promise<string> => {
  return invoke('Process.getChromeVersion')
}
export const getV8Version = async (): Promise<string> => {
  return invoke('Process.getV8Version')
}

export interface ComponentInfo {
  readonly displayName: string
  readonly domAvailable: boolean
  readonly editable: boolean
  readonly moduleId: string
  readonly uid: number
}

export const getComponents = async (): Promise<readonly ComponentInfo[]> => {
  return invoke('ComponentState.getComponents')
}

export interface FileHandleTransportItem {
  readonly kind: 'file' | 'file-legacy'
  readonly path?: string
  readonly value: File | FileSystemHandle
}

export const getFileHandles = async (fileIds: readonly number[]): Promise<readonly FileHandleTransportItem[]> => {
  return invoke('FileHandles.get', fileIds)
}

export type DropDataFormat = 'file' | 'fileSystemHandle' | 'string'

export interface DropDataOptions {
  readonly formats: readonly DropDataFormat[]
  readonly includeElectronFilePaths: boolean
}

export interface DropDataStringItem {
  readonly index: number
  readonly kind: 'string'
  readonly type: string
  readonly value: string
}

export interface DropDataFileItem {
  readonly electronFilePath?: string
  readonly file?: File
  readonly fileSystemHandle?: FileSystemHandle
  readonly index: number
  readonly kind: 'file'
  readonly name: string
  readonly type: string
}

export type DropDataItem = DropDataFileItem | DropDataStringItem

export const getDropData = async (dropId: number, options: DropDataOptions): Promise<readonly DropDataItem[]> => {
  return invoke('DropData.get', dropId, options)
}

export const setWorkspacePath = async (path: string): Promise<void> => {
  await invoke('Workspace.setPath', path)
}

export const registerWebViewInterceptor = async (id: number, port: MessagePort): Promise<void> => {
  await invokeAndTransfer('WebView.registerInterceptor', id, port)
}

export const unregisterWebViewInterceptor = async (id: number): Promise<void> => {
  await invoke('WebView.unregisterInterceptor', id)
}

export const sendMessagePortToEditorWorker = async (port: MessagePort, rpcId: number): Promise<void> => {
  const command = 'HandleMessagePort.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToEditorWorker', port, command, rpcId)
}

export const sendMessagePortToSettingsWorker = async (port: MessagePort, rpcId: number): Promise<void> => {
  const command = 'HandleMessagePort.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToSettingsWorker', port, command, rpcId)
}

export const sendMessagePortToClipBoardWorker = async (port: MessagePort, rpcId: number): Promise<void> => {
  const command = 'ClipBoard.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToClipBoardWorker', port, command, rpcId)
}

export const sendMessagePortToDragAndDropWorker = async (port: MessagePort): Promise<void> => {
  const command = 'DragAndDrop.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToRendererProcess', port, command)
}

export const sendMessagePortToOpenerWorker = async (port: MessagePort, rpcId: number): Promise<void> => {
  const command = 'HandleMessagePort.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToOpenerWorker', port, command, rpcId)
}

export const sendMessagePortToChatMathWorker = async (port: MessagePort, rpcId: number): Promise<void> => {
  const command = 'HandleMessagePort.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToChatMathWorker', port, command, rpcId)
}

export const sendMessagePortToChatCoordinatorWorker = async (port: MessagePort, rpcId: number): Promise<void> => {
  const command = 'HandleMessagePort.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToChatCoordinatorWorker', port, command, rpcId)
}

export const sendMessagePortToChatMessageParsingWorker = async (port: MessagePort, rpcId: number): Promise<void> => {
  const command = 'HandleMessagePort.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToChatMessageParsingWorker', port, command, rpcId)
}

export const sendMessagePortToMainAreaWorker = async (port: MessagePort, rpcId: number): Promise<void> => {
  const command = 'MainArea.handleTestWorkerMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToMainAreaWorker', port, command, rpcId)
}

export const sendMessagePortToTerminalProcess = async (port: MessagePort, rpcId: number): Promise<void> => {
  const command = 'HandleMessagePortForTerminalProcess.handleMessagePortForTerminalProcess'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToTerminalProcess', port, command, rpcId)
}

export const sendMessagePortToTextSearchWorker = async (port: MessagePort, rpcId: number): Promise<void> => {
  const command = 'HandleMessagePort.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToTextSearchWorker', port, command, rpcId)
}

export const sendMessagePortToDialogWorker = async (port: MessagePort): Promise<void> => {
  const command = 'HandleMessagePort.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToDialogWorker', port, command)
}

export const sendMessagePortToAuthWorker = async (port: MessagePort, rpcId: number): Promise<void> => {
  const command = 'HandleMessagePort.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToAuthWorker', port, command, rpcId)
}

export const sendMessagePortToAuthProcess = async (port: MessagePort, rpcId: number): Promise<void> => {
  const command = 'HandleMessagePortForAuthProcess.handleMessagePortForAuthProcess'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToSharedProcess', port, command, rpcId)
}

export const sendMessagePortToFilePermissionProcess = async (port: MessagePort, rpcId: number): Promise<void> => {
  const command = 'HandleMessagePortForFilePermissionProcess.handleMessagePortForFilePermissionProcess'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToSharedProcess', port, command, rpcId)
}

export const sendMessagePortToErrorWorker = async (port: MessagePort, rpcId: number): Promise<void> => {
  const command = 'Errors.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToErrorWorker', port, command, rpcId)
}

export const sendMessagePortToMarkdownWorker = async (port: MessagePort, rpcId: number): Promise<void> => {
  const command = 'Markdown.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToMarkdownWorker', port, command, rpcId)
}

export const sendMessagePortToIconThemeWorker = async (port: MessagePort, rpcId: number): Promise<void> => {
  const command = 'IconTheme.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToIconThemeWorker', port, command, rpcId)
}

export const sendMessagePortToFileSystemWorker = async (port: MessagePort, rpcId: number): Promise<void> => {
  const command = 'FileSystem.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToFileSystemWorker', port, command, rpcId)
}

export const readFile = async (uri: string): Promise<string> => {
  return invoke('FileSystem.readFile', uri)
}

export const getWebViewSecret = async (key: string): Promise<string> => {
  return invoke('WebView.getSecret', key)
}

export const setWebViewPort = async (uid: number, port: MessagePort, origin: string, portType: unknown): Promise<void> => {
  return invokeAndTransfer('WebView.setPort', uid, port, origin, portType)
}

export const setFocus = (key: number): Promise<void> => {
  return invoke('Focus.setFocus', key)
}

export const getFileIcon = async (options: unknown): Promise<string> => {
  return invoke('IconTheme.getFileIcon', options)
}

export const getColorThemeNames = async (): Promise<readonly string[]> => {
  return invoke('ColorTheme.getColorThemeNames')
}

export const disableExtension = async (id: string): Promise<Error | undefined> => {
  return invoke('ExtensionManagement.disable', id)
}

export const enableExtension = async (id: string): Promise<Error | undefined> => {
  return invoke('ExtensionManagement.enable', id)
}

export const disposeEditor = async (uid: number): Promise<void> => {
  return invoke('Viewlet.dispose', uid)
}

export const handleDebugChange = async (params: unknown): Promise<void> => {
  return invoke('Run And Debug.handleChange', params)
}

export const getFolderIcon = async (options: unknown): Promise<string> => {
  return invoke('IconTheme.getFolderIcon', options)
}

export const handleWorkspaceRefresh = async (): Promise<void> => {
  return invoke('Layout.handleWorkspaceRefresh')
}

export const closeWidget = async (widgetId: string | number): Promise<void> => {
  return invoke('Viewlet.closeWidget', widgetId)
}

export const createViewlet = async (viewletModuleId: string, editorUid: number, tabId: number, bounds: unknown, uri: string): Promise<void> => {
  return invoke('Layout.createViewlet', viewletModuleId, editorUid, tabId, bounds, uri)
}

export const getViewletModuleId = async (uri: string): Promise<string> => {
  return invoke('Layout.getModuleId', uri)
}

export const showPanel = async (): Promise<void> => {
  return invoke('Layout.showPanel')
}

export const showPreview = async (): Promise<void> => {
  return invoke('Layout.showPreview')
}

export const saveEditor = async (): Promise<void> => {
  return invoke('Editor.save')
}

export const sendMessagePortToFileSearchWorker2 = async (port: MessagePort, rpcId: number = 0): Promise<void> => {
  const command = 'FileSearch.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToFileSearchWorker', port, command, rpcId)
}

export const togglePanelView = async (id: string): Promise<void> => {
  return invoke('Panel.toggleView', id)
}

export const resizeViewlet = async (uid: number, dimensions: unknown): Promise<readonly RpcResult[]> => {
  return invoke('Viewlet.resize', uid, dimensions)
}

export const sendMessagePortToFileSearchWorker = async (port: MessagePort, rpcId: number = 0): Promise<void> => {
  const command = 'QuickPick.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToFileSearchWorker', port, command, rpcId)
}

export const sendMessagePortToQuickPickWorker = async (port: MessagePort, rpcId: number = 0): Promise<void> => {
  const command = 'QuickPick.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToQuickPickWorker', port, command, rpcId)
}

export const sendMessagePortToSearchProcess = async (port: MessagePort): Promise<void> => {
  await invokeAndTransfer(
    'SendMessagePortToElectron.sendMessagePortToElectron',
    port,
    'HandleMessagePortForSearchProcess.handleMessagePortForSearchProcess',
  )
}

export const sendMessagePortToChatViewModel = async (port: MessagePort): Promise<void> => {
  await invokeAndTransfer('SendMessagePortToElectron.sendMessagePortToChatViewModel', port, 'ViewModel.handleMessagePort')
}

export const sendMessagePortToChatNetworkWorker = async (port: MessagePort): Promise<void> => {
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToChatNetworkWorker', port, 'HandleMessagePort.handleMessagePort')
}

export const sendMessagePortToChatToolWorker = async (port: MessagePort): Promise<void> => {
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToChatToolWorker', port, 'HandleMessagePort.handleMessagePort')
}

export const sendMessagePortToChatStorageWorker = async (port: MessagePort, rpcId?: number): Promise<void> => {
  await invokeAndTransfer(
    'SendMessagePortToExtensionHostWorker.sendMessagePortToChatStorageWorker',
    port,
    'HandleMessagePort.handleMessagePort',
    rpcId,
  )
}

export const sendMessagePortToChatDebugViewWorker = async (port: MessagePort): Promise<void> => {
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToChatDebugViewWorker', port, 'HandleMessagePort.handleMessagePort')
}

export const confirm = async (message: string, options?: unknown): Promise<boolean> => {
  const result = await invoke('ConfirmPrompt.prompt', message, options)
  return result
}

export const getRecentlyOpened = async (): Promise<readonly string[]> => {
  return invoke(/* RecentlyOpened.getRecentlyOpened */ 'RecentlyOpened.getRecentlyOpened')
}

export const getKeyBindings = async (): Promise<readonly RpcResult[]> => {
  return invoke('KeyBindingsInitial.getKeyBindings')
}

export const writeClipBoardText = async (text: string): Promise<void> => {
  await invoke('ClipBoard.writeText', /* text */ text)
}

export const writeFile = async (uri: string, text: string): Promise<void> => {
  await invoke('FileSystem.writeFile', uri, text)
}

export const handleUriChange = async (uri: string, newUri: string): Promise<void> => {
  await invoke('Main.handleUriChange', uri, newUri)
}

export const readClipBoardText = async (): Promise<string> => {
  return invoke('ClipBoard.readText')
}

export const writeClipBoardImage = async (blob: unknown): Promise<void> => {
  await invoke('ClipBoard.writeImage', /* text */ blob)
}

export const searchFileMemory = async (uri: string): Promise<void> => {
  return invoke('ExtensionHost.searchFileWithMemory', uri)
}

export const searchFileFetch = async (uri: string): Promise<readonly string[]> => {
  return invoke('ExtensionHost.searchFileWithFetch', uri)
}

export const showMessageBox = async (options: unknown): Promise<void> => {
  return invoke('ElectronDialog.showMessageBox', options)
}

export const handleDebugResumed = async (params: unknown): Promise<void> => {
  await invoke('Run And Debug.handleResumed', params)
}

export const openWidget = async (name: string): Promise<void> => {
  await invoke('Viewlet.openWidget', name)
}

export const getIcons = async (requests: readonly unknown[]): Promise<readonly string[]> => {
  const icons = await invoke('IconTheme.getIcons', requests)
  return icons
}

export const activateByEvent = (event: string, assetDir: string, platform: number): Promise<void> => {
  return invoke('ExtensionHostManagement.activateByEvent', event, assetDir, platform)
}

export const setAdditionalFocus = (focusKey: number): Promise<void> => {
  return invoke('Focus.setAdditionalFocus', focusKey)
}

export const getActiveEditorId = (): Promise<number> => {
  return invoke('GetActiveEditor.getActiveEditorId')
}

export const getWorkspacePath = (): Promise<string> => {
  return invoke('Workspace.getPath')
}

export const sendMessagePortToRendererProcess = async (port: MessagePort, rpcId: string | number = RpcId.DebugWorker): Promise<void> => {
  const command = 'HandleMessagePort.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToRendererProcess', port, command, rpcId)
}

export const sendMessagePortToTextMeasurementWorker = async (port: MessagePort): Promise<void> => {
  const command = 'TextMeasurement.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToTextMeasurementWorker', port, command, 0)
}

export const sendMessagePortToCacheWorker = async (port: MessagePort): Promise<void> => {
  const command = 'CacheWorker.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToCacheWorker', port, command, 0)
}

export const sendMessagePortToProcessExplorer = async (port: MessagePort): Promise<void> => {
  const command = 'ProcessExplorer.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToProcessExplorer', port, command, 0)
}

export const sendMessagePortToSourceControlWorker = async (port: MessagePort): Promise<void> => {
  const command = 'SourceControl.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToSourceControlWorker', port, command, 0)
}

export const sendMessagePortToSharedProcess = async (port: MessagePort): Promise<void> => {
  const command = 'HandleElectronMessagePort.handleElectronMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToSharedProcess', port, command, 0)
}

export const sendMessagePortToFileSystemProcess = async (port: MessagePort, rpcId: number): Promise<void> => {
  const command = 'HandleMessagePortForFileSystemProcess.handleMessagePortForFileSystemProcess'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToSharedProcess', port, command, rpcId)
}

export const sendMessagePortToIframeWorker = async (port: MessagePort, rpcId: number): Promise<void> => {
  const command = 'Iframes.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToIframeWorker', port, command, rpcId)
}

export const sendMessagePortToExtensionManagementWorker = async (port: MessagePort, rpcId: number): Promise<void> => {
  const command = 'Extensions.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToExtensionManagementWorker', port, command, rpcId)
}

/**
@deprecated Use sendMessagePortToExtensionManagementWorker instead.
*/
export const sendMessagePortToExtensionHostWorker = async (port: MessagePort, rpcId: number = 0): Promise<void> => {
  await sendMessagePortToExtensionManagementWorker(port, rpcId)
}

export const getPreference = async (key: string): Promise<RpcResult> => {
  return invoke('Preferences.get', key)
}

export const getPreferences = async (keys: readonly string[]): Promise<readonly RpcResult[]> => {
  return invoke('Preferences.getMany', keys)
}

export const getAllExtensions = async (): Promise<readonly RpcResult[]> => {
  return invoke('ExtensionManagement.getAllExtensions')
}

export const rerenderEditor = async (key: string): Promise<void> => {
  return invoke('Editor.rerender', key)
}

export const handleDebugPaused = async (params: unknown): Promise<void> => {
  await invoke('Run And Debug.handlePaused', params)
}

export const openUri = async (uri: string, focus?: boolean, options?: unknown): Promise<void> => {
  await invoke('Main.openUri', {
    ...(options as Readonly<Record<string, unknown>> | undefined),
    focus,
    uri,
  })
}

export interface OpenUriOptions {
  readonly focus: boolean
  readonly selections: Uint32Array
  readonly uri: string
}

export const openUri2 = async ({ focus, selections, uri }: OpenUriOptions): Promise<void> => {
  await invoke('Main.openUri', {
    focus,
    selections,
    uri,
  })
}

export const sendMessagePortToSyntaxHighlightingWorker = async (port: MessagePort): Promise<void> => {
  await invokeAndTransfer(
    'SendMessagePortToSyntaxHighlightingWorker.sendMessagePortToSyntaxHighlightingWorker',
    port,
    'HandleMessagePort.handleMessagePort2',
  )
}

export const sendMessagePortToBlobWorker = async (port: MessagePort, rpcId: number = 0): Promise<void> => {
  const command = 'Blob.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToBlobWorker', port, command, rpcId)
}
export const sendMessagePortToDiffWorker = async (port: MessagePort, rpcId: number = 0): Promise<void> => {
  const command = 'Diff.handleMessagePort'
  await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToDiffWorker', port, command, rpcId)
}

export const handleDebugScriptParsed = async (script: unknown): Promise<void> => {
  await invoke('Run And Debug.handleScriptParsed', script)
}

export const getWindowId = async (): Promise<number> => {
  return invoke('GetWindowId.getWindowId')
}

export const getBlob = async (uri: string): Promise<Blob> => {
  return invoke('FileSystem.getBlob', uri)
}

export const getExtensionCommands = async (): Promise<readonly RpcResult[]> => {
  return invoke('ExtensionHost.getCommands')
}

export const showErrorDialog = async (errorInfo: unknown): Promise<void> => {
  await invoke('ErrorHandling.showErrorDialog', errorInfo)
}

export const getFolderSize = async (uri: string): Promise<number> => {
  return invoke('FileSystem.getFolderSize', uri)
}

export const getExtension = async (id: string): Promise<RpcResult> => {
  return invoke('ExtensionManagement.getExtension', id)
}

export const getMarkdownDom = async (html: string): Promise<RpcResult> => {
  return invoke('Markdown.getVirtualDom', html)
}

export const renderMarkdown = async (markdown: string, options: unknown): Promise<RpcResult> => {
  return invoke('Markdown.renderMarkdown', markdown, options)
}

export const openNativeFolder = async (uri: string): Promise<void> => {
  await invoke('OpenNativeFolder.openNativeFolder', uri)
}

export const uninstallExtension = async (id: string): Promise<void> => {
  return invoke('ExtensionManagement.uninstall', id)
}

export const installExtension = async (id: string): Promise<void> => {
  return invoke('ExtensionManagement.install', id)
}

export const minimizeWindow = async (): Promise<void> => {
  return invoke('ElectronWindow.minimize')
}

export const unmaximizeWindow = async (): Promise<void> => {
  return invoke('ElectronWindow.unmaximize')
}

export const maximizeWindow = async (): Promise<void> => {
  return invoke('ElectronWindow.maximize')
}

export const showSideBar = async (id: string, focus: boolean): Promise<void> => {
  return invoke('SideBar.show', id, focus)
}

export const closeWindow = async (): Promise<void> => {
  return invoke('ElectronWindow.close')
}

export const openExtensionSearch = async (): Promise<void> => {
  return invoke('SideBar.openViewlet', 'Extensions')
}

export const setExtensionsSearchValue = async (searchValue: string): Promise<void> => {
  return invoke('Extensions.handleInput', searchValue, InputSource.Script)
}

export const openExternal = async (uri: string): Promise<void> => {
  await invoke('Open.openExternal', uri)
}

export const openUrl = async (uri: string): Promise<void> => {
  await invoke('Open.openUrl', uri)
}

export const getAllPreferences = async (): Promise<RpcResult> => {
  return invoke('Preferences.getAll')
}

export const showSaveFilePicker = async (): Promise<string> => {
  return invoke('FilePicker.showSaveFilePicker')
}

export const getLogsDir = async (): Promise<string> => {
  return invoke('PlatformPaths.getLogsDir')
}

export const measureTextBlockHeight = async (
  actualInput: string,
  fontFamily: string,
  fontSize: number,
  lineHeightPx: number | string,
  width: number,
): Promise<number> => {
  return invoke(`MeasureTextHeight.measureTextBlockHeight`, actualInput, fontFamily, fontSize, lineHeightPx, width)
}

export const refreshOutput = async (): Promise<void> => {
  await invoke('Output.refresh')
}

const send = async (port: MessagePort, sourceId = 0): Promise<void> => {
  await sendMessagePortToOpenerWorker(port, sourceId)
}

export const initializeOpenerWorker = async (): Promise<void> => {
  await initializeLazyTransferPortRpc(send, OpenerWorker.set)
}

export const initializeOpenerWorkerForWorker = async (sourceId: number = RpcId.TestWorker): Promise<void> => {
  await initializeLazyTransferPortRpc((port: MessagePort) => sendMessagePortToOpenerWorker(port, sourceId), OpenerWorker.set)
}

const send12 = async (port: MessagePort, sourceId = 0): Promise<void> => {
  await sendMessagePortToClipBoardWorker(port, sourceId)
}

export const initializeClipBoardWorker = async (): Promise<void> => {
  await initializeLazyTransferPortRpc(send12, ClipBoardWorker.set)
}

export const initializeEditorWorker = async (sourceId: number = RpcId.TestWorker): Promise<void> => {
  await initializeLazyTransferPortRpc((port: MessagePort) => sendMessagePortToEditorWorker(port, sourceId), EditorWorker.set)
}

const send22 = async (port: MessagePort): Promise<void> => {
  await sendMessagePortToExtensionManagementWorker(port, RpcId.TestWorker)
}

export const initializeExtensionManagementWorker = async (): Promise<void> => {
  await initializeLazyTransferPortRpc(send22, ExtensionManagementWorker.set)
}

const send3 = (port: MessagePort): Promise<void> => {
  return sendMessagePortToTextMeasurementWorker(port)
}

export const initializeTextMeasurementWorker = async (): Promise<void> => {
  await initializeLazyTransferPortRpc(send3, TextMeasurementWorker.set)
}

export const initializeCacheWorker = async (): Promise<void> => {
  await initializeLazyTransferPortRpc(sendMessagePortToCacheWorker, CacheWorker.set)
}

const send4 = (port: MessagePort): Promise<void> => {
  return sendMessagePortToTextMeasurementWorker(port)
}

export const initializeProcessExplorer = async (): Promise<void> => {
  await initializeLazyTransferPortRpc(send4, ProcessExplorer.set)
}

const sendFs = async (port: MessagePort): Promise<void> => {
  await sendMessagePortToFileSystemWorker(port, 0)
}

export const initializeFileSystemWorker = async (): Promise<void> => {
  await initializeLazyTransferPortRpc(sendFs, FileSystemWorker.set)
}

export const initializeErrorWorker = async (): Promise<void> => {
  await initializeLazyTransferPortRpc((port: MessagePort) => sendMessagePortToErrorWorker(port, 0), ErrorWorker.set)
}

export const initializeDialogWorker = async (): Promise<void> => {
  await initializeLazyTransferPortRpc(sendMessagePortToDialogWorker, DialogWorker.set)
}
