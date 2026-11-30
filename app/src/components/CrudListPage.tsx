import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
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
import { Column, EntityList } from './EntityList';
import { EntityFormDialog, FormField } from './EntityFormDialog';
import { errorMessage } from '../services/api';

export interface CrudApi<T> {
  create: (body: any) => Promise<T>;
  update: (id: number, body: any) => Promise<T>;
  remove: (id: number) => Promise<void>;
}

interface CrudListPageProps<T> {
  title: string;
  subtitle?: React.ReactNode;
  // Singular, lower case: "artist", "song".
  noun: string;
  columns: Column[];
  load: () => Promise<T[]>;
  api: CrudApi<T>;
  idOf: (item: T) => number;
  labelOf: (item: T) => string;
  // Extra display fields for the table (e.g. joined names).
  toRow?: (item: T) => Record<string, any>;
  // Form fields; a function gets the loaded items and the record being edited.
  fields: FormField[] | ((items: T[], editing: T | null) => FormField[]);
  onRowClick?: (item: T) => void;
  defaultSort?: { column: string; direction: 'asc' | 'desc' };
  searchPlaceholder?: string;
  deleteNote?: string;
}

type Mode<T> = { kind: 'closed' } | { kind: 'create' } | { kind: 'edit'; item: T };

export function CrudListPage<T>({
  title,
  subtitle,
  noun,
  columns,
  load,
  api,
  idOf,
  labelOf,
  toRow,
  fields,
  onRowClick,
  defaultSort,
  searchPlaceholder,
  deleteNote,
}: CrudListPageProps<T>) {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode<T>>({ kind: 'closed' });
  const [deleting, setDeleting] = useState<T | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setItems(await load());
      setLoadError(null);
    } catch (error) {
      setLoadError(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [load]);

  useEffect(() => {
    reload();
  }, [reload]);

  const editing = mode.kind === 'edit' ? mode.item : null;
  const formFields = typeof fields === 'function' ? fields(items, editing) : fields;
  const capitalized = noun.charAt(0).toUpperCase() + noun.slice(1);

  const save = async (payload: Record<string, any>) => {
    try {
      if (mode.kind === 'edit') {
        const saved = await api.update(idOf(mode.item), payload);
        setItems((list) => list.map((i) => (idOf(i) === idOf(saved) ? saved : i)));
        setNotice(`Saved ${labelOf(saved)}`);
      } else {
        const created = await api.create(payload);
        setItems((list) => [...list, created]);
        setNotice(`Added ${labelOf(created)}`);
      }
      setMode({ kind: 'closed' });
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
      setItems((list) => list.filter((i) => idOf(i) !== idOf(deleting)));
      setNotice(`Deleted ${labelOf(deleting)}`);
      setDeleting(null);
    } catch (error) {
      setDeleteError(errorMessage(error));
    } finally {
      setDeleteBusy(false);
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" p={4}>
        <CircularProgress />
      </Box>
    );
  }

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
        columns={columns}
        data={rows}
        onRowClick={onRowClick ? (id) => onRowClick(byId.get(id)!) : undefined}
        defaultSort={defaultSort}
        searchPlaceholder={searchPlaceholder}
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
