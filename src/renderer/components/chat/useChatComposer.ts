import { type ClipboardEvent, type KeyboardEvent, useCallback, useEffect, useRef, useState } from 'react'
import type { ImageAttachment } from '@shared/types'
import { t, type MessageKey } from '../../i18n/index.ts'

const MAX_IMAGE_EDGE = 2000
const MAX_RAW_IMAGE_BYTES = 15 * 1024 * 1024

function canvasHasAlpha(canvas: HTMLCanvasElement): boolean {
  const context = canvas.getContext('2d')
  if (!context) return false
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
  for (let index = 3; index < data.length; index += 4) {
    if (data[index] < 255) return true
  }
  return false
}

export async function fileToImageAttachment(file: File): Promise<ImageAttachment> {
  const bitmap = await createImageBitmap(file)
  try {
    const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('canvas 2d context unavailable')
    context.drawImage(bitmap, 0, 0, width, height)
    const mimeType = canvasHasAlpha(canvas) ? 'image/png' : 'image/jpeg'
    const dataUrl = canvas.toDataURL(mimeType, 0.9)
    return { mimeType, data: dataUrl.slice(dataUrl.indexOf(',') + 1) }
  } finally {
    bitmap.close()
  }
}

interface ChatComposerOptions {
  history: string[]
  disabled?: boolean
  resetKey?: string | number
  imageErrorKey: MessageKey
  onSend: (text: string, images?: ImageAttachment[]) => void
  hasExtraContent?: boolean
  composeText?: (text: string) => string
  onDidSend?: () => void
}

export function useChatComposer({ history, disabled = false, resetKey, imageErrorKey, onSend, hasExtraContent = false, composeText, onDidSend }: ChatComposerOptions): {
  input: string
  setInput: (value: string) => void
  updateInput: (value: string) => void
  images: ImageAttachment[]
  setImages: React.Dispatch<React.SetStateAction<ImageAttachment[]>>
  imageError: string
  fileInputRef: React.RefObject<HTMLInputElement | null>
  textareaRef: React.RefObject<HTMLTextAreaElement | null>
  addImages: (files: Iterable<File>) => Promise<void>
  handlePaste: (event: ClipboardEvent<HTMLTextAreaElement>) => void
  handleKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void
  handleSend: () => void
} {
  const [input, setInput] = useState('')
  const [images, setImages] = useState<ImageAttachment[]>([])
  const [imageError, setImageError] = useState('')
  const [historyIndex, setHistoryIndex] = useState<number | null>(null)
  const historyDraftRef = useRef('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    setHistoryIndex(null)
    historyDraftRef.current = input
  }, [resetKey])

  const updateInput = useCallback((value: string): void => {
    setInput(value)
    setHistoryIndex(null)
    historyDraftRef.current = value
  }, [])

  const addImages = useCallback(async (files: Iterable<File>): Promise<void> => {
    const added: ImageAttachment[] = []
    for (const file of files) {
      if (!file.type.startsWith('image/')) continue
      if (file.size > MAX_RAW_IMAGE_BYTES) {
        setImageError(t(imageErrorKey, { name: file.name || file.type }))
        continue
      }
      try {
        added.push(await fileToImageAttachment(file))
      } catch {
        setImageError(t(imageErrorKey, { name: file.name || file.type }))
      }
    }
    if (added.length > 0) {
      setImageError('')
      setImages((current) => [...current, ...added])
    }
  }, [imageErrorKey])

  const handleSend = useCallback((): void => {
    if (disabled || (!input.trim() && images.length === 0 && !hasExtraContent)) return
    onSend(composeText ? composeText(input) : input, images.length > 0 ? images : undefined)
    setInput('')
    setImages([])
    setImageError('')
    setHistoryIndex(null)
    historyDraftRef.current = ''
    onDidSend?.()
  }, [composeText, disabled, hasExtraContent, images, input, onDidSend, onSend])

  const recallInput = useCallback((direction: 'previous' | 'next'): void => {
    if (history.length === 0) return
    if (direction === 'previous') {
      if (historyIndex === null) historyDraftRef.current = input
      const nextIndex = historyIndex === null ? history.length - 1 : Math.max(0, historyIndex - 1)
      setHistoryIndex(nextIndex)
      setInput(history[nextIndex]!)
      return
    }
    if (historyIndex === null) return
    if (historyIndex >= history.length - 1) {
      setHistoryIndex(null)
      setInput(historyDraftRef.current)
      return
    }
    const nextIndex = historyIndex + 1
    setHistoryIndex(nextIndex)
    setInput(history[nextIndex]!)
  }, [history, historyIndex, input])

  const handleKeyDown = useCallback((event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.nativeEvent.isComposing) return
    if (!event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
      const beforeCursor = event.currentTarget.value.slice(0, event.currentTarget.selectionStart)
      const afterCursor = event.currentTarget.value.slice(event.currentTarget.selectionEnd)
      const atFirstLine = !beforeCursor.includes('\n')
      const atLastLine = !afterCursor.includes('\n')
      if (event.key === 'ArrowUp' && (historyIndex !== null || !input || atFirstLine)) {
        event.preventDefault()
        recallInput('previous')
        return
      }
      if (event.key === 'ArrowDown' && historyIndex !== null && atLastLine) {
        event.preventDefault()
        recallInput('next')
        return
      }
    }
    if (event.key === 'Enter' && (event.ctrlKey || event.altKey) && !event.shiftKey && !event.metaKey) {
      event.preventDefault()
      const element = event.currentTarget
      const start = element.selectionStart
      updateInput(`${element.value.slice(0, start)}\n${element.value.slice(element.selectionEnd)}`)
      requestAnimationFrame(() => {
        element.selectionStart = start + 1
        element.selectionEnd = start + 1
      })
      return
    }
    if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
      event.preventDefault()
      handleSend()
    }
  }, [handleSend, historyIndex, input, recallInput, updateInput])

  const handlePaste = useCallback((event: ClipboardEvent<HTMLTextAreaElement>): void => {
    const files = [...event.clipboardData.items]
      .filter((item) => item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter((file): file is File => file !== null)
    if (files.length > 0) {
      event.preventDefault()
      void addImages(files)
    }
  }, [addImages])

  return {
    input, setInput, updateInput, images, setImages, imageError,
    fileInputRef, textareaRef, addImages, handlePaste, handleKeyDown, handleSend
  }
}
