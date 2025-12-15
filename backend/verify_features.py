import requests
import time

BASE_URL = "http://127.0.0.1:8001/api/stocks"

def test_search():
    print("Testing Search...")
    resp = requests.get(f"{BASE_URL}/search?q=lockheed")
    if resp.status_code == 200:
        data = resp.json()
        if len(data) > 0 and any(d['symbol'] == 'LMT' for d in data):
            print("PASS: Search returned LMT")
            return True
    print(f"FAIL: Search response {resp.status_code} {resp.text}")
    return False

def test_add_delete():
    ticker = "LMT"
    print(f"Testing Add {ticker}...")
    # Add
    resp = requests.post(f"{BASE_URL}/{ticker}")
    if resp.status_code not in [200, 400]: # 400 if already exists is fine-ish if logic handles it, but let's see
        print(f"FAIL: Add failed {resp.status_code} {resp.text}")
        return False
    print("PASS: Add successful or already exists")
    
    # Check List
    print("Verifying in List...")
    resp = requests.get(BASE_URL)
    data = resp.json()
    if not any(s['ticker'] == ticker for s in data):
        print("FAIL: Stock not in list")
        return False
    print("PASS: Stock found in list")
    
    # Delete
    print(f"Testing Delete {ticker}...")
    resp = requests.delete(f"{BASE_URL}/{ticker}")
    if resp.status_code == 200:
        print("PASS: Delete successful")
    else:
        print(f"FAIL: Delete failed {resp.status_code}")
        return False
        
    # Check List Again
    resp = requests.get(BASE_URL)
    data = resp.json()
    if any(s['ticker'] == ticker for s in data):
        print("FAIL: Stock still in list after delete")
        return False
    print("PASS: Stock removed from list")
    return True

if __name__ == "__main__":
    if test_search() and test_add_delete():
        print("ALL TESTS PASSED")
    else:
        print("SOME TESTS FAILED")
