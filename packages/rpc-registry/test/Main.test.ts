import { expect, test } from '@jest/globals'
import * as Index from '../src/parts/Main/Main.ts'

test('text measurement worker has an independent rpc', () => {
  using iconThemeRpc = Index.IconThemeWorker.registerMockRpc({
    'IconTheme.getIcons': () => ['icon'],
  })
  using textMeasurementRpc = Index.TextMeasurementWorker.registerMockRpc({
    'TextMeasurement.measureTextBlockHeight': () => 42,
  })

  expect(Index.IconThemeWorker.invoke('IconTheme.getIcons')).toStrictEqual(['icon'])
  expect(Index.TextMeasurementWorker.invoke('TextMeasurement.measureTextBlockHeight', 'hello', 'system-ui', 13, 13, 100)).toBe(42)
  expect(iconThemeRpc.invocations).toStrictEqual([['IconTheme.getIcons']])
  expect(textMeasurementRpc.invocations).toStrictEqual([['TextMeasurement.measureTextBlockHeight', 'hello', 'system-ui', 13, 13, 100]])
})

test('sendMessagePortToCacheWorker transfers a cache message port', async () => {
  const port = {} as MessagePort
  using mockRendererRpc = Index.RendererWorker.registerMockRpc({
    'SendMessagePortToExtensionHostWorker.sendMessagePortToCacheWorker': () => undefined,
  })

  await Index.RendererWorker.sendMessagePortToCacheWorker(port)

  expect(mockRendererRpc.invocations).toStrictEqual([
    ['SendMessagePortToExtensionHostWorker.sendMessagePortToCacheWorker', port, 'CacheWorker.handleMessagePort', 0],
  ])
})

test('index', () => {
  expect(typeof Index.FilePermissionProcess.invoke).toBe('function')
  expect(typeof Index.FindWidgetWorker.invoke).toBe('function')
  expect(typeof Index.FindWidgetWorker.createInstance).toBe('function')
  expect(typeof Index.FindWidgetWorker.disposeInstance).toBe('function')
  expect(typeof Index.FindWidgetWorker.reset).toBe('function')
  expect(typeof Index.MainAreaWorker.registerMockRpc).toBe('function')
  expect(typeof Index.SyntaxHighlightingWorker.registerMockRpc).toBe('function')
  expect(typeof Index.get).toBe('function')
})

test('applyEdit', async () => {
  using mockEditorRpc = Index.EditorWorker.registerMockRpc({
    'Editor.applyEdit2'() {},
  })
  const changes = [
    {
      deleted: [''],
      end: { columnIndex: 0, rowIndex: 0 },
      inserted: ['value'],
      origin: '',
      start: { columnIndex: 0, rowIndex: 0 },
    },
  ]

  await Index.EditorWorker.applyEdit(1, changes)

  expect(mockEditorRpc.invocations).toStrictEqual([['Editor.applyEdit2', 1, changes]])
})

test('applyEdit with selection changes', async () => {
  using mockEditorRpc = Index.EditorWorker.registerMockRpc({
    'Editor.applyEdit2'() {},
  })
  const changes = [
    {
      deleted: [''],
      end: { columnIndex: 0, rowIndex: 0 },
      inserted: ['value'],
      origin: '',
      start: { columnIndex: 0, rowIndex: 0 },
    },
  ]
  const selectionChanges = new Uint32Array([0, 0, 0, 5])

  await Index.EditorWorker.applyEdit(1, changes, selectionChanges)

  expect(mockEditorRpc.invocations).toStrictEqual([['Editor.applyEdit2', 1, changes, selectionChanges]])
})

test('sendMessagePortToFilePermissionProcess', async () => {
  using mockRendererRpc = Index.RendererWorker.registerMockRpc({
    'SendMessagePortToExtensionHostWorker.sendMessagePortToSharedProcess'() {},
  })
  const port = {} as MessagePort

  await Index.RendererWorker.sendMessagePortToFilePermissionProcess(port, Index.RpcId.DialogWorker)

  expect(mockRendererRpc.invocations).toStrictEqual([
    [
      'SendMessagePortToExtensionHostWorker.sendMessagePortToSharedProcess',
      port,
      'HandleMessagePortForFilePermissionProcess.handleMessagePortForFilePermissionProcess',
      Index.RpcId.DialogWorker,
    ],
  ])
})

