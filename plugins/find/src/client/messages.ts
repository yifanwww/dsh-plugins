export const NS = 'find';

export type FindMessageKey =
  | 'label'
  | 'labelFile'
  | 'placeholder'
  | 'previous'
  | 'next'
  | 'close'
  | 'count'
  | 'emptyCount'
  | 'noMatches'
  | 'loadedOnly'
  | 'loadedFileOnly';

export const en: Record<FindMessageKey, string> = {
  label: 'Find in conversation',
  labelFile: 'Find in file',
  placeholder: 'Find in conversation',
  previous: 'Previous match',
  next: 'Next match',
  close: 'Close Find',
  count: '{current} of {total}',
  emptyCount: '0/0',
  noMatches: 'No matches',
  loadedOnly: 'Searches loaded messages only',
  loadedFileOnly: 'Searches loaded file content only',
};

export const zh: Record<FindMessageKey, string> = {
  label: '在对话中查找',
  labelFile: '在文件中查找',
  placeholder: '在对话中查找',
  previous: '上一个匹配项',
  next: '下一个匹配项',
  close: '关闭查找',
  count: '{current} / {total}',
  emptyCount: '0/0',
  noMatches: '没有匹配项',
  loadedOnly: '仅搜索已加载的消息',
  loadedFileOnly: '仅搜索已加载的文件内容',
};

export type FindTranslate = (key: FindMessageKey, params?: Record<string, unknown>) => string;
