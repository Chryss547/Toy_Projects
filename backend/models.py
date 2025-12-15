from typing import Optional, List
from sqlmodel import Field, SQLModel, Relationship
from datetime import datetime

class Stock(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    ticker: str = Field(index=True, unique=True)
    name: str
    sector: Optional[str] = None
    is_active: bool = Field(default=True)
    
    price_history: List["PriceHistory"] = Relationship(back_populates="stock", sa_relationship_kwargs={"cascade": "all, delete-orphan"})
    predictions: List["Prediction"] = Relationship(back_populates="stock", sa_relationship_kwargs={"cascade": "all, delete-orphan"})

class PriceHistory(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    stock_id: int = Field(foreign_key="stock.id")
    timestamp: datetime
    open: float
    high: float
    low: float
    close: float
    volume: int
    
    stock: Stock = Relationship(back_populates="price_history")

class Prediction(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    stock_id: int = Field(foreign_key="stock.id")
    target_date: datetime
    predicted_close: float
    confidence_score: float
    model_used: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    stock: Stock = Relationship(back_populates="predictions")

class MarketMood(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    mood_score: float # -1 (Extreme Bear) to 1 (Extreme Bull)
    description: str
