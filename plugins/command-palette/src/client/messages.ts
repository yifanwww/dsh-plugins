export const NS = 'commandPalette';

export type PaletteMessageKey =
  | 'sessionSearchOpen'
  | 'commandSearchOpen'
  | 'blockedDialog'
  | 'title'
  | 'searchLabel'
  | 'searchCommandsLabel'
  | 'searchWorkspacesLabel'
  | 'searchLanguagesLabel'
  | 'searchThemesLabel'
  | 'placeholder'
  | 'placeholderCommands'
  | 'placeholderWorkspaces'
  | 'placeholderLanguages'
  | 'placeholderThemes'
  | 'emptyHint'
  | 'statusLoading'
  | 'statusUnavailable'
  | 'statusIndexing'
  | 'statusIncomplete'
  | 'statusError'
  | 'statusNoMatches'
  | 'statusNoCommands'
  | 'statusNoWorkspaces'
  | 'statusNoLanguages'
  | 'statusNoThemes'
  | 'untitled'
  | 'noWorkspace'
  | 'defaultWorkspace'
  | 'close'
  | 'resultsLabel'
  | 'commandResultsLabel'
  | 'workspaceResultsLabel'
  | 'languageResultsLabel'
  | 'themeResultsLabel'
  | 'goToPanel'
  | 'goToSettings'
  | 'settingsDestination'
  | 'openKeyboardShortcuts'
  | 'increaseFontSize'
  | 'decreaseFontSize'
  | 'restoreDefaultFontSize'
  | 'changeLanguage'
  | 'changeTheme'
  | 'themeLight'
  | 'themeDark'
  | 'themeSystem'
  | 'currentPreference'
  | 'workspaceFiles'
  | 'browser'
  | 'newTerminal'
  | 'newSession'
  | 'newSessionInWorkspace'
  | 'addWorkspace'
  | 'toggleLeftSidebar'
  | 'toggleRightSidebar'
  | 'workspaceAddErrorTitle'
  | 'workspaceServiceUnavailable'
  | 'dismiss'
  | 'currentView'
  | 'recentlyUsed'
  | 'otherCommands'
  | 'removeFromRecentlyUsed'
  | 'hintNavigate'
  | 'hintOpen'
  | 'hintClose';

export const en: Record<PaletteMessageKey, string> = {
  sessionSearchOpen: 'Search sessions in palette',
  commandSearchOpen: 'Search commands in palette',
  blockedDialog: 'Close the open dialog first',
  title: 'Command palette',
  searchLabel: 'Search sessions',
  searchCommandsLabel: 'Search commands',
  searchWorkspacesLabel: 'Search workspaces',
  searchLanguagesLabel: 'Search languages',
  searchThemesLabel: 'Search themes',
  placeholder: 'Search sessions by title, workspace, ID or message content',
  placeholderCommands: 'Search commands, views and actions',
  placeholderWorkspaces: 'Select a workspace',
  placeholderLanguages: 'Select a language',
  placeholderThemes: 'Select a theme',
  emptyHint: 'Type to search session titles, workspaces, IDs, and message content.',
  statusLoading: 'Searching sessions…',
  statusUnavailable: 'Message search is unavailable. Showing title, workspace and ID matches only.',
  statusIndexing: 'Session history is still being indexed. Results may change.',
  statusIncomplete: 'Some session history is not indexed yet.',
  statusError: 'Message search failed. Showing available metadata matches only.',
  statusNoMatches: 'No sessions found.',
  statusNoCommands: 'No commands found.',
  statusNoWorkspaces: 'No workspaces found.',
  statusNoLanguages: 'No languages found.',
  statusNoThemes: 'No themes found.',
  untitled: 'Untitled',
  noWorkspace: 'No workspace',
  defaultWorkspace: 'Default workspace',
  close: 'Close command palette',
  resultsLabel: 'Session results',
  commandResultsLabel: 'Command results',
  workspaceResultsLabel: 'Workspace results',
  languageResultsLabel: 'Language results',
  themeResultsLabel: 'Theme results',
  goToPanel: 'Go to {name}',
  goToSettings: 'Go to Settings',
  settingsDestination: 'Settings',
  openKeyboardShortcuts: 'Open keyboard shortcuts',
  increaseFontSize: 'Increase font size',
  decreaseFontSize: 'Decrease font size',
  restoreDefaultFontSize: 'Restore to default font size',
  changeLanguage: 'Change language',
  changeTheme: 'Change theme',
  themeLight: 'Light',
  themeDark: 'Dark',
  themeSystem: 'System',
  currentPreference: 'Current',
  workspaceFiles: 'Workspace files',
  browser: 'Browser',
  newTerminal: 'New terminal',
  newSession: 'New session',
  newSessionInWorkspace: 'New session in workspace',
  addWorkspace: 'Add workspace',
  toggleLeftSidebar: 'Toggle left sidebar',
  toggleRightSidebar: 'Toggle right sidebar',
  workspaceAddErrorTitle: 'Could not add workspace',
  workspaceServiceUnavailable: 'Workspace service is unavailable.',
  dismiss: 'Close',
  currentView: 'Current view',
  recentlyUsed: 'Recently used',
  otherCommands: 'Other commands',
  removeFromRecentlyUsed: 'Remove {command} from recently used',
  hintNavigate: 'Navigate',
  hintOpen: 'Select',
  hintClose: 'Close',
};

