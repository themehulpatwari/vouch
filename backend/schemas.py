"""Shared base for response and request models."""

from typing import Annotated

from pydantic import BaseModel, ConfigDict, StringConstraints
from pydantic.alias_generators import to_camel

# Rejects "" and "   " with a 422 instead of saving a blank value
NonEmptyStr = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class CamelModel(BaseModel):
    """Sends and accepts camelCase JSON, to match frontend/lib/types.ts.

    Python code still uses snake_case field names.
    """

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)
