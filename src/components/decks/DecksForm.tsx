'use client'

import { Card, Form, Label, NumberField } from '@heroui/react'
import { useActionState, useState } from 'react'
import AppButton from '@/components/app/AppButton'
import AppError from '@/components/app/AppError'
import AppInput from '@/components/app/AppInput'
import FieldTagPicker from '@/components/decks/FieldTagPicker'
import clsx from 'clsx'
import { ChevronDown, ChevronUp, LockKeyhole } from 'lucide-react'
import {
  createDeckAction,
  updateDeckAction,
  updateImportedDeckAction,
} from '@/modules/decks/decks.action'
import type { Deck } from '@/modules/decks/decks.schema'
import { useTranslations } from 'next-intl'
import AppBreadcrumbs from '@/components/app/AppBreadcrumbs'
import TagPicker from '@/components/tags/TagPicker'


type DecksCreateFormProps = {
  type: 'create',
  data: null
} | {
  type: 'update',
  data: Deck
}

export default function DecksForm({
  type,
  data,
}: DecksCreateFormProps) {
  const defaultState = type === 'update'
    ? {
      data: {
        name: data.name,
        fields: data.fields,
        field_tags: data.field_tags ?? [],
        rate: data.rate,
        tag_ids: (data.tags ?? []).map((e) => e.id) as string[],
        submissionId: '',
      },
    }
    : {
      data: {
        name: '',
        fields: ['', ''],
        field_tags: [] as string[],
        rate: '20',
        tag_ids: [] as string[],
        submissionId: '',
      },
    }

  const isImported = type === 'update' && Boolean(data.source_deck_id)
  const actionHandler = type === 'create'
    ? createDeckAction
    : isImported
      ? updateImportedDeckAction.bind(null, data.id)
      : updateDeckAction.bind(null, data.id)

  const [state, action, isPending] = useActionState(actionHandler, defaultState)
  // A refused save may still have stored the tags, so later saves always send them.
  const [tagsUncertain, setTagsUncertain] = useState(false)
  if (!tagsUncertain && state && 'success' in state && state.success === false) setTagsUncertain(true)

  return (
    <DecksFormInner
      key={state?.data.submissionId}
      state={state}
      action={action}
      isPending={isPending}
      type={type}
      isImported={isImported}
      savedFieldTags={type === 'update' && !isImported && !tagsUncertain
        ? data.fields.map((_, i) => data.field_tags?.[i] ?? '')
        : undefined}
    />
  )
}

