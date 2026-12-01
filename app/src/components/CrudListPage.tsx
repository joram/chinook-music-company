import React, { useCallback, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  Snackbar,
  Tooltip,
} from '@mui/material';
import { Add, DeleteOutline, EditOutlined } from '@mui/icons-material';
import { Column, EntityList, ListState } from './EntityList';
import { EntityFormDialog, FormField } from './EntityFormDialog';
import { errorMessage } from '../services/api';
import { ListQuery, Page } from '../types';

export interface CrudApi<T> {
  list: (query: ListQuery) => Promise<Page<T>>;
  create: (body: any) => Promise<T>;
  update: (id: number, body: any) => Promise<T>;
  remove: (id: number) => Promise<void>;
}

interface CrudListPageProps<T> {
  title: string;
  subtitle?: React.ReactNode;
  // Singular, lower case: "artist", "song".
  noun: string;
  // Column ids double as the API's sort names.
  columns: Column[];
  api: CrudApi<T>;
  idOf: (item: T) => number;
  labelOf: (item: T) => string;
  // Extra display fields for the table (e.g. joined names).
  toRow?: (item: T) => Record<string, any>;
  // Form fields; a function gets the record being edited (null when adding).
  fields: FormField[] | ((editing: T | null) => FormField[]);
  onRowClick?: (item: T) => void;
  searchPlaceholder?: string;
  deleteNote?: string;
}

type Mode<T> = { kind: 'closed' } | { kind: 'create' } | { kind: 'edit'; item: T };

const formatUpdated = (value: string | null | undefined): React.ReactNode => {
  if (!value) return '—';
  const when = new Date(value);
  const seconds = Math.round((Date.now() - when.getTime()) / 1000);
  let text: string;
  if (seconds < 60) text = 'just now';
  else if (seconds < 3600) text = `${Math.floor(seconds / 60)} min ago`;
  else if (seconds < 86400) text = `${Math.floor(seconds / 3600)} h ago`;
  else text = when.toLocaleDateString();
  return (
    <Tooltip title={when.toLocaleString()}>
      <span>{text}</span>
    </Tooltip>
  );
};

// Every editable list ends with this; it is also the default sort, newest first.
const updatedColumn: Column = {
  id: 'updated_at',
  label: 'Last updated',
  minWidth: 110,
  align: 'right',
  firstDirection: 'desc',
  format: (value) => formatUpdated(value),
};

export function CrudListPage<T>({
  title,
  subtitle,
  noun,
  columns,
  api,
  idOf,
  labelOf,
  toRow,
  fields,
  onRowClick,
  searchPlaceholder,
  deleteNote,
}: CrudListPageProps<T>) {
  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode<T>>({ kind: 'closed' });
  const [deleting, setDeleting] = useState<T | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // The table's current page/sort/search, and a counter so only the newest
  // response is shown when requests overlap.
  const listState = useRef<ListState | null>(null);
  const requestSeq = useRef(0);

  const fetchPage = useCallback(async () => {
    const state = listState.current;
    if (!state) return;
    const seq = ++requestSeq.current;
    setLoading(true);
    try {
      const page = await api.list({
        skip: state.page * state.rowsPerPage,
        limit: state.rowsPerPage,
        sort: state.orderBy,
        order: state.direction,
        q: state.query || undefined,
      });
      if (seq !== requestSeq.current) return;
      setItems(page.items);
      setTotal(page.total);
      setLoadError(null);
    } catch (error) {
      if (seq !== requestSeq.current) return;
      setLoadError(errorMessage(error));
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, [api]);

  const onListChange = useCallback(
    (state: ListState) => {
      listState.current = state;
      fetchPage();
    },
    [fetchPage]
  );

  const editing = mode.kind === 'edit' ? mode.item : null;
  const formFields = typeof fields === 'function' ? fields(editing) : fields;
  const capitalized = noun.charAt(0).toUpperCase() + noun.slice(1);

  const save = async (payload: Record<string, any>) => {
    try {
      if (mode.kind === 'edit') {
        const saved = await api.update(idOf(mode.item), payload);
        setNotice(`Saved ${labelOf(saved)}`);
      } else {
        const created = await api.create(payload);
        setNotice(`Added ${labelOf(created)}`);
      }
      setMode({ kind: 'closed' });
      fetchPage();
    } catch (error) {
      throw new Error(errorMessage(error));
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await api.remove(idOf(deleting));
      setNotice(`Deleted ${labelOf(deleting)}`);
      setDeleting(null);
      fetchPage();
    } catch (error) {
      setDeleteError(errorMessage(error));
    } finally {
      setDeleteBusy(false);
    }
  };

  const byId = new Map(items.map((item) => [idOf(item), item]));
  const rows = items.map((item) => ({ ...item, ...(toRow ? toRow(item) : {}), id: idOf(item) }));

  return (
    <>
      {loadError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          Couldn't load {title.toLowerCase()}: {loadError}
        </Alert>
      )}
      <EntityList
        title={title}
        subtitle={subtitle}
        columns={[...columns, updatedColumn]}
        data={rows}
        onRowClick={onRowClick ? (id) => onRowClick(byId.get(id)!) : undefined}
        defaultSort={{ column: 'updated_at', direction: 'desc' }}
        searchPlaceholder={searchPlaceholder}
        server={{ total, onChange: onListChange, loading }}
        headerAction={
          <Button variant="contained" startIcon={<Add />} onClick={() => setMode({ kind: 'create' })}>
            Add {noun}
          </Button>
        }
        actions={(row) => {
          const item = byId.get(row.id)!;
          return (
            <>
              <Tooltip title={`Edit ${noun}`}>
                <IconButton size="small" aria-label={`Edit ${labelOf(item)}`} onClick={() => setMode({ kind: 'edit', item })}>
                  <EditOutlined fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title={`Delete ${noun}`}>
                <IconButton
                  size="small"
                  aria-label={`Delete ${labelOf(item)}`}
                  onClick={() => {
                    setDeleteError(null);
                    setDeleting(item);
                  }}
                >
                  <DeleteOutline fontSize="small" />
                </IconButton>
              </Tooltip>
            </>
          );
        }}
      />

      <EntityFormDialog
        open={mode.kind !== 'closed'}
        title={mode.kind === 'edit' ? `Edit ${noun}` : `Add ${noun}`}
        submitLabel={mode.kind === 'edit' ? 'Save' : `Add ${noun}`}
        fields={formFields}
        initial={editing as Record<string, any> | null}
        onSubmit={save}
        onClose={() => setMode({ kind: 'closed' })}
      />

      <Dialog open={deleting !== null} onClose={deleteBusy ? undefined : () => setDeleting(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Delete {noun}?</DialogTitle>
        <DialogContent>
          {deleteError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {deleteError}
            </Alert>
          )}
          <DialogContentText>
            {capitalized} “{deleting ? labelOf(deleting) : ''}” will be permanently deleted from this database.
            {deleteNote ? ` ${deleteNote}` : ''}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleting(null)} disabled={deleteBusy}>
            Cancel
          </Button>
          <Button color="error" variant="contained" onClick={confirmDelete} disabled={deleteBusy}>
            {deleteBusy ? 'Deleting…' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={notice !== null}
        autoHideDuration={3000}
        onClose={() => setNotice(null)}
        message={notice}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </>
  );
}
