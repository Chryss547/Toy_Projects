import yfinance as yf
from sqlmodel import Session, select
from models import Stock, PriceHistory
from datetime import datetime
import pandas as pd
from sqlalchemy.dialects.postgresql import insert

def add_stock(session: Session, ticker: str):
    ticker = ticker.upper()
    statement = select(Stock).where(Stock.ticker == ticker)
    existing_stock = session.exec(statement).first()
    
    if existing_stock:
        return existing_stock

    try:
        ticker_data = yf.Ticker(ticker)
        info = ticker_data.info
        
        # Validation basically - if no name, probably invalid
        name = info.get("longName") or info.get("shortName") or ticker
        sector = info.get("sector")
        
        new_stock = Stock(ticker=ticker, name=name, sector=sector)
        session.add(new_stock)
        session.commit()
        session.refresh(new_stock)
        
        # Initial fetch of history (last 1 year)
        update_stock_history(session, new_stock)
        
        return new_stock
    except Exception as e:
        print(f"Error adding stock {ticker}: {e}")
        return None

def update_stock_history(session: Session, stock: Stock):
    try:
        ticker_data = yf.Ticker(stock.ticker)
        # Fetch max data
        hist = ticker_data.history(period="max")
        
        if hist.empty:
            return

        if hist.empty:
            return

        # Optimization: Bulk Insert
        # 1. Get existing dates to avoid duplicates (if any)
        # For a fresh add, this will be empty.
        existing_dates = session.exec(select(PriceHistory.timestamp).where(PriceHistory.stock_id == stock.id)).all()
        existing_dates_set = {pd.Timestamp(ts) for ts in existing_dates}

        new_records = []
        for date, row in hist.iterrows():
            ts = date.to_pydatetime()
            # Fast check against set
            # specific conversion might be needed depending on how pandas stores it (Timestamp) vs sqlalchemy (datetime)
            # usually pd.Timestamp is compatible with comparisons if timezone aware.
            # Let's assume naive/matching for now.
            if date not in existing_dates_set and ts not in existing_dates_set:
                 # Create dict for bulk insert
                 new_records.append({
                     "stock_id": stock.id,
                     "timestamp": ts,
                     "open": float(row['Open']),
                     "high": float(row['High']),
                     "low": float(row['Low']),
                     "close": float(row['Close']),
                     "volume": int(row['Volume'])
                 })
        
        if new_records:
            print(f"Bulk inserting {len(new_records)} records for {stock.ticker}...")
            session.bulk_insert_mappings(PriceHistory, new_records)
            session.commit()
            print("Insert complete.")
            
    except Exception as e:
        print(f"Error updating history for {stock.ticker}: {e}")
        session.rollback()
import httpx

def remove_stock(session: Session, ticker: str) -> bool:
    try:
        ticker = ticker.upper()
        statement = select(Stock).where(Stock.ticker == ticker)
        stock = session.exec(statement).first()
        if stock:
            session.delete(stock)
            session.commit()
            return True
        return False
    except Exception as e:
        print(f"Error removing stock {ticker}: {e}")
        return False

async def search_ticker_yahoo(query: str):
    # Proxy to Yahoo Finance Autocomplete
    url = f"https://query2.finance.yahoo.com/v1/finance/search?q={query}"
    async with httpx.AsyncClient() as client:
        # User-Agent is often required for Yahoo
        headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'}
        try:
            resp = await client.get(url, headers=headers)
            data = resp.json()
            if 'quotes' in data:
                return [
                    {
                        "symbol": q['symbol'],
                        "shortname": q.get('shortname', q.get('longname', '')) or q['symbol'],
                        "exchDisp": q.get('exchDisp', '')
                    } 
                    for q in data['quotes'] 
                    if q.get('isYahooFinance', True) # Filter?
                ]
            return []
        except Exception as e:
            print(f"Search Error: {e}")
            return []

def fetch_interval_data(ticker: str, period: str = "1y", interval: str = "1d"):
    """
    Fetches data directly from Yahoo Finance for specific intervals.
    Used for intraday (5m, 1h) or aggregated (1wk, 1mo) views.
    Does NOT save to DB to avoid bloating it with intraday data.
    """
    try:
        ticker = ticker.upper()
        dat = yf.Ticker(ticker)
        # Yahoo often requires 'max' period for granular data to work well, or specific ranges.
        # But we pass what frontend asks.
        hist = dat.history(period=period, interval=interval)
        
        if hist.empty:
            return []
            
        # Convert to list of dicts consistent with our API response format
        results = []
        for date, row in hist.iterrows():
            results.append({
                "timestamp": date.isoformat(),
                "open": row['Open'],
                "high": row['High'],
                "low": row['Low'],
                "close": row['Close'],
                "volume": row['Volume']
            })
        return results
    except Exception as e:
        print(f"Error fetching interval data for {ticker}: {e}")
        return []
