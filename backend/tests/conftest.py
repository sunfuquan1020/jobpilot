import sys
from pathlib import Path

# Tests import application modules as `from services...`, mirroring runtime where
# the backend dir is the import root. Make that dir importable regardless of CWD.
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))