test('sendMessagePortToDialogWorker', async () => {
  using mockRendererRpc = Index.RendererWorker.registerMockRpc({
    'SendMessagePortToExtensionHostWorker.sendMessagePortToDialogWorker'() {},
  })
  const port = {} as MessagePort

  await Index.RendererWorker.sendMessagePortToDialogWorker(port)

  expect(mockRendererRpc.invocations).toStrictEqual([
    ['SendMessagePortToExtensionHostWorker.sendMessagePortToDialogWorker', port, 'HandleMessagePort.handleMessagePort'],
  ])
})

test('prompt', async () => {
  const options: Index.DialogWorker.ConfirmPromptOptions = {
    confirmMessage: 'Replace',
    title: 'Replace All',
  }
  using mockDialogRpc = Index.DialogWorker.registerMockRpc({
    'ConfirmPrompt.prompt'() {
      return true
    },
  })

  await expect(Index.DialogWorker.prompt('Replace all?', options)).resolves.toBe(true)
  expect(mockDialogRpc.invocations).toStrictEqual([['ConfirmPrompt.prompt', 'Replace all?', options]])
})

test('showMessageBox', async () => {
  using mockMainProcessRpc = Index.MainProcess.registerMockRpc({
    'ElectronDialog.showMessageBox'() {
      return 1
    },
  })
  const options: Index.MainProcess.ElectronMessageBoxOptions = {
    buttons: ['Cancel', 'Continue'],
    defaultId: 1,
    detail: 'Unsaved changes will be lost.',
    message: 'Continue?',
    productName: 'Lvce Editor',
    title: 'Confirm',
    type: 'question',
    windowId: 12,
  }

  await expect(Index.MainProcess.showMessageBox(options)).resolves.toBe(1)

  expect(mockMainProcessRpc.invocations).toStrictEqual([['ElectronDialog.showMessageBox', options]])
})

test('deleteSecret', async () => {
  using mockMainProcessRpc = Index.MainProcess.registerMockRpc({
    'SecretStorage.delete'() {},
  })

  await expect(Index.MainProcess.deleteSecret('sample.extension', 'token')).resolves.toBeUndefined()

  expect(mockMainProcessRpc.invocations).toStrictEqual([['SecretStorage.delete', 'sample.extension', 'token']])
})

test('getSecret', async () => {
  using mockMainProcessRpc = Index.MainProcess.registerMockRpc({
    'SecretStorage.get'() {
      return 'stored-token'
    },
  })

  await expect(Index.MainProcess.getSecret('sample.extension', 'token')).resolves.toBe('stored-token')

  expect(mockMainProcessRpc.invocations).toStrictEqual([['SecretStorage.get', 'sample.extension', 'token']])
})

test('getWorkerMemoryUsage', async () => {
  const expected: Index.MainProcess.WorkerMemoryUsage = { totalSize: 1024, usedSize: 512 }
  using mockMainProcessRpc = Index.MainProcess.registerMockRpc({
    'ElectronDeveloper.getWorkerMemoryUsage'() {
      return expected
    },
  })

  await expect(Index.MainProcess.getWorkerMemoryUsage(12, 'workers-view')).resolves.toBe(expected)
  expect(mockMainProcessRpc.invocations).toStrictEqual([['ElectronDeveloper.getWorkerMemoryUsage', 12, 'workers-view']])
})

test('getWorkerMemoryUsage returns null', async () => {
  using mockMainProcessRpc = Index.MainProcess.registerMockRpc({
    'ElectronDeveloper.getWorkerMemoryUsage'() {
      return null
    },
  })

  await expect(Index.MainProcess.getWorkerMemoryUsage(12, 'workers-view')).resolves.toBeNull()
  expect(mockMainProcessRpc.invocations).toStrictEqual([['ElectronDeveloper.getWorkerMemoryUsage', 12, 'workers-view']])
})

test('getWorkerMemoryUsage propagates rejection', async () => {
  const error = new Error('worker memory unavailable')
  using mockMainProcessRpc = Index.MainProcess.registerMockRpc({
    'ElectronDeveloper.getWorkerMemoryUsage'() {
      return Promise.reject(error)
    },
  })

  await expect(Index.MainProcess.getWorkerMemoryUsage(12, 'workers-view')).rejects.toBe(error)
  expect(mockMainProcessRpc.invocations).toStrictEqual([['ElectronDeveloper.getWorkerMemoryUsage', 12, 'workers-view']])
})

