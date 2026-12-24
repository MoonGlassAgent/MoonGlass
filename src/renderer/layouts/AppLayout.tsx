/**
 * 应用主布局：左侧图标导航栏 + 内容区 + 右侧宠物栏
 */

import { Outlet } from '@tanstack/react-router'
import { Sidebar } from '../components/Sidebar'
import { PetCompanion } from '../components/PetCompanion'

export function AppLayout(): React.JSX.Element {
  return (
    <div className="app-shell flex h-screen w-screen overflow-hidden">
      <Sidebar />
      <main className="min-w-0 flex-1 overflow-hidden">
        <Outlet />
      </main>
      <PetCompanion />
    </div>
  )
}
