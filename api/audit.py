"""Track when the editable tables' rows last changed.

Adds an updated_at column to each table the dashboard edits, kept current by
a trigger, so changes made outside the app (psql, other clients) count too.
Existing rows start with NULL: they haven't been changed since the column was
added. Every statement is idempotent; this runs at each API startup.
"""
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine

TRACKED_TABLES = ("artist", "album", "track", "customer", "employee")

FUNCTION = """
CREATE OR REPLACE FUNCTION chinook_touch_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END
$$
"""


async def ensure_updated_at(engine: AsyncEngine) -> bool:
    """Create the columns and triggers. Returns False (and logs why) if the
    database user isn't allowed to; the app then works without them."""
    try:
        async with engine.begin() as conn:
            await conn.execute(text(FUNCTION))
            for table in TRACKED_TABLES:
                # Table names are our own constants, never user input.
                await conn.execute(text(f"ALTER TABLE {table} ADD COLUMN IF NOT EXISTS updated_at timestamptz"))
                await conn.execute(text(f"DROP TRIGGER IF EXISTS {table}_touch_updated_at ON {table}"))
                await conn.execute(
                    text(
                        f"CREATE TRIGGER {table}_touch_updated_at BEFORE INSERT OR UPDATE ON {table} "
                        "FOR EACH ROW EXECUTE FUNCTION chinook_touch_updated_at()"
                    )
                )
    except Exception as e:  # noqa: BLE001 - any failure just disables the feature
        print(f"updated_at tracking unavailable: {e}")
        return False
    print(f"updated_at tracking enabled on {', '.join(TRACKED_TABLES)}")
    return True
