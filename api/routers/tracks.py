from fastapi import APIRouter, Response, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List, Optional
from database import get_db
from crud import create_row, update_row, delete_row
from listing import ListParams, fetch_page, updated_at
from models import Track, Album, Artist, Genre, MediaType, TrackIn
import database

router = APIRouter(prefix="/api/tracks", tags=["tracks"])


def _track_query():
    track_table = database.Base.metadata.tables['track']
    album_table = database.Base.metadata.tables['album']
    artist_table = database.Base.metadata.tables['artist']
    genre_table = database.Base.metadata.tables['genre']
    media_type_table = database.Base.metadata.tables['media_type']
    query = select(
        track_table,
        album_table.c.title.label('album_title'),
        artist_table.c.artist_id.label('artist_id'),
        artist_table.c.name.label('artist_name'),
        genre_table.c.name.label('genre_name'),
        media_type_table.c.name.label('media_type_name')
    ).select_from(
        track_table
        .outerjoin(album_table, track_table.c.album_id == album_table.c.album_id)
        .outerjoin(artist_table, album_table.c.artist_id == artist_table.c.artist_id)
        .outerjoin(genre_table, track_table.c.genre_id == genre_table.c.genre_id)
        .outerjoin(media_type_table, track_table.c.media_type_id == media_type_table.c.media_type_id)
    )
    return query, track_table, album_table, artist_table, genre_table


def _track(row) -> Track:
    track_data = {
        'track_id': row.track_id,
        'name': row.name,
        'album_id': row.album_id,
        'media_type_id': row.media_type_id,
        'genre_id': row.genre_id,
        'composer': row.composer,
        'milliseconds': row.milliseconds,
        'bytes': row.bytes,
        'unit_price': row.unit_price,
        'updated_at': updated_at(row),
    }

    if row.album_id and row.album_title:
        track_data['album'] = Album(
            album_id=row.album_id,
            title=row.album_title,
            artist_id=row.artist_id if row.artist_id else 0,
            artist=Artist(artist_id=row.artist_id, name=row.artist_name) if row.artist_name else None,
        )

    if row.genre_id and row.genre_name:
        track_data['genre'] = Genre(genre_id=row.genre_id, name=row.genre_name)

    if row.media_type_id and row.media_type_name:
        track_data['media_type'] = MediaType(media_type_id=row.media_type_id, name=row.media_type_name)

    return Track(**track_data)


@router.get("", response_model=List[Track])
async def get_tracks(
    response: Response,
    params: ListParams = Depends(),
    album_id: Optional[int] = Query(None),
    artist_id: Optional[int] = Query(None),
    db: AsyncSession = Depends(get_db)
):
    query, track_table, album_table, artist_table, genre_table = _track_query()
    if album_id:
        query = query.where(track_table.c.album_id == album_id)
    elif artist_id:
        query = query.where(artist_table.c.artist_id == artist_id)

    sortable = {
        'track_id': track_table.c.track_id,
        'name': track_table.c.name,
        'album_title': album_table.c.title,
        'artist_name': artist_table.c.name,
        'genre_name': genre_table.c.name,
        'composer': track_table.c.composer,
        'milliseconds': track_table.c.milliseconds,
        'unit_price': track_table.c.unit_price,
    }
    if 'updated_at' in track_table.c:
        sortable['updated_at'] = track_table.c.updated_at
    rows = await fetch_page(
        db, response, query, params,
        pk=track_table.c.track_id,
        sortable=sortable,
        searchable=[track_table.c.name, album_table.c.title, artist_table.c.name, genre_table.c.name, track_table.c.composer],
    )
    return [_track(row) for row in rows]


@router.get("/{track_id}", response_model=Track)
async def get_track(track_id: int, db: AsyncSession = Depends(get_db)):
    query, track_table, *_ = _track_query()
    row = (await db.execute(query.where(track_table.c.track_id == track_id))).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Track not found")
    return _track(row)


@router.post("", response_model=Track, status_code=201)
async def create_track(body: TrackIn, db: AsyncSession = Depends(get_db)):
    new_id = await create_row(db, "track", "track_id", body.model_dump())
    return await get_track(new_id, db)


@router.put("/{track_id}", response_model=Track)
async def update_track(track_id: int, body: TrackIn, db: AsyncSession = Depends(get_db)):
    await update_row(db, "track", "track_id", track_id, body.model_dump(), "Track")
    return await get_track(track_id, db)


@router.delete("/{track_id}", status_code=204)
async def delete_track(track_id: int, db: AsyncSession = Depends(get_db)):
    # Nearly every Chinook track is on a playlist; drop it from playlists with
    # the track. Tracks that were sold (invoice lines) still can't be deleted.
    await delete_row(db, "track", "track_id", track_id, "Track", first=[("playlist_track", "track_id")])
    return Response(status_code=204)
