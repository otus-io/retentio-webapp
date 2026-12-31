'use client'

import AppButton from '@/components/app/AppButton'
import { Modal, Switch } from '@heroui/react'
import { useTranslations } from 'next-intl'

interface StudyAutoplayModalProps {
  fields: string[]
  columns: ReadonlySet<string>
  onChange: (columns: Set<string>) => void
  onClose: () => void
}

/** Switches autoplay on or off for each column of a deck. */
export default function StudyAutoplayModal({ fields, columns, onChange, onClose }: StudyAutoplayModalProps) {
  const t = useTranslations('study')
  const tCommon = useTranslations('common')
  const toggle = (field: string) => {
    const next = new Set(columns)
    if (!next.delete(field)) next.add(field)
    onChange(next)
  }
  return (
    <Modal.Backdrop isOpen onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <Modal.Container>
        <Modal.Dialog className="sm:max-w-100">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>{t('autoplay-title')}</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="space-y-4">
            <p className="text-sm text-muted">{t('autoplay-hint')}</p>
            <div className="flex flex-col divide-y divide-border rounded-2xl bg-default/40 px-4">
              {fields.map((field) => (
                <Switch
                  key={field}
                  className="w-full justify-between py-3"
                  isSelected={columns.has(field)}
                  onChange={() => toggle(field)}
                >
                  <Switch.Content>{field}</Switch.Content>
                  <Switch.Control><Switch.Thumb /></Switch.Control>
                </Switch>
              ))}
            </div>
            <p className="text-xs text-muted">{t('autoplay-order-hint')}</p>
          </Modal.Body>
          <Modal.Footer>
            <AppButton onPress={onClose}>{tCommon('close')}</AppButton>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  )
}
