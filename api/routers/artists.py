from fastapi import APIRouter, Response, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
from database import get_db
from crud import create_row, update_row, delete_row
from models import Artist, ArtistIn
import database

router = APIRouter(prefix="/api/artists", tags=["artists"])


@router.get("", response_model=List[Artist])
async def get_artists(skip: int = 0, limit: int = 100, db: AsyncSession = Depends(get_db)):
    # Try to reflect tables if not already reflected
    if 'artist' not in database.Base.metadata.tables:
        try:
            async with database.engine.begin() as conn:
                await conn.run_sync(database.Base.metadata.reflect)
        except Exception as e:
            raise HTTPException(
                status_code=503,
                detail=f"Database not initialized. Tables not found. Error: {str(e)}. Please ensure database initialization scripts have run."
            )
    
    if 'artist' not in database.Base.metadata.tables:
        raise HTTPException(
            status_code=503,
            detail="Database not initialized. 'artist' table not found. Please ensure database initialization scripts have run."
        )
    
    result = await db.execute(select(database.Base.metadata.tables['artist']).offset(skip).limit(limit))
    rows = result.fetchall()
    return [Artist(artist_id=row.artist_id, name=row.name) for row in rows]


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
    return Artist(artist_id=row.artist_id, name=row.name)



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
