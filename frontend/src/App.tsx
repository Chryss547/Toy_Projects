import { useState, useEffect } from 'react'
import './styles/terminal.css'
import { addStock, getHistory, getAnalysis, getStocks, deleteStock, PriceHistory, AnalysisResult, StockSummary } from './api/api'
import { StockChart } from './components/StockChart'
import { AnomalyTable } from './components/AnomalyTable';
import { Sidebar } from './components/Sidebar'
import { SearchBox } from './components/SearchBox'

function App() {
    const [loading, setLoading] = useState(false)
    const [currentTicker, setCurrentTicker] = useState('')
    const [history, setHistory] = useState<PriceHistory[]>([])
    const [analysis, setAnalysis] = useState<AnalysisResult | null>(null)
    const [hoveredDate, setHoveredDate] = useState<string | null>(null);
    const [error, setError] = useState('')
    const [stocks, setStocks] = useState<StockSummary[]>([])

    const fetchStocks = async () => {
        try {
            const s = await getStocks()
            setStocks(s)
        } catch (e) {
            console.error("Failed to fetch stocks", e)
        }
    }

    useEffect(() => {
        fetchStocks()
        // Auto refresh stocks list every 30 seconds
        const interval = setInterval(fetchStocks, 30000)
        return () => clearInterval(interval)
    }, [])

    const loadTicker = async (t: string) => {
        setLoading(true)
        setError('')
        try {
            // Get Data (Default 1Y)
            const hist = await getHistory(t, '1y', '1d')
            setHistory(hist)

            const ana = await getAnalysis(t)
            setAnalysis(ana)

            setCurrentTicker(t.toUpperCase())
        } catch (err: any) {
            console.error(err)
            setError('ERROR: LOAD FAILURE')
        } finally {
            setLoading(false)
        }
    }

    const handleRangeChange = async (range: string) => {
        if (!currentTicker) return;
        setLoading(true);
        try {
            let period = '1y';
            let interval = '1d';

            switch (range) {
                case '1D': period = '1d'; interval = '1m'; break; // Increased density to 1m
                // 1W View: User requested 6hr intervals? Yahoo standard is 15m, 30m, 60m, 90m.
                // 6h isn't standard. let's use 1h for 1W (approx. 5 days * 7 hours ~ 35 points? too low).
                // Actually 1h is fine.
                case '1W': period = '5d'; interval = '15m'; break;
                case '1M': period = '1mo'; interval = '1d'; break; // Requested 'daily'
                case '1Y': period = '1y'; interval = '1d'; break;
                // 5Y: Requested 'daily'. 
                case '5Y': period = '5y'; interval = '1d'; break;
                // MAX: Requested 'monthly' effectively (or weekly). Let's use 1wk for density.
                case 'MAX': period = 'max'; interval = '1wk'; break;
            }

            console.log(`Fetching ${range}: ${period} ${interval}`);
            const hist = await getHistory(currentTicker, period, interval);
            setHistory(hist);
        } catch (e) {
            console.error(e);
            setError('RANGE UPDATE FAILED');
        } finally {
            setLoading(false);
        }
    };

    const handleAddStock = async (ticker: string) => {
        setLoading(true)
        setError('')
        try {
            // Add Stock (validated by backend call)
            await addStock(ticker)
            await fetchStocks() // Refresh list
            await loadTicker(ticker)

        } catch (err: any) {
            console.error(err)
            setError('ERROR: FAILED TO ADD STOCK')
        } finally {
            setLoading(false)
        }
    }

    const handleDeleteStock = async (ticker: string) => {
        // Direct delete for now to ensure functionality
        try {
            console.log(`Deleting ${ticker}...`);
            await deleteStock(ticker);
            await fetchStocks();

            // If we deleted the current ticker, clear selection
            if (currentTicker === ticker) {
                setCurrentTicker('');
                setHistory([]);
                setAnalysis(null);
            }
        } catch (e) {
            console.error("Delete failed", e);
            alert("Failed to delete stock. check console.");
        }
    }

    return (
        <div className="terminal-container">
            <header className="terminal-header">
                <div style={{ display: 'flex', alignItems: 'center' }}>
                    <div style={{ marginRight: '20px', fontWeight: 'bold', fontSize: '1.2rem', color: '#00ccff' }}>MARKET INSIGHTS</div>
                    <div style={{ fontSize: '0.8rem', color: '#666' }}>System: READY</div>
                </div>
                <div style={{ width: '400px' }}>
                    <SearchBox onSelect={handleAddStock} disabled={loading} />
                </div>
            </header>

            <main className="dashboard-grid">
                {/* Search panel removed from grid flow */}

                <Sidebar
                    stocks={stocks}
                    onSelect={loadTicker}
                    onDelete={handleDeleteStock}
                    currentTicker={currentTicker}
                />

                <div className="panel chart-panel">
                    <div className="panel-header">PRICE ACTION: {currentTicker}</div>
                    <div className="panel-content" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                        <div style={{ flex: '0 0 70%', minHeight: 0 }}>
                            {history.length > 0 ? (
                                <StockChart
                                    data={history}
                                    predictions={analysis?.predictions?.predictions}
                                    anomalies={analysis?.anomalies}
                                    hoveredDate={hoveredDate}
                                    onRangeChange={handleRangeChange}
                                    onChartHover={(d) => {
                                        // d is ISO string or null. Match only the date part YYYY-MM-DD
                                        if (!d) {
                                            if (hoveredDate) setHoveredDate(null);
                                            return;
                                        }
                                        const datePart = d.split('T')[0]; // Extract YYYY-MM-DD

                                        // Update on change
                                        if (hoveredDate !== d) { // Simple string check, but we care about anomaly match

                                            // Find exact anomaly date that matches this day?
                                            const found = analysis?.anomalies.find((a: any) => a.date.startsWith(datePart));

                                            // If found, highlight the anomaly date (typically 'YYYY-MM-DD')
                                            // But wait, the chart logic expects the EXACT timestamp string from the data to highlight.
                                            // If chart is 1m intervals, 'd' is '2023-10-10T09:30:00'.
                                            // If anomaly is '2023-10-10', they don't match string-wise.
                                            // The chart needs 'd' to highlight the specific 1m candle.
                                            // BUT if we want to "select" the anomaly, we probably want to highlight the whole day?
                                            // No, usually just highlight the specific hovered bar.

                                            // Let's just set hoveredDate to 'd' (full ISO) so chart glow works for the specific bar.
                                            // AND pass the derived YYYY-MM-DD to the table? 
                                            // The table expects 'hoveredDate' to match 'a.date' (YYYY-MM-DD).

                                            // Problem: Chart wants specific timestamp, Table wants day string.
                                            // Solution: Split the state? Or make the table match substring?

                                            // Let's modify the Table to match substring?
                                            // Or cleaner: normalize here.
                                            // If we set hoveredDate = datePart, the chart highlight logic (which looks for exact match) will fail for intraday views.
                                            // The chart needs strict matching.

                                            // Let's use `d` (full ISO) as the source of truth.
                                            // And key the Table highlight off `d.startsWith(anomaly.date)`.
                                            // But we can't change Table right now in this chunk.

                                            // Actually, the user says "anomaly tracking isn't working at all".
                                            // Likely because we passed full ISO and Table checks equality.
                                            // Let's try to set hoveredDate to the ANOMALY date if found, effectively "snapping" to the day?
                                            // But then Chart glow might fail if it looks for 'YYYY-MM-DD' in a list of 'YYYY-MM-DDTHH:mm:ss'.

                                            // Trade-off: Priority is fixing Anomaly Table.
                                            // Let's rely on the fact that if Anomaly exists, we want to highlight it.
                                            // For now, let's just allow the Table to highlight if date matches.
                                            // Since I can't edit Table in this step easily without multi-file,
                                            // I will set `hoveredDate` to the full string `d`.
                                            // And I will assume I need to fix Table or Chart later?
                                            // Wait, I can edit multiple files if I used multi_replace or separate calls.
                                            // I'm in separate calls.
                                            // I will set `setHoveredDate(datePart)` so Table works.
                                            // And I will fix Chart Glow to handle YYYY-MM-DD matching for Intraday data? 
                                            // Yes, matching "any bar on this day" is a cool effect for '1D'.

                                            setHoveredDate(datePart);
                                        }
                                    }}
                                />
                            ) : (
                                <div className="no-data">NO DATA LOADED</div>
                            )}
                        </div>
                        <div style={{ flex: '1', minHeight: 0, borderTop: '2px solid #333' }}>
                            <AnomalyTable
                                anomalies={analysis?.anomalies || []}
                                hoveredDate={hoveredDate}
                                onHover={setHoveredDate}
                            />
                        </div>
                    </div>
                </div>

                <div className="panel stats-panel">
                    <div className="panel-header">KEY STATISTICS</div>
                    <div className="panel-content">
                        <div className="stat-row">
                            <span>SMA (20):</span>
                            <span className="value">{analysis?.sma_20?.toFixed(2) || '--'}</span>
                        </div>
                        <div className="stat-row">
                            <span>SMA (50):</span>
                            <span className="value">{analysis?.sma_50?.toFixed(2) || '--'}</span>
                        </div>
                        <div className="stat-row">
                            <span>RSI (14):</span>
                            <span className="value" style={{ color: (analysis?.rsi || 50) > 70 ? 'red' : (analysis?.rsi || 50) < 30 ? 'green' : 'inherit' }}>
                                {analysis?.rsi?.toFixed(2) || '--'}
                            </span>
                        </div>
                        <div className="stat-row">
                            <span>VaR (95%):</span>
                            <span className="value" style={{ color: 'red' }}>
                                {analysis?.var_95 ? (analysis.var_95 * 100).toFixed(2) + '%' : '--'}
                            </span>
                        </div>
                        <div className="stat-row">
                            <span>PREDICTED NEXT:</span>
                            <span className="value">
                                {analysis?.predictions?.predictions && analysis.predictions.predictions.length > 0
                                    ? analysis.predictions.predictions[0].toFixed(2)
                                    : '--'}
                            </span>
                        </div>
                        <div className="stat-row">
                            <span>MOOD:</span>
                            <span className="value" style={{
                                color: analysis?.mood?.score && analysis.mood.score > 0 ? '#00ff00' :
                                    analysis?.mood?.score && analysis.mood.score < 0 ? '#ff0000' : 'inherit',
                                fontWeight: 'bold'
                            }}>
                                {analysis?.mood?.mood || '--'}
                            </span>
                        </div>

                        <div style={{ marginTop: '20px', borderTop: '1px dashed #333', paddingTop: '10px' }}>
                            <a
                                href={`https://finance.yahoo.com/quote/${currentTicker}/news`}
                                target="_blank"
                                style={{ color: '#00ccff', textDecoration: 'none', fontSize: '0.8rem' }}
                            >
                                [&gt;] SEARCH NEWS
                            </a>
                        </div>
                    </div>
                </div>
            </main >

            <footer className="terminal-footer">
                <span>MODE: EXECUTION</span>
                <span>SYSTEM: ONLINE</span>
                <span>{history.length} DATA POINTS LOADED</span>
            </footer>
        </div >
    )
}

export default App
