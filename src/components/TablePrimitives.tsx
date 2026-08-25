import type { ReactNode } from 'react'

export function EditorCard({
  title,
  count,
  onAdd,
  children,
}: {
  title: string
  count: number
  onAdd: () => void
  children: ReactNode
}) {
  return (
    <section className="editor-card">
      <div className="editor-card__head">
        <div>
          <h3>{title}</h3>
          <span>{count} 项</span>
        </div>
        <button className="add-button" type="button" onClick={onAdd} aria-label={`添加${title}`}>
          ＋ 添加
        </button>
      </div>
      <div className="table-scroll">{children}</div>
    </section>
  )
}

export function DeleteButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button className="delete-button" type="button" onClick={onClick} aria-label={label} title={label}>
      ×
    </button>
  )
}

export const NumberInput = ({ value, onChange, step = 'any' }: { value: number; onChange: (value: number) => void; step?: string }) => (
  <input
    type="number"
    value={Number.isFinite(value) ? value : ''}
    step={step}
    onChange={(event) => onChange(Number(event.target.value))}
  />
)
