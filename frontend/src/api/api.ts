import axios from 'axios';

const api = axios.create({
    baseURL: 'http://localhost:8001/api', // Direct URL for now, proxy configured in vite.config
    headers: {
        'Content-Type': 'application/json',
    },
});

export interface StockSummary {
    ticker: string;
    name: string;
    last_price: number | null;
    daily_change_pct: number | null;
}

export interface Stock {
    ticker: string;
    name: string;
    sector: string;
    is_active: boolean;
}

export interface PriceHistory {
    timestamp: string;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
}

export interface AnalysisResult {
    sma_20: number | null;
    sma_50: number | null;
    rsi: number;
    var_95: number;
    mood: {
        mood: string;
        score: number;
    };
    predictions: {
        slope: number;
        intercept: number;
        predictions: number[];
        confidence: number;
    };
    anomalies: any[];
}

export const getStocks = async () => {
    const response = await api.get<StockSummary[]>('/stocks');
    return response.data;
};

export const addStock = async (ticker: string) => {
    const response = await api.post<Stock>(`/stocks/${ticker}`);
    return response.data;
};

export const getHistory = async (ticker: string, period: string = '1y', interval: string = '1d') => {
    const response = await api.get<PriceHistory[]>(`/stocks/${ticker}/history`, {
        params: { period, interval }
    });
    return response.data;
};

export const getAnalysis = async (ticker: string) => {
    const response = await api.get<AnalysisResult>(`/stocks/${ticker}/analysis`);
    return response.data;
};

export interface SearchResult {
    symbol: string;
    shortname: string;
    exchDisp: string;
}

export const deleteStock = async (ticker: string) => {
    await api.delete(`/stocks/${ticker}`);
};

export const searchStocks = async (query: string) => {
    const response = await api.get<SearchResult[]>(`/stocks/search`, {
        params: { q: query }
    });
    return response.data;
};
