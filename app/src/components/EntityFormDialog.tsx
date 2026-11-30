import React, { useEffect, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from '@mui/material';

export type FieldType = 'text' | 'email' | 'integer' | 'price' | 'date' | 'duration' | 'select';

export interface FieldOption {
  value: number;
  label: string;
}

export interface FormField {
  name: string;
  label: string;
  type?: FieldType;
  required?: boolean;
  maxLength?: number;
  options?: FieldOption[];
  helperText?: string;
  // Take half the dialog width on wider screens.
  half?: boolean;
}

// Form state: text inputs hold strings, selects hold the chosen id.
type FormState = Record<string, string | number | null>;

const formatDuration = (ms: number) => {
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

// Entity value -> form state.
export const toFormState = (fields: FormField[], entity?: Record<string, any> | null): FormState => {
  const state: FormState = {};
  for (const field of fields) {
    const value = entity?.[field.name];
    switch (field.type) {
      case 'select':
        state[field.name] = value ?? null;
        break;
      case 'duration':
        state[field.name] = value === null || value === undefined ? '' : formatDuration(Number(value));
        break;
      case 'date':
        state[field.name] = value ? String(value).slice(0, 10) : '';
        break;
      default:
        state[field.name] = value === null || value === undefined ? '' : String(value);
    }
  }
  return state;
};

const validate = (field: FormField, raw: string | number | null): string | null => {
  const empty = raw === null || raw === '' || (typeof raw === 'string' && raw.trim() === '');
  if (empty) return field.required ? 'Required' : null;
  if (field.type === 'select') return null;
  const value = String(raw).trim();
  if (field.maxLength && value.length > field.maxLength) return `At most ${field.maxLength} characters`;
  switch (field.type) {
    case 'integer':
      return /^\d+$/.test(value) ? null : 'Whole number';
    case 'price':
      return /^\d+(\.\d{1,2})?$/.test(value) ? null : 'Amount like 0.99';
    case 'duration':
      return /^\d+:[0-5]\d$/.test(value) ? null : 'Minutes:seconds, like 3:45';
    case 'email':
      return /^[^\s@]+@[^\s@]+$/.test(value) ? null : 'Email address';
    default:
      return null;
  }
};

// Form state -> API body: blanks become null, numbers become numbers.
const toPayload = (fields: FormField[], state: FormState): Record<string, any> => {
  const payload: Record<string, any> = {};
  for (const field of fields) {
    const raw = state[field.name];
    const value = typeof raw === 'string' ? raw.trim() : raw;
    if (value === '' || value === null) {
      payload[field.name] = null;
      continue;
    }
    switch (field.type) {
      case 'integer':
        payload[field.name] = parseInt(String(value), 10);
        break;
      case 'duration': {
        const [minutes, seconds] = String(value).split(':').map(Number);
        payload[field.name] = (minutes * 60 + seconds) * 1000;
        break;
      }
      default:
        payload[field.name] = value;
    }
  }
  return payload;
};

interface EntityFormDialogProps {
  open: boolean;
  title: string;
  fields: FormField[];
  initial?: Record<string, any> | null;
  submitLabel?: string;
  onSubmit: (payload: Record<string, any>) => Promise<void>;
  onClose: () => void;
}

export const EntityFormDialog: React.FC<EntityFormDialogProps> = ({
  open,
  title,
  fields,
  initial,
  submitLabel = 'Save',
  onSubmit,
  onClose,
}) => {
  const [state, setState] = useState<FormState>({});
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setState(toFormState(fields, initial));
      setTouched(false);
      setError(null);
      setSaving(false);
    }
    // Reset only when the dialog opens or switches record; option lists
    // changing underneath shouldn't wipe what the user typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial]);

  const errors = Object.fromEntries(fields.map((f) => [f.name, validate(f, state[f.name] ?? null)]));
  const invalid = Object.values(errors).some(Boolean);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (invalid) return;
    setSaving(true);
    setError(null);
    try {
      await onSubmit(toPayload(fields, state));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setSaving(false);
    }
  };

  const set = (name: string, value: string | number | null) => setState((s) => ({ ...s, [name]: value }));

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="sm">
      <form onSubmit={submit} noValidate>
        <DialogTitle>{title}</DialogTitle>
        <DialogContent dividers>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
            {fields.map((field, i) => {
              const message = touched ? errors[field.name] : null;
              const span = field.half ? undefined : '1 / -1';
              const label = field.required ? `${field.label} *` : field.label;
              if (field.type === 'select') {
                const options = field.options ?? [];
                const selected = options.find((o) => o.value === state[field.name]) ?? null;
                return (
                  <Autocomplete
                    key={field.name}
                    sx={{ gridColumn: span }}
                    options={options}
                    value={selected}
                    onChange={(_, option) => set(field.name, option ? option.value : null)}
                    getOptionLabel={(o) => o.label}
                    isOptionEqualToValue={(a, b) => a.value === b.value}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label={label}
                        autoFocus={i === 0}
                        error={Boolean(message)}
                        helperText={message ?? field.helperText}
                      />
                    )}
                  />
                );
              }
              return (
                <TextField
                  key={field.name}
                  sx={{ gridColumn: span }}
                  label={label}
                  type={field.type === 'date' ? 'date' : field.type === 'email' ? 'email' : 'text'}
                  inputMode={field.type === 'integer' || field.type === 'price' ? 'decimal' : undefined}
                  InputLabelProps={field.type === 'date' ? { shrink: true } : undefined}
                  value={state[field.name] ?? ''}
                  onChange={(e) => set(field.name, e.target.value)}
                  autoFocus={i === 0}
                  error={Boolean(message)}
                  helperText={message ?? field.helperText}
                  inputProps={{ maxLength: field.maxLength }}
                />
              );
            })}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={saving}>
            {saving ? 'Saving…' : submitLabel}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};
