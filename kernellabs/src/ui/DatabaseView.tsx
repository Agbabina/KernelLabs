import { useMemo, useState } from 'react'
import type { DatabaseProperty, Note } from '../storage/types'
import { Choice } from './Choice'
import { QuickTask, type QuickAdd } from './QuickTask'
import { filterAndSortRows, type PrioritySort } from './databaseRows'
import { BoardView, CalendarView, TimeBlockView } from './PlanningViews'

const DEFAULT_PROPERTIES: DatabaseProperty[] = [
  { key: 'area', name: 'Area', type: 'area' },
  { key: 'subject', name: 'Subject', type: 'subject' },
  { key: 'status', name: 'Status', type: 'status' },
  { key: 'priority', name: 'Priority', type: 'priority' },
]

const STATUSES = ['Not started', 'In progress', 'Review', 'Done', 'Blocked']
const PRIORITIES = ['Low', 'Normal', 'High', 'Urgent']
const COLORS = ['blue', 'yellow', 'purple', 'green', 'red']
const SUGGESTED: Partial<Record<DatabaseProperty['type'], string[]>> = {
  area: ['General', 'School', 'Personal'],
  subject: ['Maths', 'English', 'Physics', 'Chemistry', 'Biology'],
}
const VIEWS = ['Table', 'Board', 'Calendar', 'Time blocks'] as const

interface Props {
  database: Note
  rows: Note[]
  trashedRows: Note[]
  onUpdate: (note: Note) => void
  onAddRow: () => void
  onQuickAdd: QuickAdd
  onTrashRow: (note: Note) => void
  onRestoreRow: (note: Note) => void
  onDeleteRow?: (note: Note) => void
  onAddProperty: (property: DatabaseProperty) => void
}

function colorIndex(seed: string): number {
  let hash = 2166136261
  for (const char of seed) {
    hash ^= char.charCodeAt(0)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0) % COLORS.length
}

function propertyColor(type: DatabaseProperty['type'], value: string, rowId: string): string {
  if (type === 'status') {
    if (value === 'Not started') return 'blue'
    if (value === 'In progress') return 'yellow'
    if (value === 'Review') return 'purple'
    if (value === 'Done') return 'green'
    if (value === 'Blocked') return 'red'
  }
  if (type === 'priority') {
    if (value === 'Low') return 'green'
    if (value === 'Normal') return 'blue'
    if (value === 'High') return 'yellow'
    if (value === 'Urgent') return 'red'
  }
  return COLORS[colorIndex(`${rowId}:${value}`)]
}

