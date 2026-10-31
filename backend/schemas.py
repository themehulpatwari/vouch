"""Shared base for response and request models."""

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class CamelModel(BaseModel):
    """Sends and accepts camelCase JSON, to match frontend/lib/types.ts.

    Python code still uses snake_case field names.
    """

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)
