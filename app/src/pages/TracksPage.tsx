import React, { useEffect, useState } from 'react';
import { CrudListPage } from '../components/CrudListPage';
import { albumsApi, genresApi, mediaTypesApi, tracksApi } from '../services/api';
import { Album, Genre, MediaType, Track } from '../types';

const loadTracks = () => tracksApi.getAll(0, 10000);

const formatDuration = (ms: number) => {
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

const byLabel = (a: { label: string }, b: { label: string }) => a.label.localeCompare(b.label);

export const TracksPage: React.FC = () => {
  const [albums, setAlbums] = useState<Album[]>([]);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [mediaTypes, setMediaTypes] = useState<MediaType[]>([]);

  useEffect(() => {
    Promise.all([albumsApi.getAll(0, 5000), genresApi.getAll(0, 1000), mediaTypesApi.getAll()])
      .then(([a, g, m]) => {
        setAlbums(a);
        setGenres(g);
        setMediaTypes(m);
      })
      .catch((e) => console.error('Error fetching song options:', e));
  }, []);

  const albumOptions = albums
    .map((a) => ({ value: a.album_id, label: a.artist?.name ? `${a.title} — ${a.artist.name}` : a.title }))
    .sort(byLabel);
  const genreOptions = genres.map((g) => ({ value: g.genre_id, label: g.name ?? `Genre ${g.genre_id}` })).sort(byLabel);
  const mediaOptions = mediaTypes.map((m) => ({ value: m.media_type_id, label: m.name ?? `Type ${m.media_type_id}` }));

  return (
    <CrudListPage<Track>
      title="Songs"
      subtitle="Every track in the catalog."
      noun="song"
      columns={[
        { id: 'track_id', label: 'ID', minWidth: 50, width: 80, align: 'right' },
        { id: 'name', label: 'Name', minWidth: 220 },
        { id: 'album_title', label: 'Album', minWidth: 150 },
        { id: 'artist_name', label: 'Artist', minWidth: 150 },
        { id: 'genre_name', label: 'Genre', minWidth: 100 },
        { id: 'milliseconds', label: 'Duration', minWidth: 80, align: 'right', format: (v: number) => formatDuration(v) },
        {
          id: 'unit_price',
          label: 'Price',
          minWidth: 70,
          align: 'right',
          format: (v: number | string) => `$${Number(v).toFixed(2)}`,
        },
      ]}
      load={loadTracks}
      api={tracksApi}
      idOf={(t) => t.track_id}
      labelOf={(t) => t.name}
      toRow={(t) => ({
        album_title: t.album?.title ?? '—',
        artist_name: t.album?.artist?.name ?? '—',
        genre_name: t.genre?.name ?? '—',
      })}
      fields={[
        { name: 'name', label: 'Name', required: true, maxLength: 200 },
        { name: 'album_id', label: 'Album', type: 'select', options: albumOptions },
        { name: 'genre_id', label: 'Genre', type: 'select', options: genreOptions, half: true },
        { name: 'media_type_id', label: 'Media type', type: 'select', required: true, options: mediaOptions, half: true },
        { name: 'composer', label: 'Composer', maxLength: 220 },
        { name: 'milliseconds', label: 'Duration', type: 'duration', required: true, helperText: 'Minutes:seconds', half: true },
        { name: 'unit_price', label: 'Price', type: 'price', required: true, helperText: 'e.g. 0.99', half: true },
        { name: 'bytes', label: 'File size (bytes)', type: 'integer' },
      ]}
      defaultSort={{ column: 'name', direction: 'asc' }}
      searchPlaceholder="Search songs, albums, artists or genres"
      deleteNote="It is also removed from any playlists. Songs that appear on invoices can't be deleted."
    />
  );
};
