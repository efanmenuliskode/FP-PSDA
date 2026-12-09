"""Backend package for clean dataset sorting and searching."""

from .engine import CatalogBackend, DEFAULT_DATA_URL, OperationResult, resolve_data_source

__all__ = ["CatalogBackend", "DEFAULT_DATA_URL", "OperationResult", "resolve_data_source"]
