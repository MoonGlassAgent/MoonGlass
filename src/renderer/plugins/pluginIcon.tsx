import {
  BookOpen, Boxes, CircuitBoard, Code2, Columns3, Factory, FlaskConical,
  LayoutDashboard, Puzzle, ScrollText, ShieldCheck
} from 'lucide-react'

const ICON_MAP: Record<string, typeof Puzzle> = {
  Code2,
  CircuitBoard,
  ShieldCheck,
  Columns3,
  LayoutDashboard,
  FlaskConical,
  Boxes,
  Factory,
  BookOpen,
  ScrollText
}

export function PluginIcon({
  name,
  size = 14,
  className
}: {
  name: string
  size?: number
  className?: string
}): React.JSX.Element {
  const Icon = ICON_MAP[name] ?? Puzzle
  return <Icon size={size} className={className} />
}
