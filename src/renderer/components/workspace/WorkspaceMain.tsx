import { ChatPanel, SessionTabs } from '../../components/ChatPanel'
import { FileTree } from '../../components/FileTree'

import type { ProjectWorkflowReadyController } from './useProjectWorkflow.ts'
import { HResizeHandle } from './HResizeHandle.tsx'
import { VerifRunTab } from './VerifRunTab.tsx'
import { WorkspaceFileViewer } from './WorkspaceFileViewer.tsx'
import { MAX_SIDEBAR, MIN_SIDEBAR } from './workspace-types.ts'
export function WorkspaceMain({ c }: { c: ProjectWorkflowReadyController }): React.JSX.Element {
const { t, project, sidebarW, setSidebarW, mainTab, setMainTab, showVerifRun, visibleMainTab, openFiles, treeTick, verifRunData, openFile, closeFile, handleRunLoopDecide, activeFile } = c
  return (
      <div className="flex min-h-0 flex-1">
        {/* 左侧：文件树 */}
        <aside
          className="workspace-tree overflow-hidden bg-surface p-3 text-sm text-muted shrink-0"
          style={{ width: sidebarW }}
        >
          <FileTree projectId={project.id} onOpenFile={(p) => void openFile(p)} refreshTick={treeTick} />
        </aside>

        {/* 水平分隔条 */}
        <HResizeHandle onDrag={(dx) => setSidebarW((w) => Math.max(MIN_SIDEBAR, Math.min(MAX_SIDEBAR, w + dx)))} />

        {/* 右侧：主区 */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* ---- 主区 ---- */}
          <div className="flex min-h-0 flex-1 flex-col">
            {/* 选项卡条：主视图页签（对话/验证运行/文件）用页签态；会话标签以药丸形态包络进「对话」组，两级视觉不再混淆 */}
            <div className="workspace-tabs flex items-center gap-1 overflow-x-auto border-b border-line bg-surface px-2 pt-1.5 shrink-0">
              {/* 验证运行置顶最左侧（VERIF 阶段的主要工作视图） */}
              {showVerifRun && (
                <button
                  onClick={() => setMainTab('verifrun')}
                  className={`shrink-0 rounded-t px-3 py-1.5 text-xs ${
                    visibleMainTab === 'verifrun' ? 'tab-active font-medium text-fg' : 'text-muted hover:text-fg-secondary'
                  }`}
                >
                  {t('workspace.tabs.verifRun')}
                </button>
              )}
              {/* 对话组：主页签 + 会话标签共享一个浅底包络容器，明确表示会话隶属于对话视图 */}
              <div className={`flex shrink-0 items-center gap-1 rounded-t-md border border-b-0 px-1.5 py-1 ${
                mainTab === 'chat' ? 'tab-active border-line-strong bg-hover' : 'border-line bg-subtle/70'
              }`}>
                <button
                  onClick={() => setMainTab('chat')}
                  className={`shrink-0 rounded px-2.5 py-0.5 text-xs ${
                    mainTab === 'chat' ? 'bg-surface font-medium text-fg shadow-sm' : 'text-muted hover:text-fg-secondary'
                  }`}
                >
                  {t('workspace.tabs.chat')}
                </button>
                <span className="h-4 w-px shrink-0 bg-line-strong" />
                <SessionTabs projectId={project.id} onActivate={() => setMainTab('chat')} />
              </div>
              {openFiles.map((f) => (
                <span
                  key={f.path}
                  className={`flex shrink-0 items-center gap-1 rounded-t px-2 py-1.5 text-xs ${
                    mainTab === f.path ? 'tab-active font-medium text-fg' : 'text-muted'
                  }`}
                >
                  <button onClick={() => setMainTab(f.path)} className="max-w-40 truncate font-mono hover:text-fg-secondary">
                    {f.path.split(/[\\/]/).pop()}
                  </button>
                  <button onClick={() => closeFile(f.path)} className="text-faint hover:text-danger" title={t('common.close')}>×</button>
                </span>
              ))}
            </div>

            {/* 内容区 */}
            <div className="workspace-content flex-1 min-h-0">
              <div className={visibleMainTab === 'chat' ? 'h-full' : 'hidden'}>
                <ChatPanel projectId={project.id} phase={project.currentPhase} loopDecisions={verifRunData?.decisions ?? []} onLoopDecision={handleRunLoopDecide} />
              </div>

              {/* 验证运行页签（方案 C + 外层循环批 4）：外层循环卡置顶，批次进度/修复卡在下；
                  手动动作（开始基础验证）与自动循环互斥（§7.2 方向盘唯一） */}
<VerifRunTab c={c} />

{activeFile && <WorkspaceFileViewer activeFile={activeFile} c={c} />}
            </div>
          </div>
        </div>
      </div>
  )
}
