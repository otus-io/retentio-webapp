'use client'

import RubyText from '@/components/app/RubyText'
import FactsAudioPlayButton from '@/components/facts/FactsAudioPlayButton'
import StudyCardMedia from '@/components/study/StudyCardMedia'
import { useAutoplayQueue } from '@/hooks/useAutoplayQueue'
import { type CardEntry, parseMediaUrl } from '@/modules/cards/cards.schema'
import { wikiRubyPlainText } from '@/utils/wiki-ruby'

interface StudyCardSideProps {
  entries: CardEntry[]
  deckId: string
  factId: string
  imported: boolean
  /** Columns whose audio plays by itself, one after another, while `active` */
  autoplay?: { columns: ReadonlySet<string>, active: boolean }
}

export default function StudyCardSide({ entries, deckId, factId, imported, autoplay }: StudyCardSideProps) {
  const queued = entries.flatMap((e, i) => (e.audio && e.field && autoplay?.columns.has(e.field) ? [i] : []))
  const { turn, done } = useAutoplayQueue(queued, !!autoplay?.active)
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      {entries.map((entry, index) => {
        const altText = entry.field ?? wikiRubyPlainText(entry.text ?? '')
        return (
          <div key={index} className="flex flex-col items-center gap-2">
            {entry.field && <span className="text-xs uppercase tracking-wide text-muted">{entry.field}</span>}
            {(entry.text || entry.audio) && (
              <div className="flex items-center gap-2">
                {entry.text && (
                  <span className="whitespace-pre-wrap text-2xl font-medium"><RubyText text={entry.text} /></span>
                )}
                {entry.audio && (
                  <FactsAudioPlayButton
                    mediaId={parseMediaUrl(entry.audio).id}
                    deckId={deckId}
                    factId={factId}
                    imported={imported}
                    autoPlay={turn === index}
                    onAutoPlayDone={() => done(index)}
                  />
                )}
              </div>
            )}
            {entry.image && <StudyCardMedia url={entry.image} kind="image" alt={altText} />}
            {entry.video && <StudyCardMedia url={entry.video} kind="video" alt={altText} />}
          </div>
        )
      })}
    </div>
  )
}