export function DatabaseView({ database, rows, trashedRows, onUpdate, onAddRow, onQuickAdd, onTrashRow, onRestoreRow, onDeleteRow, onAddProperty }: Props) {
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [sort, setSort] = useState<PrioritySort>('high')
  const [addingProperty, setAddingProperty] = useState(false)
  const [propertyName, setPropertyName] = useState('')
  const [showTrash, setShowTrash] = useState(false)
  const [view, setView] = useState<(typeof VIEWS)[number]>('Table')
  const properties = database.databaseProperties ?? DEFAULT_PROPERTIES

  const visibleRows = useMemo(
    () => filterAndSortRows(rows, query, statusFilter, sort),
    [rows, query, statusFilter, sort],
  )

  function updateProperty(row: Note, key: string, value: string) {
    onUpdate({
      ...row,
      properties: { ...row.properties, [key]: value },
      updatedAt: Date.now(),
    })
  }

  // Everything already used in a column is offered again.
  const choices = (property: DatabaseProperty) => [...new Set([
    ...(SUGGESTED[property.type] ?? []),
    ...rows.map((row) => row.properties?.[property.key] ?? '').filter(Boolean),
  ])]

  function removeProperty(property: DatabaseProperty) {
    if (!window.confirm(`Delete the “${property.name}” property and its values from every row?`)) return
    onUpdate({ ...database, databaseProperties: properties.filter((p) => p.key !== property.key), updatedAt: Date.now() })
    for (const row of rows) {
      const nextProperties = { ...row.properties }
      delete nextProperties[property.key]
      onUpdate({ ...row, properties: nextProperties, updatedAt: Date.now() })
    }
  }

  function addProperty(event: React.FormEvent) {
    event.preventDefault()
    const name = propertyName.trim()
    if (!name) return
    onAddProperty({ key: crypto.randomUUID(), name, type: 'text' })
    setPropertyName('')
    setAddingProperty(false)
  }

  return (
    <section className="database-view" aria-label={`${database.title} database`}>
      <header className="database-header">
        <div>
          <p className="database-eyebrow">{database.title.toLowerCase().includes('task') ? 'TASK DATABASE' : 'DATABASE'}</p>
          <h1><input
            className="database-heading-input"
            aria-label="Database title"
            value={database.title}
            onChange={(event) => onUpdate({ ...database, title: event.target.value, updatedAt: Date.now() })}
          /></h1>
          <p className="database-description">Type below and press Enter. Shortcuts: !high  #School  today  tomorrow</p>
        </div>
        <div className="database-header-actions">
          <button
            className="database-view-toggle"
            type="button"
            aria-pressed={showTrash}
            onClick={() => setShowTrash((showing) => !showing)}
          >
            {showTrash ? 'Back to database' : `Trash (${trashedRows.length})`}
          </button>
          {!showTrash && (
            <button className="database-primary" type="button" onClick={onAddRow}>
              + {database.title.toLowerCase().includes('task') ? 'Add task' : 'Add row'}
            </button>
          )}
        </div>
      </header>

      {!showTrash && (
        <nav className="plan-tabs" aria-label="Database view">
          {VIEWS.map((name) => (
            <button key={name} type="button" aria-pressed={view === name} onClick={() => setView(name)}>{name}</button>
          ))}
        </nav>
      )}

      {!showTrash && (
        <div className="database-controls">
          <input
            aria-label="Filter database rows"
            placeholder="Filter rows..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <select aria-label="Filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">All statuses</option>
            {STATUSES.map((status) => <option key={status}>{status}</option>)}
          </select>
          <label>
            Sort priority
            <select aria-label="Sort by priority" value={sort} onChange={(event) => {
              const value = event.target.value
              if (value === 'high' || value === 'low' || value === 'none') setSort(value)
            }}>
              <option value="high">High to low</option>
              <option value="low">Low to high</option>
              <option value="none">Recently updated</option>
            </select>
          </label>
        </div>
      )}

      {!showTrash && view === 'Table' && <QuickTask label={database.databaseType === 'tasks' ? 'Quick task…' : 'Quick row…'} onAdd={onQuickAdd} />}
      {!showTrash && view === 'Board' && <BoardView rows={visibleRows} onUpdate={onUpdate} onAdd={onQuickAdd} />}
      {!showTrash && view === 'Calendar' && <CalendarView rows={visibleRows} onUpdate={onUpdate} />}
      {!showTrash && view === 'Time blocks' && <TimeBlockView rows={visibleRows} onUpdate={onUpdate} />}

      <div className="database-table-wrap" hidden={!showTrash && view !== 'Table'}>
        <table className="database-table">
          {showTrash ? (
            <>
              <thead>
                <tr><th scope="col">Title</th><th scope="col">Moved to trash</th><th scope="col">Action</th></tr>
              </thead>
              <tbody>
                {trashedRows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.title}</td>
                    <td>{row.deletedAt ? new Date(row.deletedAt).toLocaleString() : ''}</td>
                    <td><button className="database-row-action" type="button" onClick={() => onRestoreRow(row)}>Restore</button>{onDeleteRow && <button className="database-row-action database-danger" type="button" onClick={() => { if (window.confirm(`Delete “${row.title}” permanently?`)) onDeleteRow(row) }}>Delete permanently</button>}</td>
                  </tr>
                ))}
                {!trashedRows.length && <tr><td className="database-empty" colSpan={3}>Trash is empty.</td></tr>}
              </tbody>
            </>
          ) : (
            <>
              <thead>
                <tr>
                  <th scope="col">Title</th>
                  {properties.map((property) => (
                    <th scope="col" key={property.key}>
                      <span className="database-property-heading">
                        {property.name}
                        <button type="button" className="database-hide-column" aria-label={`Delete ${property.name} property`} title={`Delete ${property.name} property`} onClick={() => removeProperty(property)}>×</button>
                      </span>
                    </th>
                  ))}
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <input
                        className="database-title-input"
                        aria-label={`Title for ${row.title}`}
                        value={row.title}
                        onChange={(event) => onUpdate({ ...row, title: event.target.value, updatedAt: Date.now() })}
                      />
                    </td>
                    {properties.map((property) => {
                      const value = row.properties?.[property.key] ?? ''
                      const color = propertyColor(property.type, value, row.id)
                      if (property.type === 'status' || property.type === 'priority') {
                        const options = property.type === 'status' ? STATUSES : PRIORITIES
                        return (
                          <td key={property.key}>
                            <select
                              className="database-value-select"
                              data-color={color}
                              aria-label={`${property.name} for ${row.title}`}
                              value={value}
                              onChange={(event) => updateProperty(row, property.key, event.target.value)}
                            >
                              <option value="">—</option>
                              {options.map((option) => <option key={option}>{option}</option>)}
                            </select>
                          </td>
                        )
                      }
                      if (property.type === 'date') {
                        return <td key={property.key}><input className="database-date-input" type="date" aria-label={`${property.name} for ${row.title}`} value={value} onChange={(event) => updateProperty(row, property.key, event.target.value)} /></td>
                      }
                      return (
                        <td key={property.key}>
                          <Choice
                            value={value}
                            options={choices(property)}
                            color={value ? color : undefined}
                            label={`${property.name} for ${row.title}`}
                            onChange={(next) => updateProperty(row, property.key, next)}
                          />
                        </td>
                      )
                    })}
                    <td>
                      <div className="database-row-actions">
                        <button className="database-row-action" type="button" onClick={() => onTrashRow(row)}>Move to trash</button>
                        {onDeleteRow && <button className="database-row-action database-danger" type="button" onClick={() => { if (window.confirm(`Delete “${row.title || 'Untitled'}” permanently?`)) onDeleteRow(row) }}>Delete</button>}
                      </div>
                    </td>
                  </tr>
                ))}
                {!visibleRows.length && (
                  <tr>
                    <td className="database-empty" colSpan={properties.length + 2}>
                      {rows.length === 0 && database.databaseType === 'tasks'
                        ? 'No tasks yet. Add a task to get started.'
                        : rows.length === 0
                          ? 'No rows yet. Add a row to get started.'
                          : 'No matching rows. Add a row or change the filters.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </>
          )}
        </table>
      </div>

      <div className="database-footer">
        {!showTrash && (
          <>
            <button type="button" className="database-add-row" onClick={onAddRow}>+ Add row</button>
            {addingProperty ? (
              <form className="database-add-property" onSubmit={addProperty}>
                <input
                  autoFocus
                  aria-label="New property name"
                  placeholder="Property name"
                  value={propertyName}
                  onChange={(event) => setPropertyName(event.target.value)}
                />
                <button type="submit">Add property</button>
                <button type="button" onClick={() => { setAddingProperty(false); setPropertyName('') }}>Cancel</button>
              </form>
            ) : (
              <button type="button" className="database-add-property-trigger" onClick={() => setAddingProperty(true)}>+ Add property</button>
            )}
          </>
        )}
        <span>{showTrash ? trashedRows.length : visibleRows.length} {((showTrash ? trashedRows.length : visibleRows.length) === 1) ? 'row' : 'rows'}</span>
      </div>
    </section>
  )
}
