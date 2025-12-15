from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from typing import List, Optional
from database import get_session
from models import Stock, PriceHistory
from services.stock_service import add_stock, remove_stock, search_ticker_yahoo
from services.analysis import (
    calculate_sma, 
    predict_next_price_linear, 
    detect_anomalies,
    calculate_rsi,
    calculate_var,
    calculate_market_mood
)
from pydantic import BaseModel

class StockSummary(BaseModel):
    ticker: str
    name: str
    last_price: Optional[float]
    daily_change_pct: Optional[float]

router = APIRouter(prefix="/api/stocks", tags=["stocks"])



@router.get("/search")
async def search_stocks(q: str):
    if not q:
        return []
    results = await search_ticker_yahoo(q)
    return results

@router.delete("/{ticker}")
def delete_stock(ticker: str, session: Session = Depends(get_session)):
    success = remove_stock(session, ticker)
    if not success:
        raise HTTPException(status_code=404, detail="Stock not found")
    return {"status": "success", "ticker": ticker}

@router.post("/{ticker}", response_model=Stock)
def create_stock(ticker: str, session: Session = Depends(get_session)):
    # We could validate here if ticker really exists via yfinance info before adding?
    # The service add_stock already does that somewhat by checking info.
    stock = add_stock(session, ticker)
    if not stock:
        # If stock is None, it means invalid ticker or error
        raise HTTPException(status_code=400, detail="Invalid ticker or fetch error")
    return stock

@router.get("/", response_model=List[StockSummary])
def list_stocks(session: Session = Depends(get_session)):
    stocks = session.exec(select(Stock)).all()
    results = []
    
    for stock in stocks:
        # Get last 2 records to calculate change
        history = session.exec(
            select(PriceHistory)
            .where(PriceHistory.stock_id == stock.id)
            .order_by(PriceHistory.timestamp.desc())
            .limit(2)
        ).all()
        
        price = None
        change = None
        
        if history:
            price = history[0].close
            if len(history) > 1:
                prev_close = history[1].close
                change = ((price - prev_close) / prev_close) * 100
        
        results.append(StockSummary(
            ticker=stock.ticker,
            name=stock.name,
            last_price=price,
            daily_change_pct=change
        ))
        
    return results

@router.get("/{ticker}/history")
def get_stock_history(
    ticker: str, 
    period: str = "1y", 
    interval: str = "1d", 
    session: Session = Depends(get_session)
):
    # Optimization: For non-daily intervals (5m, 1wk), fetch live from Yahoo
    # This avoids storing massive intraday data or handling complex aggregation logic in DB
    if interval != "1d":
        from services.stock_service import fetch_interval_data
        data = fetch_interval_data(ticker, period=period, interval=interval)
        if not data:
            # Fallback or empty
            return []
        return data

    # Default 1d behavior: specific period?
    # If period is 'max', we check DB. 
    # Current DB logic stores 'max' history anyway.
    # So for 1d, we return what's in DB.
    
    stock = session.exec(select(Stock).where(Stock.ticker == ticker.upper())).first()
    if not stock:
        raise HTTPException(status_code=404, detail="Stock not found")
    
    # Get history sorted by date
    # Optional: Filter by period if user asks for less than max? 
    # For now, return all DB data (client handles 1y view by slicing or we rely on aggregation being gone)
    # Actually, if we return ALL data (30 years) for '1y' 1d view, it's wasteful.
    # Let's add simple filtering if easy, but sticking to previous behavior (return all) is safer for now.
    history = session.exec(select(PriceHistory).where(PriceHistory.stock_id == stock.id).order_by(PriceHistory.timestamp)).all()
    return history

@router.get("/{ticker}/analysis")
def get_stock_analysis(ticker: str, session: Session = Depends(get_session)):
    stock = session.exec(select(Stock).where(Stock.ticker == ticker.upper())).first()
    if not stock:
        raise HTTPException(status_code=404, detail="Stock not found")

    history = session.exec(select(PriceHistory).where(PriceHistory.stock_id == stock.id).order_by(PriceHistory.timestamp)).all()
    if not history:
        return {"error": "No history available"}
    
    closes = [h.close for h in history]
    
    sma_20 = calculate_sma(closes, 20)
    sma_50 = calculate_sma(closes, 50)
    
    rsi = calculate_rsi(closes)
    var_95 = calculate_var(closes)
    mood = calculate_market_mood(history)
    
    predictions = predict_next_price_linear(history)
    anomalies = detect_anomalies(history)
    
    return {
        "sma_20": sma_20[-1] if sma_20 else None,
        "sma_50": sma_50[-1] if sma_50 else None,
        "rsi": rsi,
        "var_95": var_95,
        "mood": mood,
        "predictions": predictions,
        "anomalies": anomalies
    }
