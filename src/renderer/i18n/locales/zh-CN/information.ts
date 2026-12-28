/** 关于页文案（授权信息、快速使用手册、作者与支持） */

export const information = {
  versionTagline: '版本 {version} · 芯片开发全流程 AI 工作台',
  license: {
    title: '授权信息',
    sourceAvailableDesc: 'MoonGlass Linux 未激活时提供首次启动起 45 天评估试用。源代码公开不等于 OSI 定义的 Open Source 软件，使用与分发仍以随附授权条款为准。',
    viewLicense: '查看 {name}',
    commercialTitle: '商用须书面授权',
    commercialDesc: '企业内部商业研发、客户交付、收费服务、流片、量产及其他预期商业应用，须取得单独的书面商用许可。商业许可证采用 Ed25519 签名，可完全离线导入。',
    ownershipNote: '用户合法输入的规格、RTL、验证资产与设计输出归用户或其权利人所有；嵌入的 MoonGlass 代码、模板及第三方组件仍受各自许可证约束。',
    loading: '正在读取授权状态',
    trialStatus: '45 天评估试用',
    licensedStatus: '商业授权有效',
    expiredStatus: '授权已到期',
    clockRollbackStatus: '系统时间异常',
    invalidStatus: '授权状态异常',
    registrationRequiredStatus: '需要联网登记试用',
    registrationRequiredDesc: '为防止完全卸载重装后重置试用，当前发行版要求首次联网登记设备。登记成功后，签名凭证可离线使用；有效商业许可证不受登记服务器影响。',
    serverProtected: '设备登记保护',
    localProtected: '本地持久化记录',
    daysRemaining: '剩余 {days} 天',
    trialExpiresAt: '试用到期时间：{date}',
    commercialExpiresAt: '商业授权到期时间：{date}',
    licensee: '被授权方：{name} · {seats} 个席位',
    restrictedDesc: '当前仅保留项目查看、结果导出和停止任务能力。导入有效商业许可证后即可恢复完整功能。',
    import: '导入离线许可证',
    onlineTitle: '在线激活（可选）',
    activationKeyPlaceholder: '输入激活码',
    activate: '在线激活',
    activating: '正在激活',
    onlinePrivacy: '在线激活仅发送激活码、产品标识和随机安装标识；不会发送项目、RTL、日志或模型配置。',
    installId: '安装标识：',
    trialBanner: '试用剩余 {days} 天，点击查看授权信息',
    restrictedBanner: '授权已失效或异常，当前为受限模式，点击处理'
  },
  manual: {
    title: '快速使用手册',
    tip: '首次使用先在“设置”中配置模型服务并检测 EDA 工具链，再新建项目并指定项目目录。主会话负责推进，平行会话可独立选择模型进行 Review；项目文件、波形和 RTL Design Browser 均从工作区进入。'
  },
  flow: {
    step1: { title: '需求-规格定义', description: '通过 Agent 梳理需求、规格和需求-规格追踪矩阵。' },
    step2: { title: '架构设计', description: '形成模块划分、接口、时钟复位、寄存器和微架构设计。' },
    step3: { title: 'RTL 开发', description: '生成并评审 RTL，运行 Lint、CDC 与可综合性检查。' },
    step4: { title: '验证完备', description: '以 Verification Intent 组织风险场景、时间与边界交互，执行 Simulation/Formal/Static，分类 Coverage Hole 并完成独立证据审查。' },
    step5: { title: '质量检查', description: '执行清单、交叉 Review、变更审查与发布门禁。' },
    step6: { title: '综合实现', description: '调用综合与 STA 工具，评估面积、时序和实现风险。' }
  },
  support: {
    title: '作者与支持',
    description: '授权咨询、定制开发、安全问题和产品建议可通过邮件联系。请勿发送 API Key、客户机密或受限制芯片设计数据。',
    copyEmail: '复制邮箱',
    privacyNote: '隐私提示：项目与会话默认保存在本机；调用外部 LLM 时，所选上下文可能发送至对应服务商。第三方模型、EDA 工具、IP 和 PDK 适用其各自条款。',
    qrAlt: '微信商务授权咨询二维码',
    qrCaption: '微信商务授权咨询'
  }
}

export type InformationMessages = typeof information
