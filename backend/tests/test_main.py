from fastapi.testclient import TestClient
from main import app
from services.analysis import calculate_sma, calculate_volatility, predict_next_price_linear

client = TestClient(app)

def test_read_root():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json() == {"message": "Stock Analysis Platform API is running"}

def test_analysis_functions():
    prices = [100, 101, 102, 103, 104, 105]
    sma = calculate_sma(prices, 3)
    # pd rolling mean: [NaN, NaN, 101, 102, 103, 104]
    assert sma[-1] == 104.0
    
    # Linear prediction
    # x=[0,1,2,3,4,5], y=[100,101,102,103,104,105]
    # slope should be 1, intercept 100
    # next 5 days: 6,7,8,9,10 -> 106, 107, 108, 109, 110
    from models import PriceHistory
    from datetime import datetime
    history = [
        PriceHistory(timestamp=datetime.fromtimestamp(100000 + i*86400), close=p, stock_id=1, open=1, high=1, low=1, volume=1) 
        for i, p in enumerate(prices)
    ]
    prediction = predict_next_price_linear(history, 5)
    assert abs(prediction["slope"] - 1.0) < 0.001
    assert abs(prediction["predictions"][0] - 106.0) < 0.001
