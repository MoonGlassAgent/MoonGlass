import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { Button } from './Button'
import { Modal } from './Modal'
import { t } from '../../i18n'

type ConfirmOptions = string | {
  title?: string
  message: string
  confirmText?: string
  cancelText?: string
  danger?: boolean
}

const ConfirmContext = createContext<(options: ConfirmOptions) => Promise<boolean>>(() => {
  throw new Error('ConfirmProvider 未挂载')
})

export function useConfirmDialog(): (options: ConfirmOptions) => Promise<boolean> {
  return useContext(ConfirmContext)
}

export function ConfirmProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [request, setRequest] = useState<(Exclude<ConfirmOptions, string> & { resolve: (confirmed: boolean) => void }) | null>(null)
  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise<boolean>((resolve) => {
      setRequest({ ...(typeof options === 'string' ? { message: options } : options), resolve })
    })
  }, [])
  const close = (confirmed: boolean): void => {
    request?.resolve(confirmed)
    setRequest(null)
  }
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={request !== null}
        onClose={() => close(false)}
        title={request?.title ?? t('common.confirm')}
        size="sm"
        footer={(
          <>
            <Button variant="secondary" onClick={() => close(false)}>{request?.cancelText ?? t('common.cancel')}</Button>
            <Button variant={request?.danger ? 'danger' : 'primary'} onClick={() => close(true)}>{request?.confirmText ?? t('common.confirm')}</Button>
          </>
        )}
      >
        <p className="whitespace-pre-wrap break-words text-sm leading-6 text-fg-secondary">{request?.message}</p>
      </Modal>
    </ConfirmContext.Provider>
  )
}
