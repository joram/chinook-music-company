from fastapi import APIRouter, Response, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
from database import get_db
from crud import create_row, update_row, delete_row
from models import Employee, EmployeeIn
import database

router = APIRouter(prefix="/api/employees", tags=["employees"])


def _employee(row) -> Employee:
    return Employee(
        employee_id=row.employee_id,
        last_name=row.last_name,
        first_name=row.first_name,
        title=row.title,
        reports_to=row.reports_to,
        birth_date=row.birth_date,
        hire_date=row.hire_date,
        address=row.address,
        city=row.city,
        state=row.state,
        country=row.country,
        postal_code=row.postal_code,
        phone=row.phone,
        fax=row.fax,
        email=row.email,
    )


@router.get("", response_model=List[Employee])
async def get_employees(skip: int = 0, limit: int = 100, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(database.Base.metadata.tables['employee']).offset(skip).limit(limit)
    )
    return [_employee(row) for row in result.fetchall()]


@router.get("/{employee_id}", response_model=Employee)
async def get_employee(employee_id: int, db: AsyncSession = Depends(get_db)):
    employee_table = database.Base.metadata.tables['employee']
    result = await db.execute(select(employee_table).where(employee_table.c.employee_id == employee_id))
    row = result.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Employee not found")
    return _employee(row)


@router.post("", response_model=Employee, status_code=201)
async def create_employee(body: EmployeeIn, db: AsyncSession = Depends(get_db)):
    new_id = await create_row(db, "employee", "employee_id", body.model_dump())
    return await get_employee(new_id, db)


@router.put("/{employee_id}", response_model=Employee)
async def update_employee(employee_id: int, body: EmployeeIn, db: AsyncSession = Depends(get_db)):
    if body.reports_to == employee_id:
        raise HTTPException(status_code=422, detail="An employee can't report to themselves.")
    await update_row(db, "employee", "employee_id", employee_id, body.model_dump(), "Employee")
    return await get_employee(employee_id, db)


@router.delete("/{employee_id}", status_code=204)
async def delete_employee(employee_id: int, db: AsyncSession = Depends(get_db)):
    await delete_row(db, "employee", "employee_id", employee_id, "Employee")
    return Response(status_code=204)