function DecksFormInner({
  type,
  state,
  action,
  isPending,
  isImported,
  savedFieldTags,
}: {
  state: ActionState<any> | null,
  action: (payload: FormData) => void,
  isPending: boolean,
  type: DecksCreateFormProps['type']
  isImported: boolean
  /** The tags as saved, one per column, so an unchanged save can leave them out. */
  savedFieldTags?: string[]
}) {

  const defaultTagIds =
    (state?.data?.tag_ids == null
      ? []
      : Array.isArray(state.data.tag_ids) ? state.data.tag_ids : [state.data.tag_ids]) as string[]


  const t = useTranslations()

  const [fields, setFields] = useState<{ name: string, tag: string, id: string }[]>(() => {
    if (state?.data?.fields && Array.isArray(state.data.fields) && state.data.fields.length >= 2) {
      const tags: string[] = Array.isArray(state.data.field_tags) ? state.data.field_tags : []
      return state.data.fields.map((f: string, i: number) => ({ name: f, tag: tags[i] ?? '', id: crypto.randomUUID() }))
    }
    return Array.from({ length: 2 }).map(() => ({ name: '', tag: '', id: crypto.randomUUID() }))
  })

  function addField() {
    setFields((prev) => [...prev, { name: '', tag: '', id: crypto.randomUUID() }])
  }

  const title = type === 'create' ? t('common.create', { name: t('term.decks') }) : t('common.update', { name: t('term.decks') })

  return (
    <div
      className="mx-auto grid w-full max-w-content items-start gap-4 px-4 py-6 sm:px-6 lg:px-8 xl:px-10"
    >

      <AppBreadcrumbs
        items={[
          { href: '/decks', title: t('term.decks') },
          { title: title, href: '' },
        ]}
      />

      <div className="max-w-lg w-full mx-auto space-y-4">
        {isImported && (
          <Card className="border-border/50" variant="default">
            <Card.Header>
              <div className="flex items-start gap-3">
                <div className="rounded-full bg-accent/10 p-2 text-accent">
                  <LockKeyhole className="size-4" />
                </div>
                <div>
                  <Card.Title>{t('deck-form.imported-title')}</Card.Title>
                  <Card.Description className="mt-1">
                    {t('deck-form.imported-description')}
                  </Card.Description>
                </div>
              </div>
            </Card.Header>
          </Card>
        )}
        <Card>
          <Card.Header>
            <Card.Title>{title}</Card.Title>
          </Card.Header>
          <Form
            action={action}
            validationErrors={state?.validationErrors}
          >
            <Card.Content>
              {savedFieldTags?.map((tag, i) => (
                <input key={i} type="hidden" name="saved_field_tags" value={tag} />
              ))}
              <AppInput
                label={t('term.name')}
                name="name"
                placeholder={t('common.placeholder-enter', { name: t('term.name') })}
                isRequired
                variant="secondary"
                defaultValue={state?.data?.name}
                isReadOnly={isImported}
              />
              {
                fields.map((field, index) => (
                  <div key={field.id} className="flex items-start justify-start gap-2">
                    <AppInput
                      label={index === 0 && 'Field One box per field (at least 2).'}
                      name="fields"
                      aria-label="filed"
                      isRequired
                      variant="secondary"
                      className="flex-1"
                      defaultValue={field.name}
                      placeholder={t('common.placeholder-enter', { name: t('term.fields') })}
                      isReadOnly={isImported}

                    />
                    {!isImported && (
                      <div className={clsx(index === 0 && 'pt-6')}>
                        <FieldTagPicker defaultValue={field.tag} />
                      </div>
                    )}
                    {!isImported && (
                      <div className={clsx(index === 0 && 'pt-6')}>
                        <AppButton
                          variant="danger-soft"
                          // An update only relabels columns, so only the last can go without mislabelling data.
                          isDisabled={fields.length <= 2 || (type === 'update' && index !== fields.length - 1)}
                          onClick={() => {
                            setFields((prev) => prev.filter((f) => f.id !== field.id))
                          }}
                        >
                          {t('common.remove')}
                        </AppButton>
                      </div>
                    )}
                  </div>
                ))
              }

              {!isImported && (
                <AppButton
                  variant="secondary"
                  onClick={addField}
                >
                  {t('common.add', { name: t('term.fields') })}
                </AppButton>
              )}

              <TagPicker
                defaultValue={defaultTagIds}
              />
              {
                defaultTagIds.map((e) => {
                  return <input key={e} defaultValue={e} hidden name="default_tag_ids"></input>
                })
              }
              <NumberField
                formatOptions={{
                  useGrouping: false,
                }}
                maxValue={1000}
                defaultValue={state?.data?.rate}
                minValue={1}
                name="rate"
                variant="secondary"
                isRequired
              >
                <Label>{t('term.rate')} (1–1000)</Label>
                <NumberField.Group
                  className="grid-cols-[1fr_auto]"
                >
                  <NumberField.Input />
                  <div className="flex h-[calc(100%+2px)] flex-col border-l border-field-placeholder/15">
                    <NumberField.IncrementButton className="-ml-px flex h-1/2 w-6 flex-1 rounded-none border-r-0 border-l-0 pt-0.5 text-sm">
                      <ChevronUp className="size-3" />
                    </NumberField.IncrementButton>
                    <NumberField.DecrementButton className="-ml-px flex h-1/2 w-6 flex-1 rounded-none border-r-0 border-l-0 pb-0.5 text-sm">
                      <ChevronDown className="size-3" />
                    </NumberField.DecrementButton>
                  </div>
                </NumberField.Group>
              </NumberField>
            </Card.Content>
            <Card.Footer className="mt-4">
              <AppButton
                isPending={isPending}
                className="w-full"
                type="submit"
                size="lg"
              >
                {t('common.submit')}
              </AppButton>
            </Card.Footer>
          </Form>
        </Card>
        <AppError error={state?.error} />
      </div>
    </div>
  )
}
