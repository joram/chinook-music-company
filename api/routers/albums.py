from fastapi import APIRouter, Response, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List, Optional
from database import get_db
from crud import create_row, update_row, delete_row
from listing import ListParams, fetch_page, updated_at
from models import Album, Artist, AlbumIn
import database

router = APIRouter(prefix="/api/albums", tags=["albums"])


def _album_query():
    artist_table = database.Base.metadata.tables['artist']
    album_table = database.Base.metadata.tables['album']
    columns = [
        album_table.c.album_id,
        album_table.c.title,
        album_table.c.artist_id,
        artist_table.c.name.label('artist_name'),
    ]
    if 'updated_at' in album_table.c:
        columns.append(album_table.c.updated_at)
    query = select(*columns).select_from(
        album_table.join(artist_table, album_table.c.artist_id == artist_table.c.artist_id)
    )
    return query, album_table, artist_table


def _album(row) -> Album:
    return Album(
        album_id=row.album_id,
        title=row.title,
        artist_id=row.artist_id,
        artist=Artist(artist_id=row.artist_id, name=row.artist_name) if row.artist_name else None,
        updated_at=updated_at(row),
    )


@router.get("", response_model=List[Album])
async def get_albums(
    response: Response,
    params: ListParams = Depends(),
    artist_id: Optional[int] = Query(None),
    db: AsyncSession = Depends(get_db)
):
    query, album_table, artist_table = _album_query()
    if artist_id:
        query = query.where(album_table.c.artist_id == artist_id)

    sortable = {
        'album_id': album_table.c.album_id,
        'title': album_table.c.title,
        'artist_name': artist_table.c.name,
    }
    if 'updated_at' in album_table.c:
        sortable['updated_at'] = album_table.c.updated_at
    rows = await fetch_page(
        db, response, query, params,
        pk=album_table.c.album_id,
        sortable=sortable,
        searchable=[album_table.c.title, artist_table.c.name],
    )
    return [_album(row) for row in rows]


@router.get("/{album_id}", response_model=Album)
async def get_album(album_id: int, db: AsyncSession = Depends(get_db)):
    query, album_table, _ = _album_query()
    row = (await db.execute(query.where(album_table.c.album_id == album_id))).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Album not found")
    return _album(row)


@router.post("", response_model=Album, status_code=201)
async def create_album(body: AlbumIn, db: AsyncSession = Depends(get_db)):
    new_id = await create_row(db, "album", "album_id", body.model_dump())
    return await get_album(new_id, db)


@router.put("/{album_id}", response_model=Album)
async def update_album(album_id: int, body: AlbumIn, db: AsyncSession = Depends(get_db)):
    await update_row(db, "album", "album_id", album_id, body.model_dump(), "Album")
    return await get_album(album_id, db)


@router.delete("/{album_id}", status_code=204)
async def delete_album(album_id: int, db: AsyncSession = Depends(get_db)):
    await delete_row(db, "album", "album_id", album_id, "Album")
    return Response(status_code=204)
