from fastapi import APIRouter, Response, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
from database import get_db
from crud import create_row, update_row, delete_row
from listing import ListParams, fetch_page, updated_at
from models import Customer, Employee, CustomerIn
import database

router = APIRouter(prefix="/api/customers", tags=["customers"])


def _customer_query():
    customer_table = database.Base.metadata.tables['customer']
    employee_table = database.Base.metadata.tables['employee']
    query = select(
        customer_table,
        employee_table.c.first_name.label('support_rep_first_name'),
        employee_table.c.last_name.label('support_rep_last_name')
    ).select_from(
        customer_table.outerjoin(
            employee_table,
            customer_table.c.support_rep_id == employee_table.c.employee_id
        )
    )
    return query, customer_table


def _customer(row) -> Customer:
    customer_data = {
        'customer_id': row.customer_id,
        'first_name': row.first_name,
        'last_name': row.last_name,
        'company': row.company,
        'address': row.address,
        'city': row.city,
        'state': row.state,
        'country': row.country,
        'postal_code': row.postal_code,
        'phone': row.phone,
        'fax': row.fax,
        'email': row.email,
        'support_rep_id': row.support_rep_id,
        'updated_at': updated_at(row),
    }

    if row.support_rep_id and row.support_rep_first_name:
        customer_data['support_rep'] = Employee(
            employee_id=row.support_rep_id,
            first_name=row.support_rep_first_name,
            last_name=row.support_rep_last_name or ''
        )

    return Customer(**customer_data)


@router.get("", response_model=List[Customer])
async def get_customers(response: Response, params: ListParams = Depends(), db: AsyncSession = Depends(get_db)):
    query, t = _customer_query()
    names = ('customer_id', 'first_name', 'last_name', 'company', 'email', 'city', 'country', 'updated_at')
    sortable = {n: t.c[n] for n in names if n in t.c}
    searchable = [t.c[n] for n in ('first_name', 'last_name', 'company', 'email', 'city', 'country')]
    rows = await fetch_page(db, response, query, params, pk=t.c.customer_id, sortable=sortable, searchable=searchable)
    return [_customer(row) for row in rows]


@router.get("/{customer_id}", response_model=Customer)
async def get_customer(customer_id: int, db: AsyncSession = Depends(get_db)):
    query, t = _customer_query()
    row = (await db.execute(query.where(t.c.customer_id == customer_id))).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Customer not found")
    return _customer(row)


@router.post("", response_model=Customer, status_code=201)
async def create_customer(body: CustomerIn, db: AsyncSession = Depends(get_db)):
    new_id = await create_row(db, "customer", "customer_id", body.model_dump())
    return await get_customer(new_id, db)


@router.put("/{customer_id}", response_model=Customer)
async def update_customer(customer_id: int, body: CustomerIn, db: AsyncSession = Depends(get_db)):
    await update_row(db, "customer", "customer_id", customer_id, body.model_dump(), "Customer")
    return await get_customer(customer_id, db)


@router.delete("/{customer_id}", status_code=204)
async def delete_customer(customer_id: int, db: AsyncSession = Depends(get_db)):
    await delete_row(db, "customer", "customer_id", customer_id, "Customer")
    return Response(status_code=204)
