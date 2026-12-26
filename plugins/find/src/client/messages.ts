export const NS = 'find';

export type FindMessageKey =
  | 'label'
  | 'placeholder'
  | 'target'
  | 'previous'
  | 'next'
  | 'close'
  | 'count'
  | 'emptyCount'
  | 'noMatches'
  | 'loadedOnly';

export const en: Record<FindMessageKey, string> = {
  label: 'Find in conversation',
  placeholder: 'Find in conversation',
  target: 'Conversation',
  previous: 'Previous match',
  next: 'Next match',
  close: 'Close Find',
  count: '{current} of {total}',
  emptyCount: '0/0',
  noMatches: 'No matches',
  loadedOnly: 'Searches loaded messages only',
};

export const zh: Record<FindMessageKey, string> = {
  label: '在对话中查找',
  placeholder: '在对话中查找',
  target: '对话',
  previous: '上一个匹配项',
  next: '下一个匹配项',
  close: '关闭查找',
  count: '{current} / {total}',
  emptyCount: '0/0',
  noMatches: '没有匹配项',
  loadedOnly: '仅搜索已加载的消息',
};

export type FindTranslate = (key: FindMessageKey, params?: Record<string, unknown>) => string;
