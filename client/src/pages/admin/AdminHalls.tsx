import { useEffect, useState, type FormEvent } from 'react'
import {
  AlertDialog,
  Button,
  Container,
  Dialog,
  Flex,
  Heading,
  IconButton,
  Section,
  Select,
  Spinner,
  Table,
  Text,
  TextField,
  Tooltip,
} from '@radix-ui/themes'
import { toast } from 'sonner'
import { isHall, listOf } from '../../api/checks.ts'
import { apiFetch } from '../../api/client.ts'
import { errorMessage } from '../../api/errorMessage.ts'
import type { CreateHallRequest, HallDto, HallType, UpdateHallRequest } from '../../api/types.ts'
import ErrorCallout from '../../components/ErrorCallout.tsx'
import { HALL_TYPES, HALL_TYPE_INFO, hallTypeInfo } from '../../utils/hallType.ts'

// Same limits as HallService in the API.
const MAX_NAME_LENGTH = 100
const MAX_ROWS = 50
const MAX_SEATS_PER_ROW = 50

const byName = (a: HallDto, b: HallDto) => a.name.localeCompare(b.name, 'et')

interface HallTypeSelectProps {
  value: HallType
  onChange: (type: HallType) => void
  id?: string
  'aria-label'?: string
  disabled?: boolean
}

/** Teater / Kino / Kontsert / Stand-up; the API stores the English value. */
function HallTypeSelect({ value, onChange, id, 'aria-label': ariaLabel, disabled }: HallTypeSelectProps) {
  return (
    <Select.Root value={value} onValueChange={(next) => onChange(next as HallType)} disabled={disabled}>
      <Select.Trigger id={id} aria-label={ariaLabel} />
      <Select.Content>
        {HALL_TYPES.map((type) => (
          <Select.Item key={type} value={type}>{HALL_TYPE_INFO[type].label}</Select.Item>
        ))}
      </Select.Content>
    </Select.Root>
  )
}

export default function AdminHalls() {
  const [halls, setHalls] = useState<HallDto[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    apiFetch('/api/halls', { check: listOf(isHall) })
      .then(data => { if (!cancelled) setHalls(data) })
      .catch(err => { if (!cancelled) setLoadError(errorMessage(err)) })
    return () => { cancelled = true }
  }, [])

  const handleCreated = (hall: HallDto) => {
    setHalls(prev => [...(prev ?? []), hall].sort(byName))
  }

  const handleSaved = (hall: HallDto) => {
    setHalls(prev => (prev ?? []).map(h => (h.id === hall.id ? hall : h)).sort(byName))
  }

  const handleDeleted = (id: number) => {
    setHalls(prev => (prev ?? []).filter(h => h.id !== id))
  }

  return (
    <Container size="3" px="4">
      <Section size="2">
        <Flex align="center" justify="between" gap="3" wrap="wrap" mb="5">
          <Heading as="h1" size="8">Saalid</Heading>
          <CreateHallDialog onCreated={handleCreated} />
        </Flex>

        {loadError ? (
          <ErrorCallout message={loadError} />
        ) : halls === null ? (
          <Flex align="center" gap="2">
            <Spinner />
            <Text color="gray">Laen saale…</Text>
          </Flex>
        ) : halls.length === 0 ? (
          <Text as="p" color="gray">Saale veel pole. Lisa esimene saal nupuga „Lisa saal“.</Text>
        ) : (
          <Table.Root variant="surface" className="admin-table">
            <Table.Header>
              <Table.Row>
                {/* Fixed share, so the columns don't jump when a row switches to the rename field. */}
                <Table.ColumnHeaderCell width="40%">Nimi</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell>Tüüp</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell justify="end">Ridu</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell justify="end">Kohti reas</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell justify="end">Kohti kokku</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell justify="end">Tegevused</Table.ColumnHeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {halls.map(hall => (
                <HallRow
                  key={hall.id}
                  hall={hall}
                  onSaved={handleSaved}
                  onDeleted={handleDeleted}
                />
              ))}
            </Table.Body>
          </Table.Root>
        )}
      </Section>
    </Container>
  )
}

interface HallRowProps {
  hall: HallDto
  onSaved: (hall: HallDto) => void
  onDeleted: (id: number) => void
}

