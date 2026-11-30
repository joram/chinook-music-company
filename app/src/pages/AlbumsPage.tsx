import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CrudListPage } from '../components/CrudListPage';
import { albumsApi, artistsApi } from '../services/api';
import { Album, Artist } from '../types';

const loadAlbums = () => albumsApi.getAll(0, 5000);

export const AlbumsPage: React.FC = () => {
  const navigate = useNavigate();
  const [artists, setArtists] = useState<Artist[]>([]);

  useEffect(() => {
    artistsApi.getAll(0, 5000).then(setArtists).catch((e) => console.error('Error fetching artists:', e));
  }, []);

  const artistOptions = artists
    .map((a) => ({ value: a.artist_id, label: a.name ?? `Artist ${a.artist_id}` }))
    .sort((a, b) => a.label.localeCompare(b.label));

  return (
    <CrudListPage<Album>
      title="Albums"
      subtitle="Every album in the catalog. Select one to see its tracks."
      noun="album"
      columns={[
        { id: 'album_id', label: 'ID', minWidth: 50, width: 80, align: 'right' },
        { id: 'title', label: 'Title', minWidth: 200 },
        { id: 'artist_name', label: 'Artist', minWidth: 150 },
      ]}
      load={loadAlbums}
      api={albumsApi}
      idOf={(a) => a.album_id}
      labelOf={(a) => a.title}
      toRow={(a) => ({ artist_name: a.artist?.name ?? '—' })}
      fields={[
        { name: 'title', label: 'Title', required: true, maxLength: 160 },
        { name: 'artist_id', label: 'Artist', type: 'select', required: true, options: artistOptions },
      ]}
      onRowClick={(a) => navigate(`/artists/${a.artist_id}/albums/${a.album_id}`)}
      defaultSort={{ column: 'title', direction: 'asc' }}
      searchPlaceholder="Search albums or artists"
      deleteNote="Albums with songs can't be deleted until their songs are."
    />
  );
};