test('storeSecret', async () => {
  using mockMainProcessRpc = Index.MainProcess.registerMockRpc({
    'SecretStorage.store'() {},
  })

  await expect(Index.MainProcess.storeSecret('sample.extension', 'token', 'plain-text')).resolves.toBeUndefined()

  expect(mockMainProcessRpc.invocations).toStrictEqual([['SecretStorage.store', 'sample.extension', 'token', 'plain-text']])
})

test('sendMessagePortToDragAndDropWorker', async () => {
  using mockRendererRpc = Index.RendererWorker.registerMockRpc({
    'SendMessagePortToExtensionHostWorker.sendMessagePortToRendererProcess'() {},
  })
  const port = {} as MessagePort

  await Index.RendererWorker.sendMessagePortToDragAndDropWorker(port)

  expect(mockRendererRpc.invocations).toStrictEqual([
    ['SendMessagePortToExtensionHostWorker.sendMessagePortToRendererProcess', port, 'DragAndDrop.handleMessagePort'],
  ])
})

test('sendMessagePortToMainAreaWorker', async () => {
  using mockRendererRpc = Index.RendererWorker.registerMockRpc({
    'SendMessagePortToExtensionHostWorker.sendMessagePortToMainAreaWorker'() {},
  })
  const port = {} as MessagePort

  await Index.RendererWorker.sendMessagePortToMainAreaWorker(port, Index.RpcId.TestWorker)

  expect(mockRendererRpc.invocations).toStrictEqual([
    ['SendMessagePortToExtensionHostWorker.sendMessagePortToMainAreaWorker', port, 'MainArea.handleTestWorkerMessagePort', Index.RpcId.TestWorker],
  ])
})

test('sendMessagePortToRendererProcess', async () => {
  using mockRendererRpc = Index.RendererWorker.registerMockRpc({
    'SendMessagePortToExtensionHostWorker.sendMessagePortToRendererProcess'() {},
  })
  const port = {} as MessagePort

  await Index.RendererWorker.sendMessagePortToRendererProcess(port, 'MenuWorker')

  expect(mockRendererRpc.invocations).toStrictEqual([
    ['SendMessagePortToExtensionHostWorker.sendMessagePortToRendererProcess', port, 'HandleMessagePort.handleMessagePort', 'MenuWorker'],
  ])
})

test('getDroppedFilesByDropId', async () => {
  const file = new File(['content'], 'notes.txt')
  using mockDragAndDropRpc = Index.DragAndDropWorker.registerMockRpc({
    'DragAndDrop.getDroppedFilesByDropId'() {
      return [file]
    },
  })

  await expect(Index.DragAndDropWorker.getDroppedFilesByDropId(7)).resolves.toStrictEqual([file])
  expect(mockDragAndDropRpc.invocations).toStrictEqual([['DragAndDrop.getDroppedFilesByDropId', 7]])
})

test('getDropData', async () => {
  const options: Index.RendererWorker.DropDataOptions = {
    formats: ['string'],
    includeElectronFilePaths: false,
  }
  using mockRendererRpc = Index.RendererWorker.registerMockRpc({
    'DropData.get'() {
      return [{ index: 0, kind: 'string', type: 'text/plain', value: 'hello' }]
    },
  })

  await expect(Index.RendererWorker.getDropData(7, options)).resolves.toStrictEqual([
    { index: 0, kind: 'string', type: 'text/plain', value: 'hello' },
  ])
  expect(mockRendererRpc.invocations).toStrictEqual([['DropData.get', 7, options]])
})

test('getFileHandles', async () => {
  const expected: readonly Index.RendererWorker.FileHandleTransportItem[] = [
    {
      kind: 'file',
      path: '',
      value: { kind: 'file', name: 'notes.txt' } as FileSystemFileHandle,
    },
  ]
  using mockRendererRpc = Index.RendererWorker.registerMockRpc({
    'FileHandles.get'() {
      return expected
    },
  })

  await expect(Index.RendererWorker.getFileHandles([1])).resolves.toBe(expected)
  expect(mockRendererRpc.invocations).toStrictEqual([['FileHandles.get', [1]]])
})