export const zh: Record<PaletteMessageKey, string> = {
  sessionSearchOpen: '在面板中搜索会话',
  commandSearchOpen: '在面板中搜索命令',
  blockedDialog: '请先关闭当前对话框',
  title: '命令面板',
  searchLabel: '搜索会话',
  searchCommandsLabel: '搜索命令',
  searchWorkspacesLabel: '搜索工作区',
  searchLanguagesLabel: '搜索语言',
  searchThemesLabel: '搜索主题',
  placeholder: '按标题、工作区、ID 或消息内容搜索会话',
  placeholderCommands: '搜索命令、视图和操作',
  placeholderWorkspaces: '选择工作区',
  placeholderLanguages: '选择语言',
  placeholderThemes: '选择主题',
  emptyHint: '输入关键词搜索会话标题、工作区、ID 和消息内容。',
  statusLoading: '正在搜索会话…',
  statusUnavailable: '消息全文搜索不可用，仅显示标题、工作区和 ID 匹配结果。',
  statusIndexing: '会话历史仍在建立索引，结果可能会更新。',
  statusIncomplete: '部分会话历史尚未建立索引。',
  statusError: '消息搜索失败，仅显示可用的元数据匹配结果。',
  statusNoMatches: '未找到会话。',
  statusNoCommands: '未找到命令。',
  statusNoWorkspaces: '未找到工作区。',
  statusNoLanguages: '未找到语言。',
  statusNoThemes: '未找到主题。',
  untitled: '未命名',
  noWorkspace: '无工作区',
  defaultWorkspace: '默认工作区',
  close: '关闭命令面板',
  resultsLabel: '会话结果',
  commandResultsLabel: '命令结果',
  workspaceResultsLabel: '工作区结果',
  languageResultsLabel: '语言结果',
  themeResultsLabel: '主题结果',
  goToPanel: '前往 {name}',
  goToSettings: '前往设置',
  settingsDestination: '设置',
  openKeyboardShortcuts: '打开快捷键',
  increaseFontSize: '增大字号',
  decreaseFontSize: '减小字号',
  restoreDefaultFontSize: '恢复默认字号',
  changeLanguage: '切换语言',
  changeTheme: '切换主题',
  themeLight: '浅色',
  themeDark: '深色',
  themeSystem: '跟随系统',
  currentPreference: '当前',
  workspaceFiles: '工作区文件',
  browser: '浏览器',
  newTerminal: '新建终端',
  newSession: '新建会话',
  newSessionInWorkspace: '在工作区中新建会话',
  addWorkspace: '添加工作区',
  toggleLeftSidebar: '展开／收起左侧栏',
  toggleRightSidebar: '展开／收起右侧栏',
  workspaceAddErrorTitle: '无法添加工作区',
  workspaceServiceUnavailable: '工作区服务不可用。',
  dismiss: '关闭',
  currentView: '当前视图',
  recentlyUsed: '最近使用',
  otherCommands: '其他命令',
  removeFromRecentlyUsed: '从最近使用中移除“{command}”',
  hintNavigate: '导航',
  hintOpen: '选择',
  hintClose: '关闭',
};

export type PaletteTranslate = (key: PaletteMessageKey, params?: Record<string, unknown>) => string;
