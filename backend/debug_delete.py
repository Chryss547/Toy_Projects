import requests

BASE_URL = "http://127.0.0.1:8001/api/stocks"
TICKER = "LMT"

def debug():
    # 1. Add
    print(f"Adding {TICKER}...")
    r = requests.post(f"{BASE_URL}/{TICKER}")
    print(f"Add Status: {r.status_code}")
    print(r.text)

    # 2. Check
    print("Listing...")
    r = requests.get(BASE_URL)
    data = r.json()
    found = any(s['ticker'] == TICKER for s in data)
    print(f"Found {TICKER} in list: {found}")

    # 3. Delete
    print(f"Deleting {TICKER}...")
    r = requests.delete(f"{BASE_URL}/{TICKER}")
    print(f"Delete Status: {r.status_code}")
    print(r.text)

if __name__ == "__main__":
    debug()
