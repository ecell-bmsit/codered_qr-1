import React, { useMemo } from 'react';
import styles from './SeatingMap.module.css';
import { SEATING_DATA } from '../lib/seatingData';

function getRoundedRectPath(x, y, w, h, r, corners) {
    const [tl, tr, br, bl] = corners;
    let d = `M${x + (tl ? r : 0)},${y}`;
    d += ` L${x + w - (tr ? r : 0)},${y}`;
    if (tr) d += ` Q${x + w},${y} ${x + w},${y + r}`;
    d += ` L${x + w},${y + h - (br ? r : 0)}`;
    if (br) d += ` Q${x + w},${y + h} ${x + w - r},${y + h}`;
    d += ` L${x + (bl ? r : 0)},${y + h}`;
    if (bl) d += ` Q${x},${y + h} ${x},${y + h - r}`;
    d += ` L${x},${y + (tl ? r : 0)}`;
    if (tl) d += ` Q${x},${y} ${x + r},${y}`;
    d += " Z";
    return d;
}

function generateRadialCluster(data, centerX, centerY, startRadius) {
    const blocks = [];
    const BLOCK_WIDTH = 70;
    const BLOCK_HEIGHT = 100;
    const COLUMN_SPACING = 150;
    const AISLE_GAP = 60;

    const isRowBased = data.some(d => d.row.startsWith('R'));

    let groupedData = [];

    if (isRowBased) {
        const rowMap = {};
        data.forEach(d => {
            if (!rowMap[d.row]) rowMap[d.row] = [];
            rowMap[d.row].push(d);
        });
        const keys = Object.keys(rowMap).sort((a, b) => {
            const na = parseInt(a.replace('R', '')) || 0;
            const nb = parseInt(b.replace('R', '')) || 0;
            return na - nb;
        });
        keys.forEach(k => groupedData.push(rowMap[k]));
    } else {
        for (let i = 0; i < data.length; i += 4) {
            groupedData.push(data.slice(i, i + 4));
        }
    }

    groupedData.forEach((group, colIndex) => {
        const radius = startRadius + colIndex * COLUMN_SPACING;
        const innerOffset = (AISLE_GAP / 2) + (BLOCK_HEIGHT / 2);
        const outerOffset = innerOffset + BLOCK_HEIGHT;
        const thetaInner = Math.asin(innerOffset / radius);
        const thetaOuter = Math.asin(outerOffset / radius);

        const positions = [
            { angle: -thetaOuter, posType: 'top-outer' },
            { angle: -thetaInner, posType: 'top-inner' },
            { angle: thetaInner, posType: 'bottom-inner' },
            { angle: thetaOuter, posType: 'bottom-outer' }
        ];

        group.forEach((seat, seatIdx) => {
            if (seatIdx >= 4) return;
            const pos = positions[seatIdx];
            const rotation = pos.angle * (180 / Math.PI);
            const x = centerX + radius * Math.cos(pos.angle);
            const y = centerY + radius * Math.sin(pos.angle);

            blocks.push({
                data: seat,
                x,
                y,
                rotation,
                width: BLOCK_WIDTH,
                height: BLOCK_HEIGHT,
                posType: pos.posType
            });
        });
    });

    return blocks;
}

function generateGridCluster(data, centerX, centerY) {
    const blocks = [];
    const BLOCK_WIDTH = 250;
    const BLOCK_HEIGHT = 100;

    const COL_SPACING = 150;
    const ROW_SPACING = 350;

    const startX = centerX - (5 * COL_SPACING) / 2 + COL_SPACING / 2;
    const startY = centerY - (2 * ROW_SPACING) / 2 + ROW_SPACING / 2;

    data.forEach((seat, idx) => {
        const col = Math.floor(idx / 2);
        const row = 1 - (idx % 2);

        const x = startX + col * COL_SPACING;
        const y = startY + row * ROW_SPACING;

        blocks.push({
            data: seat,
            x: x,
            y: y,
            rotation: -90,
            width: BLOCK_WIDTH,
            height: BLOCK_HEIGHT,
            posType: 'grid'
        });
    });

    return blocks;
}

