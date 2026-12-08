import Link from 'next/link'
import { parsePresenters } from '@/lib/presenters'

/**
 * Render a block's `presenter:` value with each real person linked to their
 * /presenters page. Labels such as "Various" stay plain text. "hosted by X"
 * links X and keeps the "Hosted by" wording.
 */
export function PresenterNames({
  value,
  className,
}: {
  value: string | null | undefined
  className?: string
}) {
  const refs = parsePresenters(value)
  if (refs.length === 0) return null
  return (
    <span className={className}>
      {refs.map((r, i) => (
        <span key={`${r.key}-${i}`}>
          {i > 0 && ', '}
          {r.role === 'host' && 'Hosted by '}
          {r.linkable ? (
            <Link
              href={`/presenters/${r.key}`}
              className="no-underline hover:underline"
            >
              {r.name}
            </Link>
          ) : (
            r.name
          )}
        </span>
      ))}
    </span>
  )
}
