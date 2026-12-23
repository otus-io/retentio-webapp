'use client'

import { Modal } from '@heroui/react'
import { Check, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import AppButton from '@/components/app/AppButton'
import AppInput from '@/components/app/AppInput'
import AppTextarea from '@/components/app/AppTextarea'
import FieldTagPicker from '@/components/decks/FieldTagPicker'
import type { PendingDeckContribution } from '@/modules/contributions/contributions.schema'
import type { Deck } from '@/modules/decks/decks.schema'

export type ContributionForm = 'field_rename' | 'deck_tags' | 'description_edit' | null

/** The backend caps a deck description at 500 bytes of UTF-8, not 500 characters. */
const MAX_DESCRIPTION_BYTES = 500

const FORM_TITLES = {
  field_rename: 'contributions.field-rename-title',
  deck_tags: 'contributions.deck-tags-title',
  description_edit: 'contributions.description-title',
} as const

function parseTags(value: string) {
  return [...new Set(value.split(/[,，\n]/).map((tag) => tag.trim()).filter(Boolean))]
}

interface ContributionFormModalProps {
  deck: Deck
  kind: Exclude<ContributionForm, null>
  existing?: PendingDeckContribution
  onClose: () => void
  onSave: (contribution: PendingDeckContribution) => void
}

export function ContributionFormModal({ deck, kind, existing, onClose, onSave }: ContributionFormModalProps) {
  const t = useTranslations()
  const [proposedFields, setProposedFields] = useState(
    existing?.kind === 'field_rename' ? existing.proposedFields : deck.fields,
  )
  const currentTags = deck.fields.map((_, index) => deck.field_tags?.[index] ?? '')
  const [proposedTags, setProposedTags] = useState(
    (existing?.kind === 'field_rename' ? existing.proposedFieldTags : undefined) ?? currentTags,
  )
  const [addTagsInput, setAddTagsInput] = useState(existing?.kind === 'deck_tags' ? existing.addTags.join(', ') : '')
  const [removeTagsInput, setRemoveTagsInput] = useState(existing?.kind === 'deck_tags' ? existing.removeTags.join(', ') : '')
  const currentDescription = deck.description ?? ''
  const [proposedDescription, setProposedDescription] = useState(
    existing?.kind === 'description_edit' ? existing.proposedDescription : currentDescription,
  )
  const [message, setMessage] = useState(existing?.kind === kind ? existing.message ?? '' : '')
  const fieldsChanged = proposedFields.some((field, index) => field.trim() !== deck.fields[index])
  const tagsChanged = proposedTags.some((tag, index) => tag !== currentTags[index])
  const fieldsValid = proposedFields.every((field) => field.trim().length > 0)
  const hasTagChanges = parseTags(addTagsInput).length > 0 || parseTags(removeTagsInput).length > 0
  const description = proposedDescription.trim()
  const descriptionValid = description.length > 0
    && new TextEncoder().encode(description).length <= MAX_DESCRIPTION_BYTES
    && description !== currentDescription.trim()
  const canSave = kind === 'field_rename'
    ? (fieldsChanged || tagsChanged) && fieldsValid
    : kind === 'description_edit' ? descriptionValid : hasTagChanges
  const note = message.trim() ? { message: message.trim() } : {}

  const save = () => {
    if (kind === 'field_rename') {
      const fields = proposedFields.map((field) => field.trim())
      onSave({
        id: 'field_rename',
        kind: 'field_rename',
        preview: fields
          .map((field, index) => proposedTags[index] ? `${field} (${proposedTags[index]})` : field)
          .join(' · '),
        proposedFields: fields,
        ...(tagsChanged ? { proposedFieldTags: proposedTags } : {}),
        ...note,
        savedAt: new Date().toISOString(),
      })
      return
    }

    if (kind === 'description_edit') {
      onSave({
        id: 'description_edit',
        kind: 'description_edit',
        // Cut by code point so an emoji is never split in half.
        preview: Array.from(description).length > 80 ? `${Array.from(description).slice(0, 79).join('')}…` : description,
        proposedDescription: description,
        ...note,
        savedAt: new Date().toISOString(),
      })
      return
    }

    const addTags = parseTags(addTagsInput)
    const removeTags = parseTags(removeTagsInput)
    onSave({
      id: 'deck_tags',
      kind: 'deck_tags',
      preview: [...addTags.map((tag) => `+${tag}`), ...removeTags.map((tag) => `−${tag}`)].join(' · '),
      addTags,
      removeTags,
      ...note,
      savedAt: new Date().toISOString(),
    })
  }

  return (
    <Modal.Backdrop isOpen onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <Modal.Container>
        <Modal.Dialog className="sm:max-w-2xl">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>{t(FORM_TITLES[kind])}</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="space-y-4">
            {kind === 'field_rename'
              ? deck.fields.map((field, index) => (
                <div className="grid gap-2 sm:grid-cols-2" key={`${field}-${index}`}>
                  <AppInput
                    isReadOnly
                    label={t('contributions.current-field', { number: index + 1 })}
                    value={field}
                    inputProps={{ variant: 'secondary' }}
                  />
                  <div className="flex items-end gap-2">
                    <div className="min-w-0 flex-1">
                      <AppInput
                        label={t('contributions.suggested-field', { number: index + 1 })}
                        value={proposedFields[index] ?? ''}
                        onChange={(value) => setProposedFields((current) => (
                          current.map((item, i) => i === index ? value : item)
                        ))}
                        inputProps={{ variant: 'secondary' }}
                      />
                    </div>
                    <FieldTagPicker
                      defaultValue={proposedTags[index]}
                      onChange={(tag) => setProposedTags((current) => (
                        current.map((item, i) => i === index ? tag : item)
                      ))}
                    />
                  </div>
                </div>
              ))
              : kind === 'description_edit'
                ? (
                  <>
                    <AppTextarea
                      isReadOnly
                      label={t('contributions.current-description')}
                      value={currentDescription || '—'}
                      inputProps={{ variant: 'secondary' }}
                    />
                    <AppTextarea
                      label={t('contributions.suggested-description')}
                      value={proposedDescription}
                      onChange={setProposedDescription}
                      inputProps={{ variant: 'secondary' }}
                    />
                  </>
                )
                : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <AppInput
                      label={t('contributions.add-tags')}
                      description={t('contributions.tags-description')}
                      value={addTagsInput}
                      onChange={setAddTagsInput}
                      inputProps={{ variant: 'secondary' }}
                    />
                    <AppInput
                      label={t('contributions.remove-tags')}
                      description={t('contributions.tags-description')}
                      value={removeTagsInput}
                      onChange={setRemoveTagsInput}
                      inputProps={{ variant: 'secondary' }}
                    />
                  </div>
                )}
            <AppInput
              label={t('contributions.message')}
              placeholder={t('contributions.message-placeholder')}
              value={message}
              onChange={setMessage}
              maxLength={2000}
              inputProps={{ variant: 'secondary' }}
            />
          </Modal.Body>
          <Modal.Footer>
            <AppButton isIconOnly aria-label={t('common.cancel')} variant="primary" onPress={onClose}>
              <X className="size-4" />
            </AppButton>
            <AppButton
              isIconOnly
              aria-label={t('common.save')}
              variant="primary"
              isDisabled={!canSave}
              onPress={save}
            >
              <Check className="size-4" />
            </AppButton>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  )
}