export default function SeatingMap({ teamName = '', lab = '' }) {
    const normalizedName = teamName.trim().toLowerCase();

    const activeData = useMemo(() => {
        if (!normalizedName) return null;
        let found = SEATING_DATA.find(s =>
            s.team.trim().toLowerCase() === normalizedName && s.team.trim() !== ''
        );
        if (!found) {
            found = SEATING_DATA.find(s => {
                const teamLower = s.team.trim().toLowerCase();
                return teamLower !== '' && teamLower.includes(normalizedName);
            });
        }
        return found || null;
    }, [normalizedName]);

    const targetLab = activeData ? activeData.lab : (lab || 'APJ');

    const CORNER_RADIUS = 12;

    const layout = useMemo(() => {
        const labData = SEATING_DATA.filter(s => s.lab === targetLab);

        let clusterBlocks;
        if (targetLab === 'Kalpana Chawla') {
            clusterBlocks = generateGridCluster(labData, 500, 350);
        } else {
            clusterBlocks = generateRadialCluster(labData, -1200, 400, 1450);
        }

        const allBlocks = [
            ...clusterBlocks.map(b => ({ ...b, type: 'seat' }))
        ];

        return allBlocks;
    }, [targetLab]);

    const isKalpanaChawla = targetLab === 'Kalpana Chawla';
    const mapWidth = Math.max(1000, ...layout.map(block => block.x + 115));
    const viewBox = isKalpanaChawla ? '25 -24 850 748' : `0 0 ${mapWidth} 800`;

    return (
        <div className={isKalpanaChawla ? `${styles.container} ${styles.portraitMap}` : styles.container}>
            <svg
                className={styles.mapSvg}
                viewBox={viewBox}
                preserveAspectRatio="xMidYMid meet"
                role="img"
                aria-label={targetLab + ' Lab team seating'}
            >
                <g transform={isKalpanaChawla ? 'translate(50, 150)' : 'translate(50, 200)'}>
                    <rect
                        x="0" y="0"
                        width="60" height="400"
                        className={styles.stageRect}
                    />
                    <text
                        x="30" y="200"
                        transform="rotate(-90, 30, 200)"
                        className={styles.stageText}
                        style={{ fontSize: '14px' }}
                    >
                        {targetLab.toUpperCase()}
                    </text>
                </g>

                <g transform={isKalpanaChawla ? 'translate(379, 8)' : 'translate(67, 660)'}>
                    <g className={styles.entry}>
                        <rect className={styles.entryBackground} width="92" height="34" />
                        <text x="10" y="22" className={styles.entryText}>
                            {isKalpanaChawla ? <>ENTRY <tspan className={styles.entryArrowDesktop}>▼</tspan><tspan className={styles.entryArrowPhone}>◀</tspan></> : 'ENTRY ▲'}
                        </text>
                    </g>
                </g>

                {layout.map(block => {
                    if (block.type !== 'seat') return null;

                    const isActive = activeData &&
                        block.data.team.trim().toLowerCase() === activeData.team.trim().toLowerCase();

                    let corners = [false, false, false, false];
                    if (block.posType === 'top-outer') corners = [true, true, false, false];
                    if (block.posType === 'top-inner') corners = [false, false, true, true];
                    if (block.posType === 'bottom-inner') corners = [true, true, false, false];
                    if (block.posType === 'bottom-outer') corners = [false, false, true, true];
                    if (block.posType === 'grid') corners = [true, true, true, true];

                    const pathD = getRoundedRectPath(
                        -block.width / 2,
                        -block.height / 2,
                        block.width,
                        block.height,
                        CORNER_RADIUS,
                        corners
                    );

                    const isGrid = block.posType === 'grid';

                    return (
                        <g
                            key={block.data.seatId}
                            transform={`translate(${block.x}, ${block.y}) rotate(${block.rotation})`}
                        >
                            <title>{`${block.data.team} - ${block.data.seatId}`}</title>

                            <path
                                d={pathD}
                                className={`${isActive ? styles.blockActive : styles.blockInactive}`}
                            />

                            <text x="0" y="0" dominantBaseline="middle" className={isActive ? styles.activeText : styles.teamText}>
                                {isGrid ? block.data.team : (block.data.team.length > 10 ? block.data.team.slice(0, 9) + '..' : block.data.team)}
                            </text>
                        </g>
                    );
                })}
            </svg>
        </div>
    );
}
