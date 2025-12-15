from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from database import init_db, get_session
from routers import stocks
from apscheduler.schedulers.background import BackgroundScheduler
from services.stock_service import update_stock_history
from sqlmodel import select, Session
from database import engine
from models import Stock

scheduler = BackgroundScheduler()

def update_all_stocks():
    print("Running scheduled stock update...")
    with Session(engine) as session:
        stocks = session.exec(select(Stock)).all()
        for stock in stocks:
            update_stock_history(session, stock)
    print("Stock update complete.")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    init_db()
    
    # Scheduler
    scheduler.add_job(update_all_stocks, 'interval', minutes=60) # Run every hour
    scheduler.start()
    
    yield
    
    # Shutdown
    scheduler.shutdown()

app = FastAPI(title="Stock Analysis Platform", lifespan=lifespan)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # For dev purposes
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(stocks.router)

@app.get("/")
def read_root():
    return {"message": "Stock Analysis Platform API is running"}
