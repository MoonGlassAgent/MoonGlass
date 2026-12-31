/** 通用文案（跨页面复用的按钮、状态词）；页面专属文案请放各自命名空间 */

export const common = {
  ok: '确定',
  cancel: '取消',
  confirm: '确认',
  save: '保存',
  saving: '保存中…',
  saved: '已保存',
  delete: '删除',
  create: '新建',
  edit: '编辑',
  close: '关闭',
  back: '返回',
  refresh: '刷新',
  retry: '重试',
  search: '搜索',
  loading: '加载中…',
  loadMore: '加载更多（剩余 {count} 条）',
  bootstrapBackground: '正在后台初始化 EDA 工具链与 Agent，项目浏览和文档查看已可用',
  bootstrapDegraded: '部分后台服务未能启动，相关功能暂不可用：{error}',
  loadFailed: '加载失败',
  none: '无',
  copy: '复制',
  copied: '已复制',
  error: '错误',
  success: '成功',
  all: '全部',
  language: '语言',
  view: '查看',
  goToHandle: '前往处理',
  listSeparator: '、',
  sentenceSeparator: '；',
  listMore: '等 {count} 项',
  notDefined: '未定义',
  notRecorded: '未记录'
}

export type CommonMessages = typeof common
