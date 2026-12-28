import { useState } from 'react'
import { COLORS, loadOwn, saveOwn, type BlockTemplate, type Field, type FieldKind } from './templates'

export function BlockMaker({ onDone, onClose }: { onDone: (template: BlockTemplate) => void; onClose: () => void }) {
  const [own, setOwn] = useState(loadOwn)
  const [name, setName] = useState('')
  const [color, setColor] = useState(COLORS[0])
  const [fields, setFields] = useState<Field[]>([{ label: '', kind: 'text' }])
  const filled = fields.filter((f) => f.label.trim())
  const change = (index: number, patch: Partial<Field>) => setFields(fields.map((f, i) => i === index ? { ...f, ...patch } : f))

  function remove(id: string) {
    const next = own.filter((t) => t.id !== id)
    saveOwn(next)
    setOwn(next)
  }

  return (
    <div className="overlay" onMouseDown={onClose}>
      <form
        className="math-dialog block-maker"
        role="dialog"
        aria-label="Make your own block"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => { if (e.key === 'Escape') onClose() }}
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim() || !filled.length) return
          const template = { id: crypto.randomUUID(), name: name.trim(), color, fields: filled }
          saveOwn([...own, template])
          onDone(template)
        }}
      >
        <strong>Make your own block</strong>
        <input autoFocus aria-label="Block name" placeholder="Name, e.g. Lab result" value={name} onChange={(e) => setName(e.target.value)} />
        <div className="block-colors" role="radiogroup" aria-label="Color">
          {COLORS.map((c, i) => (
            <button type="button" key={c} role="radio" aria-checked={color === c} aria-label={`Color ${i + 1}`} style={{ background: c }} onClick={() => setColor(c)} />
          ))}
        </div>
        {fields.map((field, index) => (
          <div className="block-row" key={index}>
            <input aria-label={`Field ${index + 1} name`} placeholder="Field name" value={field.label} onChange={(e) => change(index, { label: e.target.value })} />
            <select aria-label={`Field ${index + 1} type`} value={field.kind} onChange={(e) => change(index, { kind: e.target.value as FieldKind })}>
              <option value="text">Words</option>
              <option value="maths">Maths</option>
            </select>
            {fields.length > 1 && <button type="button" aria-label={`Remove field ${index + 1}`} onClick={() => setFields(fields.filter((_, i) => i !== index))}>×</button>}
          </div>
        ))}
        <button type="button" onClick={() => setFields([...fields, { label: '', kind: 'text' }])}>+ Field</button>
        <div className="block-row">
          <button type="submit" disabled={!name.trim() || !filled.length}>Save and insert</button>
          <button type="button" onClick={onClose}>Cancel</button>
        </div>
        {own.length > 0 && <p>Your blocks (deleting one keeps the blocks already in notes)</p>}
        {own.map((t) => (
          <div className="block-row" key={t.id}>
            <span>{t.name}</span>
            <button type="button" aria-label={`Delete template ${t.name}`} onClick={() => remove(t.id)}>Delete</button>
          </div>
        ))}
      </form>
    </div>
  )
}
