import React from 'react';

interface Anomaly {
    date: string;
    type: 'DROP' | 'RISE';
    return: number;
    z_score: number;
}

interface AnomalyTableProps {
    anomalies: Anomaly[];
    onHover: (date: string | null) => void;
    hoveredDate: string | null;
}

export const AnomalyTable: React.FC<AnomalyTableProps> = ({ anomalies, onHover, hoveredDate }) => {
    if (!anomalies || anomalies.length === 0) return null;

    return (
        <div className="anomaly-table-container" style={{
            flex: 1, // Take remaining vertical space
            overflowY: 'auto',
            borderTop: '2px solid #222',
            background: '#0a0a0a',
            fontFamily: "'Courier New', monospace",
            display: 'flex',
            flexDirection: 'column'
        }}>
            <div style={{
                color: '#666',
                fontSize: '0.7rem',
                padding: '8px 12px',
                background: '#111',
                borderBottom: '1px solid #333',
                display: 'flex',
                justifyContent: 'space-between',
                letterSpacing: '1px',
                textTransform: 'uppercase',
                fontWeight: 'bold',
                position: 'sticky',
                top: 0,
                zIndex: 2
            }}>
                <span>Anomaly Detection Log</span>
                <span style={{ color: '#444' }}>Z-Score &gt; 2.2</span>
            </div>

            <div style={{ flex: 1, overflowY: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
                    <thead style={{ position: 'sticky', top: 0, background: '#0a0a0a', zIndex: 1 }}>
                        <tr style={{ color: '#444', fontSize: '0.75rem', borderBottom: '1px solid #222' }}>
                            <th style={{ textAlign: 'left', padding: '8px 12px', fontWeight: 'normal', width: '25%' }}>DATE</th>
                            <th style={{ textAlign: 'center', padding: '8px 12px', fontWeight: 'normal', width: '20%' }}>TYPE</th>
                            <th style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 'normal', width: '25%' }}>RETURN</th>
                            <th style={{ textAlign: 'right', padding: '8px 12px', fontWeight: 'normal', width: '30%' }}>SEVERITY</th>
                        </tr>
                    </thead>
                    <tbody>
                        {anomalies.map((a, i) => {
                            const dateStr = new Date(a.date).toLocaleDateString(undefined, { year: 'numeric', month: '2-digit', day: '2-digit' });
                            const isHovered = hoveredDate === a.date;

                            return (
                                <tr
                                    key={i}
                                    onMouseEnter={() => onHover(a.date)}
                                    onMouseLeave={() => onHover(null)}
                                    style={{
                                        cursor: 'pointer',
                                        backgroundColor: isHovered ? 'rgba(41, 98, 255, 0.15)' : 'transparent', // Blueish tint for elegance
                                        borderBottom: '1px solid #151515',
                                        transition: 'background-color 0.1s',
                                        fontSize: '0.8rem'
                                    }}
                                >
                                    <td style={{ padding: '8px 12px', color: isHovered ? '#fff' : '#aaa' }}>{dateStr}</td>
                                    <td style={{
                                        padding: '8px 12px',
                                        textAlign: 'center',
                                        color: a.type === 'DROP' ? '#ff5252' : '#69f0ae',
                                        fontWeight: 'bold'
                                    }}>
                                        {a.type}
                                    </td>
                                    <td style={{ padding: '8px 12px', textAlign: 'right', color: isHovered ? '#fff' : '#888' }}>
                                        {(a.return * 100).toFixed(2)}%
                                    </td>
                                    <td style={{ padding: '8px 12px', textAlign: 'right', color: '#666' }}>
                                        {Math.abs(a.z_score).toFixed(2)}σ
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
};
