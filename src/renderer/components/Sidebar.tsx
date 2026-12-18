/**
 * 左侧导航栏
 *
 * 导航项与芯片开发工作流对齐：项目 / IP库 / 工艺库 / 脚本 / 知识库 / 设置 / 开发者 / 关于。
 * （工作区页由项目卡片跳转进入，不在导航中）
 */

import { Link, useRouterState } from '@tanstack/react-router'
import { BookOpen, Boxes, CircleHelp, Factory, FolderKanban, MessageSquareCode, Palette, ScrollText, Settings } from 'lucide-react'
import { APP_INFO } from '@shared/app-info'
import logoUrl from '../assets/logo.png'
import logoBannerUrl from '../assets/logo-banner.png'
import { useTranslation, type MessageKey } from '../i18n'
import { ThemePicker } from './ThemePicker'
import { usePiChatStore } from '../store/piChatStore.ts'

interface NavItem {
  to: string
  labelKey: MessageKey
  icon: typeof FolderKanban
}

const NAV_ITEMS: NavItem[] = [
  { to: '/projects', labelKey: 'sidebar.projects', icon: FolderKanban },
  { to: '/ip-library', labelKey: 'sidebar.ipLibrary', icon: Boxes },
  { to: '/process-libraries', labelKey: 'sidebar.processLibraries', icon: Factory },
  { to: '/scripts', labelKey: 'sidebar.scripts', icon: ScrollText },
  { to: '/knowledge', labelKey: 'sidebar.knowledge', icon: BookOpen },
  { to: '/settings', labelKey: 'sidebar.settings', icon: Settings },
  { to: '/pi-chat', labelKey: 'sidebar.piChat', icon: MessageSquareCode },
  { to: '/information', labelKey: 'sidebar.information', icon: CircleHelp }
]

export function Sidebar(): React.JSX.Element {
  const { location } = useRouterState()
  const { t } = useTranslation()
  const piChatRunning = usePiChatStore((state) => state.sessions.some((session) => session.isRunning))

  return (
    <nav className="app-sidebar flex w-16 flex-col items-center gap-1 border-r border-zinc-200 bg-white py-4">
      <div className="logo-interaction mb-4" tabIndex={0} aria-label="MoonGlass">
        <img src={logoUrl} alt="MoonGlass" className="logo-small size-9 rounded-lg" />
        <div className="logo-preview" role="tooltip">
          {/* 悬停放大展示完整横幅 Logo（月亮+眼镜图标 + MoonGlass 月之幻镜字标） */}
          <img src={logoBannerUrl} alt="" />
          <strong>MoonGlass</strong>
          <span>{t('sidebar.tagline')}</span>
        </div>
      </div>
      {NAV_ITEMS.map((item) => {
        const active = location.pathname.startsWith(item.to)
        const Icon = item.icon
        return (
          <Link
            key={item.to}
            to={item.to}
            className={`nav-item relative flex h-12 w-12 flex-col items-center justify-center rounded-lg text-xs ${
              active
                ? 'bg-zinc-200 text-zinc-900'
                : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800'
            }`}
          >
            <Icon size={17} strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
            {item.to === '/pi-chat' && piChatRunning && <span className="absolute right-1.5 top-1.5 size-2 animate-pulse rounded-full bg-emerald-500 ring-2 ring-white" aria-label={t('sidebar.piChatRunning')} />}
            <span className="mt-1 scale-90">{t(item.labelKey)}</span>
          </Link>
        )
      })}
      <div className="sidebar-theme mt-auto">
        <button type="button" className="theme-trigger" title={t('sidebar.toggleTheme')} aria-label={t('sidebar.toggleTheme')}><Palette size={17} /></button>
        <div className="theme-popover">
          <div className="theme-popover-title">{t('sidebar.themePopoverTitle')}</div>
          <ThemePicker compact />
        </div>
      </div>
      <div className="mt-2 px-1 text-center text-[10px] leading-tight text-zinc-400">
        v{APP_INFO.version}
      </div>
    </nav>
  )
}
