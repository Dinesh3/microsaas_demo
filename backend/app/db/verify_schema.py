import pprint

from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext

from app import models  # noqa: F401
from app.db.session import Base, engine


def schema_differences(connection) -> list:
    migration_context = MigrationContext.configure(
        connection,
        opts={"compare_type": True},
    )
    return compare_metadata(migration_context, Base.metadata)


def main() -> int:
    with engine.connect() as connection:
        differences = schema_differences(connection)

    if differences:
        print("Database schema differs from the current models. Do not stamp or migrate it yet.")
        pprint.pp(differences)
        return 1

    print("Database schema matches the current models.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
