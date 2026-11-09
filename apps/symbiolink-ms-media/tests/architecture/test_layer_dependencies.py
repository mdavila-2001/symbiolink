import ast
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2] / "media_assets"
FRAMEWORK_ROOTS = frozenset({"django", "boto3", "botocore", "PIL", "magic", "psycopg"})
OUTER_LAYERS = {
    "domain": ("media_assets.application", "media_assets.infrastructure", "media_assets.interfaces"),
    "application": ("media_assets.infrastructure", "media_assets.interfaces"),
}


def _imported_modules(path: Path) -> list[tuple[int, str]]:
    found: list[tuple[int, str]] = []
    for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
        if isinstance(node, ast.Import):
            found.extend((node.lineno, alias.name) for alias in node.names)
        elif isinstance(node, ast.ImportFrom) and node.module is not None:
            found.append((node.lineno, node.module))
    return found


def _violations(layer: str, forbidden: tuple[str, ...]) -> list[str]:
    problems: list[str] = []
    for path in sorted((ROOT / layer).rglob("*.py")):
        for line, module in _imported_modules(path):
            if module.split(".")[0] in FRAMEWORK_ROOTS or module.startswith(forbidden):
                problems.append(f"{path.relative_to(ROOT)}:{line} imports {module}")
    return problems


@pytest.mark.parametrize("layer", sorted(OUTER_LAYERS))
def test_given_inner_layer_when_imports_collected_then_no_framework_or_outer_layer(
    layer: str,
) -> None:
    assert _violations(layer, OUTER_LAYERS[layer]) == []
