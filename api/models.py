from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import date, datetime
from decimal import Decimal


class Artist(BaseModel):
    artist_id: int
    name: Optional[str] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class Album(BaseModel):
    album_id: int
    title: str
    artist_id: int
    artist: Optional[Artist] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class Genre(BaseModel):
    genre_id: int
    name: Optional[str] = None

    class Config:
        from_attributes = True


class MediaType(BaseModel):
    media_type_id: int
    name: Optional[str] = None

    class Config:
        from_attributes = True


class Track(BaseModel):
    track_id: int
    name: str
    album_id: Optional[int] = None
    media_type_id: int
    genre_id: Optional[int] = None
    composer: Optional[str] = None
    milliseconds: int
    bytes: Optional[int] = None
    unit_price: Decimal
    album: Optional[Album] = None
    genre: Optional[Genre] = None
    media_type: Optional[MediaType] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class Employee(BaseModel):
    employee_id: int
    last_name: str
    first_name: str
    title: Optional[str] = None
    reports_to: Optional[int] = None
    birth_date: Optional[datetime] = None
    hire_date: Optional[datetime] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    country: Optional[str] = None
    postal_code: Optional[str] = None
    phone: Optional[str] = None
    fax: Optional[str] = None
    email: Optional[str] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class Customer(BaseModel):
    customer_id: int
    first_name: str
    last_name: str
    company: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    country: Optional[str] = None
    postal_code: Optional[str] = None
    phone: Optional[str] = None
    fax: Optional[str] = None
    email: str
    support_rep_id: Optional[int] = None
    support_rep: Optional[Employee] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class InvoiceLine(BaseModel):
    invoice_line_id: int
    invoice_id: int
    track_id: int
    unit_price: Decimal
    quantity: int
    track: Optional[Track] = None

    class Config:
        from_attributes = True


class Invoice(BaseModel):
    invoice_id: int
    customer_id: int
    invoice_date: datetime
    billing_address: Optional[str] = None
    billing_city: Optional[str] = None
    billing_state: Optional[str] = None
    billing_country: Optional[str] = None
    billing_postal_code: Optional[str] = None
    total: Decimal
    customer: Optional[Customer] = None
    invoice_lines: Optional[List[InvoiceLine]] = []

    class Config:
        from_attributes = True


class PlaylistTrack(BaseModel):
    playlist_id: int
    track_id: int
    track: Optional[Track] = None

    class Config:
        from_attributes = True


class Playlist(BaseModel):
    playlist_id: int
    name: Optional[str] = None
    tracks: Optional[List[PlaylistTrack]] = []

    class Config:
        from_attributes = True



# Request bodies for create (POST) and full update (PUT). Lengths match the
# Chinook column sizes so bad input is a 422, not a database error.

class ArtistIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)


class AlbumIn(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    artist_id: int


class TrackIn(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    album_id: Optional[int] = None
    media_type_id: int
    genre_id: Optional[int] = None
    composer: Optional[str] = Field(default=None, max_length=220)
    milliseconds: int = Field(ge=0)
    bytes: Optional[int] = Field(default=None, ge=0)
    unit_price: Decimal = Field(ge=0, max_digits=10, decimal_places=2)


class EmployeeIn(BaseModel):
    last_name: str = Field(min_length=1, max_length=20)
    first_name: str = Field(min_length=1, max_length=20)
    title: Optional[str] = Field(default=None, max_length=30)
    reports_to: Optional[int] = None
    # Dates only: the columns are TIMESTAMP but Chinook stores midnight.
    birth_date: Optional[date] = None
    hire_date: Optional[date] = None
    address: Optional[str] = Field(default=None, max_length=70)
    city: Optional[str] = Field(default=None, max_length=40)
    state: Optional[str] = Field(default=None, max_length=40)
    country: Optional[str] = Field(default=None, max_length=40)
    postal_code: Optional[str] = Field(default=None, max_length=10)
    phone: Optional[str] = Field(default=None, max_length=24)
    fax: Optional[str] = Field(default=None, max_length=24)
    email: Optional[str] = Field(default=None, max_length=60)


class CustomerIn(BaseModel):
    first_name: str = Field(min_length=1, max_length=40)
    last_name: str = Field(min_length=1, max_length=20)
    company: Optional[str] = Field(default=None, max_length=80)
    address: Optional[str] = Field(default=None, max_length=70)
    city: Optional[str] = Field(default=None, max_length=40)
    state: Optional[str] = Field(default=None, max_length=40)
    country: Optional[str] = Field(default=None, max_length=40)
    postal_code: Optional[str] = Field(default=None, max_length=10)
    phone: Optional[str] = Field(default=None, max_length=24)
    fax: Optional[str] = Field(default=None, max_length=24)
    email: str = Field(min_length=1, max_length=60)
    support_rep_id: Optional[int] = None
