"""Shared create/update/delete helpers for the reflected Chinook tables.

Chinook's primary keys are plain INT columns without a sequence, so new rows
get MAX(id) + 1, taken under a lock that blocks concurrent inserts into the
same table (reads are unaffected).

Foreign keys are NO ACTION, so writes that would orphan or point at missing
rows fail in Postgres; those failures become 409 responses with a readable
message instead of 500s.
"""
import re
from typing import Any, Dict, Optional

from fastapi import HTTPException
from sqlalchemy import delete, func, insert, select, text, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

import database


def table(name: str):
    return database.Base.metadata.tables[name]


def _conflict(e: IntegrityError, action: str) -> HTTPException:
    diag = getattr(e.orig, "diag", None)
    detail = (getattr(diag, "message_detail", None) or str(e.orig)).strip()
    # 'Key (artist_id)=(1) is still referenced from table "album".'
    m = re.search(r'still referenced from table "(\w+)"', detail)
    if m:
        detail = f"Can't {action}: it is still used by {m.group(1).replace('_', ' ')} records."
    return HTTPException(status_code=409, detail=detail)


async def create_row(db: AsyncSession, name: str, pk: str, values: Dict[str, Any]) -> int:
    t = table(name)
    try:
        # name is one of our own table names, never user input.
        await db.execute(text(f"LOCK TABLE {name} IN SHARE ROW EXCLUSIVE MODE"))
        new_id = (await db.execute(select(func.coalesce(func.max(t.c[pk]), 0) + 1))).scalar_one()
        await db.execute(insert(t).values({pk: new_id, **values}))
        await db.commit()
    except IntegrityError as e:
        await db.rollback()
        raise _conflict(e, "save")
    return new_id


async def update_row(db: AsyncSession, name: str, pk: str, row_id: int, values: Dict[str, Any], label: str) -> None:
    t = table(name)
    try:
        result = await db.execute(update(t).where(t.c[pk] == row_id).values(values))
        if result.rowcount == 0:
            await db.rollback()
            raise HTTPException(status_code=404, detail=f"{label} not found")
        await db.commit()
    except IntegrityError as e:
        await db.rollback()
        raise _conflict(e, "save")


async def delete_row(
    db: AsyncSession,
    name: str,
    pk: str,
    row_id: int,
    label: str,
    first: Optional[list] = None,
) -> None:
    """Delete one row. `first` lists (table, column) pairs whose matching rows
    are removed in the same transaction (e.g. a track's playlist entries)."""
    t = table(name)
    try:
        for dep_table, dep_column in first or []:
            dt = table(dep_table)
            await db.execute(delete(dt).where(dt.c[dep_column] == row_id))
        result = await db.execute(delete(t).where(t.c[pk] == row_id))
        if result.rowcount == 0:
            await db.rollback()
            raise HTTPException(status_code=404, detail=f"{label} not found")
        await db.commit()
    except IntegrityError as e:
        await db.rollback()
        raise _conflict(e, "delete")
