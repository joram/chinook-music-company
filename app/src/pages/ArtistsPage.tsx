import React from 'react';
import { useNavigate } from 'react-router-dom';
import { CrudListPage } from '../components/CrudListPage';
import { artistsApi } from '../services/api';
import { Artist } from '../types';

const loadArtists = () => artistsApi.getAll(0, 1000);

export const ArtistsPage: React.FC = () => {
  const navigate = useNavigate();
  return (
    <CrudListPage<Artist>
      title="Artists"
      subtitle="Every artist in the catalog. Select one to see their albums."
      noun="artist"
      columns={[
        { id: 'artist_id', label: 'ID', minWidth: 50, width: 80, align: 'right' },
        { id: 'name', label: 'Name', minWidth: 200 },
      ]}
      load={loadArtists}
      api={artistsApi}
      idOf={(a) => a.artist_id}
      labelOf={(a) => a.name ?? `Artist ${a.artist_id}`}
      fields={[{ name: 'name', label: 'Name', required: true, maxLength: 120 }]}
      onRowClick={(a) => navigate(`/artists/${a.artist_id}`)}
      defaultSort={{ column: 'name', direction: 'asc' }}
      searchPlaceholder="Search artists"
      deleteNote="Artists with albums can't be deleted until their albums are."
    />
  );
};
