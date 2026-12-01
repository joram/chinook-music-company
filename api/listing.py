"""Server-side sorting, searching and paging for the list endpoints.

Each list endpoint passes its base query plus the columns it can sort and
search on. The total row count (after search, before paging) goes back in the
X-Total-Count header so the response body stays a plain list.
"""
from typing import Any, Dict, List, Optional, Sequence

from fastapi import HTTPException, Query, Response
from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

TOTAL_HEADER = "X-Total-Count"


class ListParams:
    """Query parameters shared by every list endpoint (a FastAPI dependency)."""

    def __init__(
        self,
        skip: int = Query(0, ge=0),
        limit: int = Query(100, ge=1, le=10000),
        sort: Optional[str] = Query(None, description="Column to sort by"),
        order: str = Query("asc", pattern="^(asc|desc)$"),
        q: Optional[str] = Query(None, max_length=200, description="Case-insensitive search"),
    ):
        self.skip = skip
        self.limit = limit
        self.sort = sort
        self.order = order
        self.q = q.strip() if q else None


async def fetch_page(
    db: AsyncSession,
    response: Response,
    query,
    params: ListParams,
    *,
    pk,
    sortable: Dict[str, Any],
    searchable: Sequence[Any] = (),
) -> List[Any]:
    """Run `query` with the search, sort and page from `params`.

    `sortable` maps sort names (the column ids the frontend uses) to
    expressions. Rows are always tie-broken by `pk`, so pages are stable.
    Empty values sort last in both directions.
    """
    if params.q and searchable:
        pattern = f"%{params.q}%"
        query = query.where(or_(*(cast(col, String).ilike(pattern) for col in searchable)))

    total = (await db.execute(select(func.count()).select_from(query.order_by(None).subquery()))).scalar_one()
    response.headers[TOTAL_HEADER] = str(total)

    order_by = [pk.asc()]
    # updated_at is always accepted: if the column couldn't be added (see
    # audit.py), every row counts as untouched and the order falls back to id.
    sortable = {"updated_at": pk, **sortable}
    if params.sort:
        if params.sort not in sortable:
            raise HTTPException(
                status_code=422,
                detail=f"Can't sort by {params.sort!r}; use one of: {', '.join(sorted(sortable))}.",
            )
        col = sortable[params.sort]
        primary = col.desc() if params.order == "desc" else col.asc()
        order_by.insert(0, primary.nulls_last())

    result = await db.execute(query.order_by(*order_by).offset(params.skip).limit(params.limit))
    return result.fetchall()


def updated_at(row) -> Optional[Any]:
    """The row's updated_at, or None when the column doesn't exist."""
    return row._mapping.get("updated_at")
