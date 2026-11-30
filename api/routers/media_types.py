from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
from database import get_db
from models import MediaType
import database

router = APIRouter(prefix="/api/media-types", tags=["media-types"])


@router.get("", response_model=List[MediaType])
async def get_media_types(db: AsyncSession = Depends(get_db)):
    media_type_table = database.Base.metadata.tables['media_type']
    result = await db.execute(select(media_type_table).order_by(media_type_table.c.media_type_id))
    return [MediaType(media_type_id=row.media_type_id, name=row.name) for row in result.fetchall()]
