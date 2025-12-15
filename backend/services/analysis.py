import pandas as pd
import numpy as np
from typing import List, Dict
from models import PriceHistory

def calculate_sma(prices: List[float], window: int) -> List[float]:
    return pd.Series(prices).rolling(window=window).mean().tolist()

def calculate_rsi(prices: List[float], window: int = 14) -> float:
    series = pd.Series(prices)
    delta = series.diff()
    gain = (delta.where(delta > 0, 0)).rolling(window=window).mean()
    loss = (-delta.where(delta < 0, 0)).rolling(window=window).mean()
    
    rs = gain / loss
    rsi = 100 - (100 / (1 + rs))
    return rsi.iloc[-1] if not rsi.empty and not pd.isna(rsi.iloc[-1]) else 50.0

def calculate_var(prices: List[float], percentile: float = 0.95) -> float:
    # Historical Value at Risk
    returns = pd.Series(prices).pct_change().dropna()
    if returns.empty:
        return 0.0
    return np.percentile(returns, (1 - percentile) * 100)

def calculate_volatility(prices: List[float], window: int = 20) -> float:
    # Annualized volatility
    returns = pd.Series(prices).pct_change()
    return returns.std() * np.sqrt(252)

def calculate_market_mood(history: List[PriceHistory]) -> Dict:
    # Simple Mood based on recent trend (SMA 50 vs SMA 200 would be better, but lets use SMA 20 vs Price for short term mood)
    if not history:
        return {"mood": "NEUTRAL", "score": 0}
        
    closes = [h.close for h in history]
    if len(closes) < 50:
        return {"mood": "NEUTRAL", "score": 0}
        
    sma_50 = calculate_sma(closes, 50)[-1]
    current_price = closes[-1]
    
    # Simple Logic: Price > SMA50 = Bullish
    if current_price > sma_50 * 1.05:
        return {"mood": "BULLISH", "score": 1} # Strong Bull
    elif current_price > sma_50:
        return {"mood": "MILD BULL", "score": 0.5}
    elif current_price < sma_50 * 0.95:
        return {"mood": "BEARISH", "score": -1}
    else:
        return {"mood": "MILD BEAR", "score": -0.5}

def predict_next_price_linear(history: List[PriceHistory], days: int = 5) -> Dict:
    # Use only recent history for short-term prediction (e.g., last 60 days)
    # Using 30 years of data for a 5-day prediction causes "flatlining" to the mean.
    recent_history = history[-60:] if len(history) > 60 else history
    
    if len(recent_history) < 10:
        return {"error": "Not enough data"}
    
    df = pd.DataFrame([{'date': h.timestamp.timestamp(), 'close': h.close} for h in recent_history])
    df = df.sort_values('date')
    
    # Create simple X (time steps 0..N) and Y (price)
    X = np.arange(len(df)).reshape(-1, 1)
    y = df['close'].values
    
    # Manual Linear Regression: y = mx + b
    n = len(df)
    sum_x = np.sum(X)
    sum_y = np.sum(y)
    sum_xy = np.sum(X.flatten() * y)
    sum_xx = np.sum(X**2)
    
    m = (n * sum_xy - sum_x * sum_y) / (n * sum_xx - sum_x**2)
    b = (sum_y - m * sum_x) / n
    
    # Projects
    future_x = np.arange(n, n + days)
    predictions = m * future_x + b
    
    return {
        "slope": m,
        "intercept": b,
        "predictions": predictions.tolist(),
        "confidence": 0.8 # Placeholder confidence
    }

def detect_anomalies(history: List[PriceHistory]) -> List[Dict]:
    # Z-score outlier detection on returns
    if len(history) < 20: 
        return []
        
    df = pd.DataFrame([{'date': h.timestamp, 'close': h.close} for h in history])
    df['returns'] = df['close'].pct_change()
    
    mean = df['returns'].mean()
    std = df['returns'].std()
    
    df['z_score'] = (df['returns'] - mean) / std
    
    # Flag > 2.0 sigma (Standardized "Significant" event, matches user expectation better than 2.2/3.0)
    anomalies = df[abs(df['z_score']) > 2.0]
    
    # Sort by date desc
    anomalies = anomalies.sort_values('date', ascending=False)
    
    results = []
    for _, row in anomalies.iterrows():
        results.append({
            "date": row['date'],
            "return": row['returns'],
            "z_score": row['z_score'],
            "type": "DROP" if row['returns'] < 0 else "RISE"
        })
    return results
