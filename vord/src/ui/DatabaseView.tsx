import { useMemo, useState } from 'react'
import { CalendarDays, Clock, Columns3, ListTodo, Plus, RotateCcw, Table2, Trash2 } from 'lucide-react'
import type { DatabaseProperty, Note } from '../storage/types'
import { Choice } from './Choice'
import { QuickTask, type QuickAdd } from './QuickTask.tsx'
import { parseCsv } from '../files/csv'
import { exportTable } from '../files/database'
import { filterAndSortRows, type PrioritySort } from './databaseRows'
import { BoardView, CalendarView, TimeBlockView } from './PlanningViews'
import { fadeUp } from './motion'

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
const VIEWS = [
  { name: 'List', icon: ListTodo },
  { name: 'Table', icon: Table2 },
  { name: 'Board', icon: Columns3 },
  { name: 'Calendar', icon: CalendarDays },
  { name: 'Time blocks', icon: Clock },
] as const
const PROPERTY_TYPES: DatabaseProperty['type'][] = ['text', 'area', 'subject', 'status', 'priority', 'date']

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
  onImport: (table: string[][]) => void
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

export function DatabaseView({ database, rows, trashedRows, onUpdate, onAddRow, onQuickAdd, onTrashRow, onRestoreRow, onDeleteRow, onAddProperty, onImport }: Props) {
  const columns = database.databaseProperties ?? DEFAULT_PROPERTIES
  const table = () => [['Title', ...columns.map((c) => c.name)], ...rows.map((r) => [r.title, ...columns.map((c) => r.properties?.[c.key] ?? '')])]
  async function importTable(file: File) {
    try {
      const data = file.name.toLowerCase().endsWith('.pdf') ? await (await import('../files/pdf')).pdfLines(file) : parseCsv(await file.text())
      if (data.length < 2) return window.alert('No table rows were found in that file.')
      if (window.confirm(`Add ${data.length - 1} rows? The first line is used as column names.`)) onImport(data)
    } catch {
      window.alert('That file could not be read.')
    }
  }
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [sort, setSort] = useState<PrioritySort>('high')
  const [addingProperty, setAddingProperty] = useState(false)
  const [renamingProperty, setRenamingProperty] = useState<string | null>(null)
  const [renamedProperty, setRenamedProperty] = useState('')
  const [propertyName, setPropertyName] = useState('')
  const [propertyType, setPropertyType] = useState<DatabaseProperty['type']>('text')
  const [showTrash, setShowTrash] = useState(false)
  const [view, setView] = useState<(typeof VIEWS)[number]['name']>((database.databaseType === 'tasks' ? 'List' : 'Table'))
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

  function toggleDone(row: Note) {
    updateProperty(row, 'status', row.properties?.status === 'Done' ? 'Not started' : 'Done')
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

  function savePropertyName(property: DatabaseProperty) {
    const name = renamedProperty.trim()
    if (name && name !== property.name) {
      onUpdate({
        ...database,
        databaseProperties: properties.map((item) => item.key === property.key ? { ...item, name } : item),
        updatedAt: Date.now(),
      })
    }
    setRenamingProperty(null)
    setRenamedProperty('')
  }

  function addProperty(event: React.FormEvent) {
    event.preventDefault()
    const name = propertyName.trim()
    if (!name) return
    onAddProperty({ key: crypto.randomUUID(), name, type: propertyType })
    setPropertyName('')
    setPropertyType('text')
    setAddingProperty(false)
  }

  function pickView(name: (typeof VIEWS)[number]['name']) {
    setView(name)
    fadeUp('.database-stage')
  }

  const isTaskDatabase = database.databaseType === 'tasks'
  const doneCount = visibleRows.filter((row) => row.properties?.status === 'Done').length
  const openCount = visibleRows.length - doneCount
  const completion = visibleRows.length ? Math.round((doneCount / visibleRows.length) * 100) : 0

  return (
    <section className="database-view" aria-label={`${database.title} database`}>
      <div className="database-files">
        <label>Import CSV or PDF <input type="file" accept=".csv,.pdf" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importTable(f); e.target.value = '' }} /></label>
        <button type="button" onClick={() => void exportTable(database.title || 'database', table(), 'csv')}>Export CSV</button>
        <button type="button" onClick={() => void exportTable(database.title || 'database', table(), 'pdf')}>Export PDF</button>
      </div>
      <header className="database-header">
        <div>
          <p className="database-eyebrow">{isTaskDatabase ? 'TASK DATABASE' : 'DATABASE'}</p>
          <h1><input
            className="database-heading-input"
            aria-label="Database title"
            value={database.title}
            onChange={(event) => onUpdate({ ...database, title: event.target.value, updatedAt: Date.now() })}
          /></h1>
          <p className="database-description">
            {isTaskDatabase
              ? `${openCount} open · ${doneCount} completed · ${visibleRows.length} shown. Quick entry below — shortcuts: !high #School today tomorrow`
              : 'Create a row, add properties, then switch between table, board and calendar views.'}
          </p>
          {isTaskDatabase && (
            <div className="database-progress" aria-label={`${completion}% of visible tasks completed`}>
              <div className="database-progress-track"><span style={{ width: `${completion}%` }} /></div>
              <span>{completion}% complete</span>
            </div>
          )}
        </div>
        <div className="database-header-actions">
          <button
            className="database-view-toggle"
            type="button"
            aria-pressed={showTrash}
            onClick={() => setShowTrash((showing) => !showing)}
          >
            {showTrash ? <><RotateCcw size={15} /> Back to database</> : <><Trash2 size={15} /> Trash{trashedRows.length ? ` (${trashedRows.length})` : ''}</>}
          </button>
          {!showTrash && (
            <button className="database-primary" type="button" onClick={onAddRow}>
              <Plus size={15} /> {isTaskDatabase ? 'Add task' : 'Add row'}
            </button>
          )}
        </div>
      </header>

      {!showTrash && (
        <nav className="plan-tabs database-tabs" aria-label="Database view">
          {VIEWS.map(({ name, icon: Icon }) => (
            <button key={name} type="button" aria-pressed={view === name} onClick={() => pickView(name)}>
              <Icon size={14} /> {name}
            </button>
          ))}
        </nav>
      )}

      {!showTrash && (
        <div className="database-controls">
          <input
            aria-label="Filter database rows"
            placeholder="Filter rows…"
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

      <div className="database-stage">
        {!showTrash && view === 'List' && (
          <div className="database-todo">
            <QuickTask label={isTaskDatabase ? 'Add a task…  !high  #area  tomorrow' : 'Quick row…'} onAdd={onQuickAdd} />
            <ul className="database-todo-list">
              {visibleRows.map((row) => (
                <li className="database-todo-item" data-done={row.properties?.status === 'Done'} key={row.id}>
                  <button
                    type="button"
                    className="database-todo-check"
                    aria-label={row.properties?.status === 'Done' ? `Reopen ${row.title}` : `Complete ${row.title}`}
                    aria-pressed={row.properties?.status === 'Done'}
                    onClick={() => toggleDone(row)}
                  />
                  <input
                    className="database-todo-title"
                    aria-label={`Title for ${row.title}`}
                    value={row.title}
                    onChange={(event) => onUpdate({ ...row, title: event.target.value, updatedAt: Date.now() })}
                  />
                  <span className="database-todo-meta">
                    {(['area', 'subject'] as const).map((key) => {
                      const property = properties.find((item) => item.key === key)
                      const value = row.properties?.[key]
                      if (!property || !value || value === 'General') return null
                      return <span className="database-todo-chip" key={key}>{value}</span>
                    })}
                    {row.properties?.date && <span className="database-todo-chip" data-kind="date">{row.properties.date}</span>}
                    <span className="database-todo-chip" data-priority={row.properties?.priority ?? 'Normal'}>{row.properties?.priority ?? 'Normal'}</span>
                    <span className="database-todo-status" data-status={row.properties?.status ?? 'Not started'}>{row.properties?.status ?? 'Not started'}</span>
                  </span>
                  <button
                    type="button"
                    className="database-todo-remove"
                    aria-label={`Move ${row.title} to trash`}
                    title="Move to trash"
                    onClick={() => onTrashRow(row)}
                  ><Trash2 size={14} /></button>
                </li>
              ))}
              {!visibleRows.length && (
                <li className="database-todo-empty">
                  {rows.length === 0
                    ? (isTaskDatabase ? 'No tasks yet. Add your first task above.' : 'No rows yet. Add your first row above.')
                    : 'No matching rows. Add a task or change the filters.'}
                </li>
              )}
            </ul>
            <footer className="database-todo-footer">
              <span>{openCount} open · {visibleRows.length - openCount} done</span>
              <button type="button" className="database-todo-clear" onClick={() => {
                for (const row of visibleRows.filter((item) => item.properties?.status === 'Done')) onTrashRow(row)
              }}>Clear completed</button>
            </footer>
          </div>
        )}

        {!showTrash && view === 'Table' && <QuickTask label={isTaskDatabase ? 'Quick task…' : 'Quick row…'} onAdd={onQuickAdd} />}
        {!showTrash && view === 'Board' && <BoardView rows={visibleRows} onUpdate={onUpdate} onAdd={onQuickAdd} />}
        {!showTrash && view === 'Calendar' && <CalendarView rows={visibleRows} onUpdate={onUpdate} />}
        {!showTrash && view === 'Time blocks' && <TimeBlockView rows={visibleRows} onUpdate={onUpdate} />}
      </div>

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
                    <td><div className="database-row-actions">
                      <button className="database-row-action" type="button" onClick={() => onRestoreRow(row)}><RotateCcw size={13} /> Restore</button>
                      {onDeleteRow && <button className="database-row-action database-danger" type="button" onClick={() => { if (window.confirm(`Delete “${row.title}” permanently?`)) onDeleteRow(row) }}>Delete permanently</button>}
                    </div></td>
                  </tr>
                ))}
                {!trashedRows.length && <tr><td className="database-empty" colSpan={3}>Trash is empty. Deleted rows appear here first.</td></tr>}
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
                        {renamingProperty === property.key ? (
                          <input
                            className="database-property-name-input"
                            aria-label={`Rename ${property.name} property`}
                            autoFocus
                            value={renamedProperty}
                            onChange={(event) => setRenamedProperty(event.target.value)}
                            onBlur={() => savePropertyName(property)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') { event.preventDefault(); savePropertyName(property) }
                            }}
                          />
                        ) : (
                          <button
                            type="button"
                            className="database-property-rename"
                            title={`Rename ${property.name}`}
                            onClick={() => { setRenamingProperty(property.key); setRenamedProperty(property.name) }}
                          >{property.name}</button>
                        )}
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
                        <button className="database-row-action database-row-icon" type="button" title="Move to trash" aria-label={`Move ${row.title} to trash`} onClick={() => onTrashRow(row)}><Trash2 size={14} /></button>
                        {onDeleteRow && <button className="database-row-action database-row-icon database-danger" type="button" title="Delete permanently" aria-label={`Delete ${row.title} permanently`} onClick={() => { if (window.confirm(`Delete “${row.title || 'Untitled'}” permanently?`)) onDeleteRow(row) }}>×</button>}
                      </div>
                    </td>
                  </tr>
                ))}
                {!visibleRows.length && (
                  <tr>
                    <td className="database-empty" colSpan={properties.length + 2}>
                      {rows.length === 0 && isTaskDatabase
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
            <button type="button" className="database-add-row" onClick={onAddRow}><Plus size={14} /> Add row</button>
            {addingProperty ? (
              <form className="database-add-property" onSubmit={addProperty}>
                <input
                  autoFocus
                  aria-label="New property name"
                  placeholder="Property name"
                  value={propertyName}
                  onChange={(event) => setPropertyName(event.target.value)}
                />
                <select aria-label="New property type" value={propertyType} onChange={(event) => {
                  const value = event.target.value
                  if (PROPERTY_TYPES.includes(value as DatabaseProperty['type'])) setPropertyType(value as DatabaseProperty['type'])
                }}>
                  {PROPERTY_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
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