/** One table row; while editing, the name becomes a text field and the type a select. */
function HallRow({ hall, onSaved, onDeleted }: HallRowProps) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(hall.name)
  const [type, setType] = useState<HallType>(hall.type)
  const [saving, setSaving] = useState(false)

  const startEditing = () => {
    setName(hall.name)
    setType(hall.type)
    setEditing(true)
  }

  // The type select sits in its own cell, outside the form; its value comes from state.
  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (trimmed === hall.name && type === hall.type) {
      setEditing(false)
      return
    }

    setSaving(true)
    try {
      const body: UpdateHallRequest = { name: trimmed, type }
      onSaved(await apiFetch(`/api/halls/${hall.id}`, { check: isHall, method: 'PUT', body }))
      setEditing(false)
      toast.success('Saal muudetud')
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Table.Row align="center">
      <Table.RowHeaderCell>
        {editing ? (
          <form onSubmit={handleSave}>
            <Flex align="center" gap="2">
              <TextField.Root
                aria-label="Saali nimi"
                value={name}
                onChange={event => setName(event.target.value)}
                onKeyDown={event => { if (event.key === 'Escape') setEditing(false) }}
                maxLength={MAX_NAME_LENGTH}
                required
                autoFocus
                disabled={saving}
                style={{ minWidth: '12rem' }}
              />
              <Tooltip content="Salvesta">
                <IconButton type="submit" aria-label="Salvesta" loading={saving}>
                  <i className="ti ti-check" aria-hidden="true" />
                </IconButton>
              </Tooltip>
              <Tooltip content="Loobu">
                <IconButton
                  type="button"
                  variant="soft"
                  color="gray"
                  aria-label="Loobu"
                  disabled={saving}
                  onClick={() => setEditing(false)}
                >
                  <i className="ti ti-x" aria-hidden="true" />
                </IconButton>
              </Tooltip>
            </Flex>
          </form>
        ) : (
          hall.name
        )}
      </Table.RowHeaderCell>
      <Table.Cell>
        {editing ? (
          <HallTypeSelect value={type} onChange={setType} aria-label="Saali tüüp" disabled={saving} />
        ) : (
          hallTypeInfo(hall.type).label
        )}
      </Table.Cell>
      <Table.Cell justify="end" className="tabular">{hall.rows}</Table.Cell>
      <Table.Cell justify="end" className="tabular">{hall.seatsPerRow}</Table.Cell>
      <Table.Cell justify="end" className="tabular">{hall.seatCount}</Table.Cell>
      <Table.Cell justify="end">
        <Flex gap="2" justify="end">
          <Tooltip content="Muuda">
            <IconButton
              variant="soft"
              color="gray"
              aria-label={`Muuda: ${hall.name}`}
              disabled={editing}
              onClick={startEditing}
            >
              <i className="ti ti-pencil" aria-hidden="true" />
            </IconButton>
          </Tooltip>
          <DeleteHallDialog hall={hall} onDeleted={onDeleted} />
        </Flex>
      </Table.Cell>
    </Table.Row>
  )
}

interface DeleteHallDialogProps {
  hall: HallDto
  onDeleted: (id: number) => void
}

