from fastapi import APIRouter, Response, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
from database import get_db
from crud import create_row, update_row, delete_row
from listing import ListParams, fetch_page, updated_at
from models import Artist, ArtistIn
import database

router = APIRouter(prefix="/api/artists", tags=["artists"])


def _artist(row) -> Artist:
    return Artist(artist_id=row.artist_id, name=row.name, updated_at=updated_at(row))


@router.get("", response_model=List[Artist])
async def get_artists(response: Response, params: ListParams = Depends(), db: AsyncSession = Depends(get_db)):
    t = database.Base.metadata.tables['artist']
    sortable = {'artist_id': t.c.artist_id, 'name': t.c.name}
    if 'updated_at' in t.c:
        sortable['updated_at'] = t.c.updated_at
    rows = await fetch_page(
        db, response, select(t), params, pk=t.c.artist_id, sortable=sortable, searchable=[t.c.name]
    )
    return [_artist(row) for row in rows]


@router.get("/{artist_id}", response_model=Artist)
async def get_artist(artist_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(database.Base.metadata.tables['artist']).where(
            database.Base.metadata.tables['artist'].c.artist_id == artist_id
        )
    )
    row = result.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Artist not found")
    return _artist(row)



@router.post("", response_model=Artist, status_code=201)
async def create_artist(body: ArtistIn, db: AsyncSession = Depends(get_db)):
    new_id = await create_row(db, "artist", "artist_id", body.model_dump())
    return await get_artist(new_id, db)


@router.put("/{artist_id}", response_model=Artist)
async def update_artist(artist_id: int, body: ArtistIn, db: AsyncSession = Depends(get_db)):
    await update_row(db, "artist", "artist_id", artist_id, body.model_dump(), "Artist")
    return await get_artist(artist_id, db)


@router.delete("/{artist_id}", status_code=204)
async def delete_artist(artist_id: int, db: AsyncSession = Depends(get_db)):
    await delete_row(db, "artist", "artist_id", artist_id, "Artist")
    return Response(status_code=204)
