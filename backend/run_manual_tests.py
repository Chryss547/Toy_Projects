from tests.test_main import test_analysis_functions, test_read_root
import traceback

print("Running manual tests...")

try:
    print("Testing Analysis Functions...")
    test_analysis_functions()
    print("PASS: Analysis Functions")
except Exception:
    traceback.print_exc()
    print("FAIL: Analysis Functions")

try:
    print("Testing Root API...")
    test_read_root()
    print("PASS: Root API")
except Exception:
    traceback.print_exc()
    print("FAIL: Root API")