/** Trash button + confirmation. A 409 (hall has events) is shown as a toast with the API's message. */
function DeleteHallDialog({ hall, onDeleted }: DeleteHallDialogProps) {
  const [open, setOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await apiFetch(`/api/halls/${hall.id}`, { method: 'DELETE' })
      setOpen(false)
      onDeleted(hall.id)
      toast.success('Saal kustutatud')
    } catch (err) {
      setOpen(false)
      toast.error(errorMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <AlertDialog.Root open={open} onOpenChange={next => { if (!deleting) setOpen(next) }}>
      <Tooltip content="Kustuta">
        <AlertDialog.Trigger>
          <IconButton variant="soft" color="red" aria-label={`Kustuta: ${hall.name}`}>
            <i className="ti ti-trash" aria-hidden="true" />
          </IconButton>
        </AlertDialog.Trigger>
      </Tooltip>

      <AlertDialog.Content maxWidth="450px">
        <AlertDialog.Title>Kustuta saal</AlertDialog.Title>
        <AlertDialog.Description size="2">
          Kas kustutada saal „{hall.name}“ koos kõigi selle {hall.seatCount} kohaga? Seda ei saa tagasi võtta.
        </AlertDialog.Description>

        <Flex gap="3" mt="4" justify="end">
          <AlertDialog.Cancel>
            <Button variant="soft" color="gray" disabled={deleting}>Loobu</Button>
          </AlertDialog.Cancel>
          {/* A plain Button, not AlertDialog.Action, so the dialog stays open while deleting. */}
          <Button color="red" loading={deleting} onClick={handleDelete}>Kustuta</Button>
        </Flex>
      </AlertDialog.Content>
    </AlertDialog.Root>
  )
}

/** "Lisa saal" button + form dialog. Errors are shown as toasts; the dialog stays open. */
function CreateHallDialog({ onCreated }: { onCreated: (hall: HallDto) => void }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [rows, setRows] = useState('')
  const [seatsPerRow, setSeatsPerRow] = useState('')
  const [type, setType] = useState<HallType>('Theatre')
  const [saving, setSaving] = useState(false)

  const total = Number(rows) * Number(seatsPerRow)

  const handleOpenChange = (next: boolean) => {
    if (saving) return
    if (next) {
      setName('')
      setRows('')
      setSeatsPerRow('')
      setType('Theatre')
    }
    setOpen(next)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    try {
      const body: CreateHallRequest = {
        name: name.trim(),
        rows: Number(rows),
        seatsPerRow: Number(seatsPerRow),
        type,
      }
      onCreated(await apiFetch('/api/halls', { check: isHall, method: 'POST', body }))
      setOpen(false)
      toast.success('Saal lisatud')
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Trigger>
        <Button>
          <i className="ti ti-plus" aria-hidden="true" /> Lisa saal
        </Button>
      </Dialog.Trigger>

      <Dialog.Content maxWidth="450px">
        <Dialog.Title>Lisa saal</Dialog.Title>
        <Dialog.Description size="2" mb="4" color="gray">
          Kohad luuakse automaatselt ridade ja kohtade arvu järgi. Hiljem saab muuta ainult nime ja tüüpi.
        </Dialog.Description>

        <form onSubmit={handleSubmit}>
          <Flex direction="column" gap="4">
            <Flex direction="column" gap="1">
              <Text as="label" htmlFor="hall-name" size="2" weight="medium">Nimi</Text>
              <TextField.Root
                id="hall-name"
                value={name}
                onChange={event => setName(event.target.value)}
                maxLength={MAX_NAME_LENGTH}
                required
                autoFocus
              />
            </Flex>

            <Flex direction="column" gap="1">
              <Text as="label" htmlFor="hall-type" size="2" weight="medium">Saali tüüp</Text>
              <HallTypeSelect id="hall-type" value={type} onChange={setType} />
            </Flex>

            <Flex gap="3">
              <Flex direction="column" gap="1" flexGrow="1">
                <Text as="label" htmlFor="hall-rows" size="2" weight="medium">Ridu</Text>
                <TextField.Root
                  id="hall-rows"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_ROWS}
                  step={1}
                  value={rows}
                  onChange={event => setRows(event.target.value)}
                  required
                />
              </Flex>
              <Flex direction="column" gap="1" flexGrow="1">
                <Text as="label" htmlFor="hall-seats-per-row" size="2" weight="medium">Kohti reas</Text>
                <TextField.Root
                  id="hall-seats-per-row"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_SEATS_PER_ROW}
                  step={1}
                  value={seatsPerRow}
                  onChange={event => setSeatsPerRow(event.target.value)}
                  required
                />
              </Flex>
            </Flex>

            <Text size="2" color="gray" className="tabular">
              {total > 0 ? `Kokku ${total} kohta` : `Kuni ${MAX_ROWS} rida ja ${MAX_SEATS_PER_ROW} kohta reas`}
            </Text>

            <Flex gap="3" justify="end">
              <Dialog.Close>
                <Button type="button" variant="soft" color="gray" disabled={saving}>Loobu</Button>
              </Dialog.Close>
              <Button type="submit" loading={saving}>Lisa saal</Button>
            </Flex>
          </Flex>
        </form>
      </Dialog.Content>
    </Dialog.Root>
  )
}
