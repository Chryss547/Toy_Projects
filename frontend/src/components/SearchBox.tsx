import React, { useState, useEffect, useRef } from 'react';
import { searchStocks, SearchResult } from '../api/api';

interface SearchBoxProps {
    onSelect: (ticker: string) => void;
    disabled?: boolean;
}

export const SearchBox: React.FC<SearchBoxProps> = ({ onSelect, disabled }) => {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<SearchResult[]>([]);
    const [showResults, setShowResults] = useState(false);
    const searchTimeout = useRef<number | null>(null);

    const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value;
        setQuery(val);

        if (searchTimeout.current) clearTimeout(searchTimeout.current);

        if (val.length > 1) {
            searchTimeout.current = setTimeout(async () => {
                try {
                    const res = await searchStocks(val);
                    setResults(res);
                    setShowResults(true);
                } catch (err) {
                    console.error(err);
                }
            }, 300) as any;
        } else {
            setResults([]);
            setShowResults(false);
        }
    };

    const handleSelect = (ticker: string) => {
        setQuery('');
        setResults([]);
        setShowResults(false);
        onSelect(ticker); // Pass selected ticker up
    };

    return (
        <div style={{ position: 'relative', width: '100%', maxWidth: '600px' }}>
            <input
                type="text"
                className="terminal-input"
                placeholder="SEARCH COMPANY OR TICKER (e.g. Lockheed)..."
                value={query}
                onChange={handleSearch}
                disabled={disabled}
                style={{ width: '100%' }}
            />
            {showResults && results.length > 0 && (
                <div style={{
                    position: 'absolute',
                    top: '100%',
                    left: 0,
                    right: 0,
                    backgroundColor: '#111',
                    border: '1px solid #333',
                    zIndex: 1000,
                    maxHeight: '300px',
                    overflowY: 'auto',
                    boxShadow: '0 4px 10px rgba(0,0,0,0.5)'
                }}>
                    {results.map((r) => (
                        <div
                            key={r.symbol}
                            onClick={() => handleSelect(r.symbol)}
                            style={{
                                padding: '10px',
                                borderBottom: '1px solid #222',
                                cursor: 'pointer',
                                display: 'flex',
                                justifyContent: 'space-between'
                            }}
                            className="search-result-item"
                        >
                            <span style={{ fontWeight: 'bold', color: '#00ccff' }}>{r.symbol}</span>
                            <span style={{ color: '#888' }}>{r.shortname} ({r.exchDisp})</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};
