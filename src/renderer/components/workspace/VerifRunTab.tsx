import { RunLoopCard, VerifRunPanel } from '../../components/verif-run'
import { ModuleUtCard } from '../../components/verif-run/ModuleUtCard'

import type { ProjectWorkflowReadyController } from './useProjectWorkflow.ts'

export function VerifRunTab({
  c,
  onSwitchToChat
}: {
  c: ProjectWorkflowReadyController
  onSwitchToChat?: () => void
}): React.JSX.Element | null {
  const {
    project,
    visibleMainTab,
    verifRunData,
    handleStartModuleUt,
    loadVerifRun,
    handleBasicValidation,
    handleVerificationGuidanceAction,
    handleRunLoopStart,
    handleRunLoopPause,
    handleRunLoopResume,
    handleRunLoopStop,
    handleRunLoopDecide,
    guardManualVerifAction
  } = c
  if (visibleMainTab !== 'verifrun') return null
  return (
    <div className="h-full overflow-y-auto bg-canvas p-4">
      <div className="mx-auto max-w-6xl space-y-3.5">
        <RunLoopCard
          projectId={project.id}
          runLoop={verifRunData?.runLoop ?? null}
          decisions={verifRunData?.decisions ?? []}
          forecast={verifRunData?.runLoop?.forecast ?? null}
          onStart={handleRunLoopStart}
          onPause={handleRunLoopPause}
          onResume={handleRunLoopResume}
          onStop={handleRunLoopStop}
          onDecide={handleRunLoopDecide}
        />
        {/* 模块 UT（MODULE-UT 设计 §1-§4）：发起入口 + UT 锁活跃时的互斥挂起提示 */}
        <ModuleUtCard projectId={project.id} ut={verifRunData?.ut ?? null} onStart={handleStartModuleUt} />
        <VerifRunPanel
          batchLoop={verifRunData?.batchLoop ?? null}
          fixOutcomes={verifRunData?.fixOutcomes ?? []}
          fixInProgress={verifRunData?.fixInProgress ?? null}
          rootCauses={verifRunData?.rootCauses ?? []}
          fixAudits={verifRunData?.fixAudits}
          onLoadFixAudit={loadVerifRun}
          onStartBasicVerification={() =>
            void guardManualVerifAction(async () => {
              onSwitchToChat?.()
              await handleBasicValidation()
            })
          }
          onContinueInChat={(breaker) => {
            onSwitchToChat?.()
            void handleVerificationGuidanceAction(
              `验证批次编排熔断（${breaker.reason}）：${breaker.detail}\n\n请在对话中分析熔断原因并给出恢复建议，等待我确认后再执行修复动作。`
            )
          }}
        />
      </div>
    </div>
  )
}