test('getComponents', async () => {
  const expected: readonly Index.RendererWorker.ComponentInfo[] = [
    { displayName: 'Explorer', domAvailable: true, editable: true, moduleId: 'Explorer', uid: 7 },
  ]
  using mockRendererRpc = Index.RendererWorker.registerMockRpc({
    'ComponentState.getComponents'() {
      return expected
    },
  })

  await expect(Index.RendererWorker.getComponents()).resolves.toBe(expected)
  expect(mockRendererRpc.invocations).toStrictEqual([['ComponentState.getComponents']])
})

test('new drag and drop session methods', async () => {
  using mockDragAndDropRpc = Index.DragAndDropWorker.registerMockRpc({
    'DragAndDrop.discardDrop'() {},
    'DragAndDrop.getDroppedItemsByDropId'() {
      return { files: [], strings: [], uris: ['file:///notes.txt'] }
    },
    'DragAndDrop.getDroppedUrisByDropId'() {
      return ['file:///notes.txt']
    },
  })

  await expect(Index.DragAndDropWorker.getDroppedItemsByDropId(3, true)).resolves.toStrictEqual({
    files: [],
    strings: [],
    uris: ['file:///notes.txt'],
  })
  await expect(Index.DragAndDropWorker.getDroppedUrisByDropId(4, false)).resolves.toStrictEqual(['file:///notes.txt'])
  await Index.DragAndDropWorker.discardDrop(6)
  expect(mockDragAndDropRpc.invocations).toStrictEqual([
    ['DragAndDrop.getDroppedItemsByDropId', 3, true],
    ['DragAndDrop.getDroppedUrisByDropId', 4, false],
    ['DragAndDrop.discardDrop', 6],
  ])
})

test('getSettingsItems2', async () => {
  const expected: readonly Index.SettingsWorker.SettingItem[] = [
    {
      category: 'Text Editor',
      description: 'Controls the font size.',
      heading: 'Font Size',
      id: 'editor.fontSize',
      maximum: 100,
      minimum: 6,
      type: 2,
      validationId: 1,
      value: 15,
    },
  ]
  using mockSettingsRpc = Index.SettingsWorker.registerMockRpc({
    'SettingsWorker.getSettingsItems2'() {
      return expected
    },
  })

  await expect(Index.SettingsWorker.getSettingsItems2()).resolves.toBe(expected)
  expect(mockSettingsRpc.invocations).toStrictEqual([['SettingsWorker.getSettingsItems2']])
})

test('getTabs', async () => {
  const expected: readonly Index.SettingsWorker.Tab[] = [
    {
      id: 'text-editor',
      label: 'Text Editor',
      selected: true,
    },
  ]
  using mockSettingsRpc = Index.SettingsWorker.registerMockRpc({
    'SettingsWorker.getTabs'() {
      return expected
    },
  })

  await expect(Index.SettingsWorker.getTabs()).resolves.toBe(expected)
  expect(mockSettingsRpc.invocations).toStrictEqual([['SettingsWorker.getTabs']])
})

test('deprecated editor worker extension host port forwards to extension management worker', async () => {
  using mockEditorRpc = Index.EditorWorker.registerMockRpc({
    'SendMessagePortToExtensionManagementWorker.sendMessagePortToExtensionManagementWorker'() {},
  })
  const port = {} as MessagePort

  // eslint-disable-next-line @typescript-eslint/no-deprecated
  await Index.EditorWorker.sendMessagePortToExtensionHostWorker(port)

  expect(mockEditorRpc.invocations).toStrictEqual([
    ['SendMessagePortToExtensionManagementWorker.sendMessagePortToExtensionManagementWorker', port, 0],
  ])
})

test('deprecated renderer worker extension host port forwards to extension management worker', async () => {
  using mockRendererRpc = Index.RendererWorker.registerMockRpc({
    'SendMessagePortToExtensionHostWorker.sendMessagePortToExtensionManagementWorker'() {},
  })
  const port = {} as MessagePort

  // eslint-disable-next-line @typescript-eslint/no-deprecated
  await Index.RendererWorker.sendMessagePortToExtensionHostWorker(port, Index.RpcId.EditorWorker)

  expect(mockRendererRpc.invocations).toStrictEqual([
    [
      'SendMessagePortToExtensionHostWorker.sendMessagePortToExtensionManagementWorker',
      port,
      'Extensions.handleMessagePort',
      Index.RpcId.EditorWorker,
    ],
  ])
})

