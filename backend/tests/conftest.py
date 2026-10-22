import sys
from pathlib import Path

# Make backend/ importable so tests can do `from main import app`
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
