import { useEffect, useState } from 'react'
import { Laptop, Moon, Sun } from 'lucide-react'
import { applyColorMode, applyStyle, applyTheme, getColorMode, getStyle, getTheme, STYLES, THEMES, type ColorMode, type StyleId, type ThemeId } from '../theme'
import { useTranslation, type MessageKey } from '../i18n'

interface ThemePickerProps {
  compact?: boolean
}

const THEME_NAME_KEYS: Record<ThemeId, MessageKey> = {
  glacier: 'theme.glacier',
  jade: 'theme.jade',
  graphite: 'theme.graphite',
  coral: 'theme.coral'
}

/** 风格预览色（渐变圆片，非文字含义） */
const STYLE_SWATCHES: Record<StyleId, string> = {
  standard: 'linear-gradient(135deg, #e5e7eb 50%, #9ca3af 50%)',
  anime: 'linear-gradient(135deg, #ffd6e7 0%, #e3e9ff 60%, #d4529e 100%)',
  cultivation: 'linear-gradient(135deg, #f3efe4 0%, #c6d4bf 55%, #3f6f5f 100%)',
  comic: 'radial-gradient(circle at 30% 30%, #f2c94c 30%, #1f2937 100%)'
}

export function ThemePicker({ compact = false }: ThemePickerProps): React.JSX.Element {
  const [selected, setSelected] = useState<ThemeId>(getTheme)
  const [colorMode, setColorMode] = useState<ColorMode>(getColorMode)
  const [style, setStyle] = useState<StyleId>(getStyle)
  const { t } = useTranslation()

  useEffect(() => {
    const sync = (event: Event): void => setSelected((event as CustomEvent<ThemeId>).detail)
    window.addEventListener('moonglass-theme-change', sync)
    const syncMode = (event: Event): void => setColorMode((event as CustomEvent<ColorMode>).detail)
    window.addEventListener('moonglass-color-mode-change', syncMode)
    const syncStyle = (event: Event): void => setStyle((event as CustomEvent<StyleId>).detail)
    window.addEventListener('moonglass-style-change', syncStyle)
    return () => {
      window.removeEventListener('moonglass-theme-change', sync)
      window.removeEventListener('moonglass-color-mode-change', syncMode)
      window.removeEventListener('moonglass-style-change', syncStyle)
    }
  }, [])

  const choose = (theme: ThemeId): void => {
    setSelected(theme)
    applyTheme(theme)
  }

  return (
    <div className={compact ? 'space-y-3' : 'space-y-4'}>
      <div className="color-mode-picker" role="radiogroup" aria-label={t('theme.colorMode')}>
        {([
          ['light', 'theme.light', Sun],
          ['dark', 'theme.dark', Moon],
          ['system', 'theme.system', Laptop]
        ] as const).map(([id, nameKey, Icon]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={colorMode === id}
            className={`color-mode-option ${colorMode === id ? 'is-selected' : ''}`}
            onClick={() => { setColorMode(id); applyColorMode(id) }}
            title={t(nameKey)}
          >
            <Icon size={14} />
            {!compact && <span>{t(nameKey)}</span>}
          </button>
        ))}
      </div>
      <div className={compact ? 'theme-picker theme-picker-compact' : 'theme-picker'} role="radiogroup" aria-label={t('theme.accent')}>
        {THEMES.map((theme) => (
          <button
            key={theme.id}
            type="button"
            role="radio"
            aria-checked={selected === theme.id}
            className={`theme-option ${selected === theme.id ? 'is-selected' : ''}`}
            onClick={() => choose(theme.id)}
            title={t(THEME_NAME_KEYS[theme.id])}
          >
            <span className="theme-swatch" style={{ backgroundColor: theme.color }} />
            {!compact && <span>{t(THEME_NAME_KEYS[theme.id])}</span>}
          </button>
        ))}
      </div>
      {/* 界面风格（第三维）：二次元 / 修仙 / 漫画程序员，与强调色、明暗模式正交 */}
      <div className="theme-picker" role="radiogroup" aria-label={t('theme.styleLabel')}>
        {STYLES.map((item) => (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={style === item.id}
            className={`theme-option ${style === item.id ? 'is-selected' : ''}`}
            onClick={() => { setStyle(item.id); applyStyle(item.id) }}
            title={t(item.nameKey)}
          >
            <span className="theme-swatch" style={{ background: STYLE_SWATCHES[item.id] }} />
            {!compact && <span>{t(item.nameKey)}</span>}
          </button>
        ))}
      </div>
    </div>
  )
}