test('openUri', async () => {
  using mockRendererRpc = Index.RendererWorker.registerMockRpc({
    'Main.openUri'() {},
  })

  await Index.RendererWorker.openUri('file:///workspace/App.tsx', true, {
    startColumnIndex: 9,
    startRowIndex: 2,
  })

  expect(mockRendererRpc.invocations).toStrictEqual([
    [
      'Main.openUri',
      {
        focus: true,
        startColumnIndex: 9,
        startRowIndex: 2,
        uri: 'file:///workspace/App.tsx',
      },
    ],
  ])
})

test('openUri2', async () => {
  using mockRendererRpc = Index.RendererWorker.registerMockRpc({
    'Main.openUri'() {},
  })
  const selections = new Uint32Array([2, 9, 2, 12])

  await Index.RendererWorker.openUri2({
    focus: true,
    selections,
    uri: 'file:///workspace/App.tsx',
  })

  expect(mockRendererRpc.invocations).toStrictEqual([
    [
      'Main.openUri',
      {
        focus: true,
        selections,
        uri: 'file:///workspace/App.tsx',
      },
    ],
  ])
})

test('enableWorkspace forwards the extension id', async () => {
  using rpc = Index.ExtensionManagementWorker.registerMockRpc({
    'Extensions.enableWorkspace'() {},
  })
  await Index.ExtensionManagementWorker.enableWorkspace('test.extension')
  expect(rpc.invocations).toStrictEqual([['Extensions.enableWorkspace', 'test.extension']])
})

test('getAllExtensions forwards the environment and returns extensions', async () => {
  const extensions = [{ id: 'test.extension' }]
  using rpc = Index.ExtensionManagementWorker.registerMockRpc({
    'Extensions.getAllExtensions': () => extensions,
  })
  expect(await Index.ExtensionManagementWorker.getAllExtensions('/assets', 1)).toBe(extensions)
  expect(rpc.invocations).toStrictEqual([['Extensions.getAllExtensions', '/assets', 1]])
})

test('executeCompletionProvider forwards its typed document and offset', async () => {
  using rpc = Index.ExtensionManagementWorker.registerMockRpc({
    'Extensions.executeCompletionProvider': () => [{ label: 'test' }],
  })
  const textDocument = { documentId: 1, languageId: 'typescript', text: 'const test = 1', uri: 'file:///test.ts' }
  const completions = await Index.ExtensionManagementWorker.executeCompletionProvider<{ readonly label: string }>(textDocument, 10)
  expect(completions).toStrictEqual([{ label: 'test' }])
  expect(rpc.invocations).toStrictEqual([['Extensions.executeCompletionProvider', textDocument, 10]])
})

test('executeCompletionProvider preserves application routing', async () => {
  using rpc = Index.ExtensionManagementWorker.registerMockRpc({
    'Extensions.invokeForApplication': () => [{ label: 'test' }],
  })
  const textDocument = { documentId: 1, languageId: 'typescript', text: 'const test = 1', uri: 'file:///test.ts' }
  const completions = await Index.ExtensionManagementWorker.executeCompletionProvider(textDocument, 10, 'application-1')
  expect(completions).toStrictEqual([{ label: 'test' }])
  expect(rpc.invocations).toStrictEqual([
    ['Extensions.invokeForApplication', 'application-1', 'Extensions.executeCompletionProvider', textDocument, 10],
  ])
})

test('executeResolveCompletionItemProvider preserves application routing and undefined results', async () => {
  using rpc = Index.ExtensionManagementWorker.registerMockRpc({
    'Extensions.invokeForApplication': () => undefined,
  })
  const textDocument = { documentId: 1, languageId: 'typescript', text: 'const test = 1', uri: 'file:///test.ts' }
  const completionItem = { label: 'test' }
  const result = await Index.ExtensionManagementWorker.executeResolveCompletionItemProvider(textDocument, 10, 'test', completionItem, 'application-1')
  expect(result).toBeUndefined()
  expect(rpc.invocations).toStrictEqual([
    ['Extensions.invokeForApplication', 'application-1', 'Extensions.executeResolveCompletionItemProvider', textDocument, 10, 'test', completionItem],
  ])
})
