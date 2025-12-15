import sys
import os
sys.path.append(os.getcwd())
print(f"CWD: {os.getcwd()}")
print(f"Path: {sys.path}")

try:
    import fastapi
    from fastapi.testclient import TestClient
    print("FastAPI + TestClient ok")
except ImportError as e:
    print(f"FastAPI missing: {e}")

try:
    from models import Stock
    print("Models import ok")
    from services import analysis
    print("Analysis import ok")
    import main
    print("Main import ok")
    from tests import test_main
    print("Test Main import ok")
except Exception as e:
    print(f"App/Test Import Error: {e}")
    import traceback
    traceback.print_exc()
