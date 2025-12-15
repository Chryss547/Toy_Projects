import { useEffect, useRef, useState } from 'react';
import { createChart, ColorType, IChartApi, ISeriesApi, HistogramSeriesPartialOptions } from 'lightweight-charts';
import { PriceHistory } from '../api/api';

export interface StockChartProps {
    data: PriceHistory[];
    predictions?: number[];
    anomalies?: any[];
    hoveredDate: string | null;
    onChartHover: (date: string | null) => void;
    onRangeChange: (range: string) => void;
}

export const StockChart = ({ data, predictions, anomalies, hoveredDate, onChartHover, onRangeChange }: StockChartProps) => {
    const chartContainerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<IChartApi | null>(null);

    const candlestickSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
    const volumeSeriesRef = useRef<ISeriesApi<"Histogram"> | null>(null);
    const sma20SeriesRef = useRef<ISeriesApi<"Line"> | null>(null);
    const sma50SeriesRef = useRef<ISeriesApi<"Line"> | null>(null);
    const predictionSeriesRef = useRef<ISeriesApi<"Line"> | null>(null);

    const [activeRange, setActiveRange] = useState('1Y');
    const [volumeMargin, setVolumeMargin] = useState(0.92);

    // Keep track of the last highlighted item to restore it
    const lastHoveredTimeRef = useRef<number | null>(null);

    // 1. Initial Chart Setup
    useEffect(() => {
        if (!chartContainerRef.current) return;

        const chart = createChart(chartContainerRef.current, {
            layout: {
                background: { type: ColorType.Solid, color: 'black' },
                textColor: '#d1d4dc',
            },
            grid: {
                vertLines: { color: '#1a1a1a' },
                horzLines: { color: '#1a1a1a' },
            },
            width: chartContainerRef.current.clientWidth,
            height: chartContainerRef.current.clientHeight,
            timeScale: {
                timeVisible: true,
                secondsVisible: false,
                borderColor: '#485c7b',
            },
            rightPriceScale: {
                autoScale: false, // Manual Control requested
            },
            // Enable native handling, we will intercept via event listener
            handleScale: {
                mouseWheel: true,
                axisPressedMouseMove: true,
                pinch: true,
            },
            handleScroll: {
                mouseWheel: true,
                pressedMouseMove: true,
                horzTouchDrag: true,
                vertTouchDrag: true,
            },
            crosshair: {
                vertLine: { color: '#6A1B9A', width: 0.5, style: 1, labelVisible: true },
                horzLine: { color: '#6A1B9A', width: 0.5, style: 0, labelVisible: true },
                mode: 1,
            },
        });

        chartRef.current = chart;

        candlestickSeriesRef.current = chart.addCandlestickSeries({
            upColor: '#26a69a',
            downColor: '#ef5350',
            borderVisible: false,
            wickUpColor: '#26a69a',
            wickDownColor: '#ef5350',
        });

        volumeSeriesRef.current = chart.addHistogramSeries({
            priceFormat: { type: 'volume' },
            priceScaleId: '',
            scaleMargins: { top: 0.92, bottom: 0 },
        });

        sma20SeriesRef.current = chart.addLineSeries({ color: '#2962FF', lineWidth: 1, title: 'SMA 20' });
        sma50SeriesRef.current = chart.addLineSeries({ color: '#FF6D00', lineWidth: 1, title: 'SMA 50' });
        predictionSeriesRef.current = chart.addLineSeries({ color: '#D500F9', lineWidth: 2, lineStyle: 2, title: 'Prediction' });

        // Crosshair
        chart.subscribeCrosshairMove((param) => {
            if (param.time) {
                const dateStr = new Date((param.time as number) * 1000).toISOString();
                onChartHover(dateStr);
            } else {
                onChartHover(null);
            }
        });

        const handleResize = () => {
            if (chartContainerRef.current) {
                chart.applyOptions({
                    width: chartContainerRef.current.clientWidth,
                    height: chartContainerRef.current.clientHeight
                });
            }
        };
        window.addEventListener('resize', handleResize);

        return () => {
            window.removeEventListener('resize', handleResize);
            chart.remove();
        };
    }, []);

    // 2. Data Update Logic
    useEffect(() => {
        if (!chartRef.current || data.length === 0) return;
        if (!candlestickSeriesRef.current || !volumeSeriesRef.current) return;
        if (!sma20SeriesRef.current || !sma50SeriesRef.current || !predictionSeriesRef.current) return;

        const chartData = data.map(d => ({
            time: new Date(d.timestamp).getTime() / 1000 as any,
            open: d.open,
            high: d.high,
            low: d.low,
            close: d.close,
        }));

        const volumeData = data.map(d => ({
            time: new Date(d.timestamp).getTime() / 1000 as any,
            value: d.volume,
            color: d.close >= d.open ? 'rgba(38, 166, 154, 0.5)' : 'rgba(239, 83, 80, 0.5)',
        }));

        candlestickSeriesRef.current.setData(chartData);
        volumeSeriesRef.current.setData(volumeData);

        // SMA
        const calculateSMA = (inData: any[], count: number) => {
            if (inData.length < count) return [];
            const result = [];
            for (let i = count - 1; i < inData.length; i++) {
                let sum = 0;
                for (let j = 0; j < count; j++) sum += inData[i - j].close;
                result.push({ time: inData[i].time, value: sum / count });
            }
            return result;
        };
        sma20SeriesRef.current.setData(calculateSMA(chartData, 20));
        sma50SeriesRef.current.setData(calculateSMA(chartData, 50));

        // Predictions
        if (predictions && predictions.length > 0) {
            const lastTime = chartData[chartData.length - 1].time as number;
            // Only show predictions on Daily/Weekly (Intraday predictions are messy)
            if (activeRange === '1D' || activeRange === '1W') {
                predictionSeriesRef.current.setData([]);
            } else {
                const predData = predictions.map((val, i) => ({
                    time: lastTime + ((i + 1) * 86400) as any,
                    value: val
                }));
                // Connect to last point
                predData.unshift({ time: lastTime, value: chartData[chartData.length - 1].close });
                predictionSeriesRef.current.setData(predData);
            }
        } else {
            predictionSeriesRef.current.setData([]);
        }

        chartRef.current.timeScale().fitContent();

    }, [data, predictions, activeRange]);

    // 3. Anomaly Markers
    useEffect(() => {
        if (!candlestickSeriesRef.current || !anomalies) return;

        const markers = anomalies.map(a => ({
            time: new Date(a.date).getTime() / 1000 as any,
            position: a.type === 'DROP' ? 'aboveBar' : 'belowBar',
            color: a.type === 'DROP' ? '#ff5252' : '#69f0ae',
            shape: a.type === 'DROP' ? 'arrowDown' : 'arrowUp',
            text: `${(a.return * 100).toFixed(1)}%`
        }));

        candlestickSeriesRef.current.setMarkers(markers);
    }, [anomalies]);

    // 4. Glow Effect
    useEffect(() => {
        if (!candlestickSeriesRef.current || data.length === 0) return;

        // Restore previous
        if (lastHoveredTimeRef.current !== null) {
            const hoverTime = lastHoveredTimeRef.current;
            const match = data.find(d => new Date(d.timestamp).getTime() / 1000 === hoverTime);

            if (match) {
                candlestickSeriesRef.current.update({
                    time: hoverTime,
                    open: match.open,
                    high: match.high,
                    low: match.low,
                    close: match.close,
                    color: undefined,
                    wickColor: undefined,
                    borderColor: undefined
                });
            }
            lastHoveredTimeRef.current = null;
        }

        if (hoveredDate) {
            const hoverTime = new Date(hoveredDate).getTime() / 1000;
            const match = data.find(d => new Date(d.timestamp).getTime() / 1000 === hoverTime);

            if (match) {
                lastHoveredTimeRef.current = hoverTime;
                candlestickSeriesRef.current.update({
                    time: hoverTime,
                    open: match.open,
                    high: match.high,
                    low: match.low,
                    close: match.close,
                    color: '#FFD700',
                    wickColor: '#FFD700',
                    borderColor: '#FFD700'
                });
            }
        }
    }, [hoveredDate, data]);

    // 5. Update Volume Margin
    useEffect(() => {
        if (volumeSeriesRef.current) {
            volumeSeriesRef.current.priceScale().applyOptions({
                scaleMargins: { top: volumeMargin, bottom: 0 }
            });
        }
    }, [volumeMargin]);

    // 6. Native Wheel Logic (Scroll Strategy)
    useEffect(() => {
        const container = chartContainerRef.current;
        if (!container) return;

        // Custom Zoom for Price Axis
        const zoomPriceAxis = (deltaY: number) => {
            try {
                const priceScale = chartRef.current?.priceScale('right');
                if (!priceScale) return;

                // Unsafe Access to getVisiblePriceRange (Standard in v4+, tricky in v3)
                // We cast to any to bypass potential TS type incomplete definitions
                const range = (priceScale as any).getVisiblePriceRange();

                if (range) {
                    const length = range.to - range.from;
                    // Factor: Zoom In (delta < 0) -> 0.9, Zoom Out (delta > 0) -> 1.1
                    const factor = deltaY > 0 ? 1.1 : 0.9;
                    const newLength = length * factor;
                    const diff = newLength - length;

                    priceScale.setVisiblePriceRange({
                        from: range.from - diff / 2,
                        to: range.to + diff / 2
                    });
                }
            } catch (err) {
                // Ignore
            }
        };

        const handleNativeWheel = (e: WheelEvent) => {
            // Logic:
            // Shift -> Volume Resize (Prevent Default)
            // Ctrl  -> Y Zoom (Price) (Prevent Default, custom logic)
            // Alt   -> X Zoom (Time) (Allow Default, skip custom)
            // Normal-> X + Y Zoom (Allow Default X, custom Y)

            if (e.shiftKey) {
                e.preventDefault();
                e.stopPropagation();
                const delta = e.deltaY > 0 ? 0.02 : -0.02;
                setVolumeMargin(prev => Math.min(0.98, Math.max(0.1, prev + delta)));
            }
            else if (e.ctrlKey) {
                e.preventDefault();
                e.stopPropagation();
                zoomPriceAxis(e.deltaY);
            }
            else if (e.altKey) {
                // Allow Default (Time Zoom), Do Nothing else
            }
            else {
                // Normal
                // Allow Default (Time Zoom)
                // AND Do Y Zoom
                zoomPriceAxis(e.deltaY);
            }
        };

        // Passive: false is CRITICAL to allow preventDefault
        container.addEventListener('wheel', handleNativeWheel, { passive: false });

        return () => {
            container.removeEventListener('wheel', handleNativeWheel);
        };
    }, []);

    const handleRangeClick = (r: string) => {
        setActiveRange(r);
        onRangeChange(r);
    };

    return (
        <div
            style={{ position: 'relative', width: '100%', height: '100%' }}
        >
            <div style={{
                position: 'absolute', top: '10px', left: '10px', zIndex: 10,
                display: 'flex', gap: '5px', background: 'rgba(0,0,0,0.6)', padding: '4px',
                borderRadius: '4px', backdropFilter: 'blur(4px)'
            }}>
                {['1D', '1W', '1M', '1Y', '5Y', 'MAX'].map((r) => (
                    <button key={r} onClick={() => handleRangeClick(r)}
                        style={{
                            background: activeRange === r ? '#2962FF' : 'transparent',
                            color: activeRange === r ? '#fff' : '#888',
                            border: '1px solid #444', borderRadius: '3px', cursor: 'pointer',
                            fontSize: '0.7rem', padding: '2px 6px', fontWeight: 'bold'
                        }}
                    >
                        {r}
                    </button>
                ))}
            </div>
            <div ref={chartContainerRef} style={{ width: '100%', height: '100%' }} />
        </div>
    );
};
