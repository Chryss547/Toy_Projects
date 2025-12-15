import React from 'react';
import { StockSummary } from '../api/api';

interface SidebarProps {
    stocks: StockSummary[];
    onSelect: (ticker: string) => void;
    onDelete: (ticker: string) => void;
    currentTicker: string;
}

export const Sidebar: React.FC<SidebarProps> = ({ stocks, onSelect, onDelete, currentTicker }) => {
    return (
        <div className="sidebar" style={{
            gridRow: '1 / -1',
            gridColumn: '1',
            backgroundColor: '#111',
            borderRight: '1px solid #333',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column'
        }}>
            <div style={{ padding: '10px', fontSize: '0.8rem', color: '#666', borderBottom: '1px solid #333' }}>
                WATCHLIST
            </div>
            {stocks.map(s => {
                const isSelected = s.ticker === currentTicker;
                const isUp = (s.daily_change_pct || 0) >= 0;
                return (
                    <div
                        key={s.ticker}
                        style={{
                            padding: '10px',
                            cursor: 'pointer',
                            backgroundColor: isSelected ? '#333' : 'transparent',
                            borderBottom: '1px solid #222',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center'
                        }}
                        className="stock-item"
                    >
                        <div onClick={() => onSelect(s.ticker)} style={{ flex: 1 }}>
                            <div style={{ fontWeight: 'bold', color: '#fff' }}>{s.ticker}</div>
                            <div style={{ fontSize: '0.7rem', color: '#888', maxWidth: '80px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {s.name}
                            </div>
                        </div>
                        <div style={{ textAlign: 'right', marginRight: '10px' }} onClick={() => onSelect(s.ticker)}>
                            <div style={{ color: '#fff' }}>{s.last_price?.toFixed(2) || '--'}</div>
                            <div style={{
                                fontSize: '0.8rem',
                                color: isUp ? '#00ff00' : '#ff0000'
                            }}>
                                {s.daily_change_pct ? (s.daily_change_pct > 0 ? '+' : '') + s.daily_change_pct.toFixed(2) + '%' : '--'}
                            </div>
                        </div>
                        <button
                            onClick={(e) => { e.stopPropagation(); onDelete(s.ticker); }}
                            style={{
                                background: 'transparent',
                                border: 'none',
                                color: '#ff4444',
                                cursor: 'pointer',
                                fontSize: '1.2rem',
                                padding: '0 10px',
                                fontWeight: 'bold'
                            }}
                            title="Remove"
                        >
                            &times;
                        </button>
                    </div>
                );
            })}
        </div>
    );
};
