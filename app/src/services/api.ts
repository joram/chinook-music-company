import axios from 'axios';
import {
  Artist,
  ArtistInput,
  Album,
  AlbumInput,
  Track,
  TrackInput,
  Customer,
  CustomerInput,
  Invoice,
  Employee,
  EmployeeInput,
  Genre,
  MediaType,
  Playlist,
  Page,
  ListQuery,
} from '../types';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Fetch one sorted, searched page; the total comes back in X-Total-Count.
const listPage = async <T>(path: string, query: ListQuery): Promise<Page<T>> => {
  const params: Record<string, string | number> = { skip: query.skip, limit: query.limit };
  if (query.sort) {
    params.sort = query.sort;
    params.order = query.order ?? 'asc';
  }
  if (query.q) params.q = query.q;
  const response = await api.get(path, { params });
  const total = Number(response.headers['x-total-count']);
  return { items: response.data, total: Number.isNaN(total) ? response.data.length : total };
};

export const artistsApi = {
  list: (query: ListQuery) => listPage<Artist>('/api/artists', query),
  getAll: async (skip = 0, limit = 100): Promise<Artist[]> => {
    const response = await api.get('/api/artists', { params: { skip, limit } });
    return response.data;
  },
  getById: async (id: number): Promise<Artist> => {
    const response = await api.get(`/api/artists/${id}`);
    return response.data;
  },
  create: async (body: ArtistInput): Promise<Artist> => (await api.post('/api/artists', body)).data,
  update: async (id: number, body: ArtistInput): Promise<Artist> => (await api.put(`/api/artists/${id}`, body)).data,
  remove: async (id: number): Promise<void> => {
    await api.delete(`/api/artists/${id}`);
  },
};

export const albumsApi = {
  list: (query: ListQuery) => listPage<Album>('/api/albums', query),
  getAll: async (skip = 0, limit = 100, artistId?: number): Promise<Album[]> => {
    const params: any = { skip, limit };
    if (artistId) params.artist_id = artistId;
    const response = await api.get('/api/albums', { params });
    return response.data;
  },
  getById: async (id: number): Promise<Album> => {
    const response = await api.get(`/api/albums/${id}`);
    return response.data;
  },
  create: async (body: AlbumInput): Promise<Album> => (await api.post('/api/albums', body)).data,
  update: async (id: number, body: AlbumInput): Promise<Album> => (await api.put(`/api/albums/${id}`, body)).data,
  remove: async (id: number): Promise<void> => {
    await api.delete(`/api/albums/${id}`);
  },
};

export const tracksApi = {
  list: (query: ListQuery) => listPage<Track>('/api/tracks', query),
  getAll: async (skip = 0, limit = 100, albumId?: number, artistId?: number): Promise<Track[]> => {
    const params: any = { skip, limit };
    if (albumId) params.album_id = albumId;
    if (artistId) params.artist_id = artistId;
    const response = await api.get('/api/tracks', { params });
    return response.data;
  },
  getById: async (id: number): Promise<Track> => {
    const response = await api.get(`/api/tracks/${id}`);
    return response.data;
  },
  create: async (body: TrackInput): Promise<Track> => (await api.post('/api/tracks', body)).data,
  update: async (id: number, body: TrackInput): Promise<Track> => (await api.put(`/api/tracks/${id}`, body)).data,
  remove: async (id: number): Promise<void> => {
    await api.delete(`/api/tracks/${id}`);
  },
};

export const customersApi = {
  list: (query: ListQuery) => listPage<Customer>('/api/customers', query),
  getAll: async (skip = 0, limit = 100): Promise<Customer[]> => {
    const response = await api.get('/api/customers', { params: { skip, limit } });
    return response.data;
  },
  getById: async (id: number): Promise<Customer> => {
    const response = await api.get(`/api/customers/${id}`);
    return response.data;
  },
  create: async (body: CustomerInput): Promise<Customer> => (await api.post('/api/customers', body)).data,
  update: async (id: number, body: CustomerInput): Promise<Customer> =>
    (await api.put(`/api/customers/${id}`, body)).data,
  remove: async (id: number): Promise<void> => {
    await api.delete(`/api/customers/${id}`);
  },
};

export const invoicesApi = {
  getAll: async (skip = 0, limit = 100, customerId?: number): Promise<Invoice[]> => {
    const params: any = { skip, limit };
    if (customerId) params.customer_id = customerId;
    const response = await api.get('/api/invoices', { params });
    return response.data;
  },
  getById: async (id: number): Promise<Invoice> => {
    const response = await api.get(`/api/invoices/${id}`);
    return response.data;
  },
};

export const employeesApi = {
  list: (query: ListQuery) => listPage<Employee>('/api/employees', query),
  getAll: async (skip = 0, limit = 100): Promise<Employee[]> => {
    const response = await api.get('/api/employees', { params: { skip, limit } });
    return response.data;
  },
  getById: async (id: number): Promise<Employee> => (await api.get(`/api/employees/${id}`)).data,
  create: async (body: EmployeeInput): Promise<Employee> => (await api.post('/api/employees', body)).data,
  update: async (id: number, body: EmployeeInput): Promise<Employee> =>
    (await api.put(`/api/employees/${id}`, body)).data,
  remove: async (id: number): Promise<void> => {
    await api.delete(`/api/employees/${id}`);
  },
};

export const mediaTypesApi = {
  getAll: async (): Promise<MediaType[]> => (await api.get('/api/media-types')).data,
};

export const genresApi = {
  getAll: async (skip = 0, limit = 100): Promise<Genre[]> => {
    const response = await api.get('/api/genres', { params: { skip, limit } });
    return response.data;
  },
};

export const playlistsApi = {
  getAll: async (skip = 0, limit = 100): Promise<Playlist[]> => {
    const response = await api.get('/api/playlists', { params: { skip, limit } });
    return response.data;
  },
  getById: async (id: number): Promise<Playlist> => {
    const response = await api.get(`/api/playlists/${id}`);
    return response.data;
  },
};

// A readable message from an API error: the server's "detail" (a string for
// conflicts, a list for validation errors) or the transport error.
export const errorMessage = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) {
      return detail
        .map((d: { loc?: (string | number)[]; msg?: string }) => {
          const field = d.loc?.[d.loc.length - 1];
          return field ? `${String(field).replace(/_/g, ' ')}: ${d.msg}` : d.msg;
        })
        .join('; ');
    }
    return error.message;
  }
  return error instanceof Error ? error.message : String(error);
};

