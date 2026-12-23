import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { COMPANY } from '@/shared/config/company';
import { theme } from '../../theme';
import { ensureAnimations } from '../../animations';
import { StatBlock } from './StatBlock';
import { AlertBadge } from './AlertBadge';
import { ArrowBtn } from './ArrowBtn';
import type { TopBarProps } from '../../types';

function VDivider() {
    return <div style={{ width: '1px', height: '34px', background: theme.divider, margin: '0 6px', flexShrink: 0 }} />;
}

export function TopBar({
    stationCount, temperature, humidity, powerUsage, rackUnitUtilization, isLive = false, gateway,
    roomName = 'SERVER ROOM A', currentRoomId, rooms = [], onSelectRoom, locationString, buildingPath,
    notifications, onFilterStatus, onPrev, onNext, onBack,
}: TopBarProps) {
    const [time, setTime] = useState(() => formatTime(new Date()));

    useEffect(() => {
        ensureAnimations();
        const id = setInterval(() => setTime(formatTime(new Date())), 1_000);
        return () => clearInterval(id);
    }, []);

    return (
        <div className="dcim-topbar" style={{
            position: 'relative', top: 0, left: 0, right: 0,
            height: '62px', zIndex: 25, display: 'flex', alignItems: 'center',
            background: theme.bg, borderBottom: `1.5px solid ${theme.border}`,
            padding: '0 16px', boxShadow: 'inset 0 -1px 0 rgba(0,0,0,0.06)',
            userSelect: 'none',
        }}>

            {/* LEFT: back · logo · KPI stats */}
            <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                {onBack && (
                    <button
                        title="Go back"
                        onClick={onBack}
                        style={{
                            background: 'transparent', border: `1px solid ${theme.divider}`,
                            borderRadius: '4px', color: theme.text, fontSize: '16px',
                            width: '32px', height: '32px', cursor: 'pointer',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            padding: 0, fontFamily: theme.font, marginRight: '10px', flexShrink: 0,
                        }}
                    >
                        ←
                    </button>
                )}

                <div
                    onClick={onBack}
                    title="Back"
                    onMouseEnter={e => { if (onBack) (e.currentTarget as HTMLDivElement).style.opacity = '0.75'; }}
                    onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.opacity = '1'; }}
                    style={{ display: 'flex', alignItems: 'center', gap: '8px', marginRight: '10px', cursor: onBack ? 'pointer' : 'default' }}
                >
                    <span title={COMPANY.name} style={{ fontFamily: theme.font, fontSize: '16px', fontWeight: 600, color: '#edf5ff', whiteSpace: 'nowrap', maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis' }}>{COMPANY.name}</span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
                        <span style={{ fontFamily: theme.font, fontSize: '10px', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: theme.accent }}>
                            DCIM Spatial
                        </span>
                        <span style={{ fontFamily: theme.font, fontSize: '8px', letterSpacing: '0.14em', color: theme.label }}>
                            LAB MANGO
                        </span>
                    </div>
                </div>

                <VDivider />
                <StatBlock label="Temp" value={temperature != null ? temperature.toFixed(1) : '—'} unit={temperature != null ? '°C' : undefined} valueColor={theme.accent} valueSize="18px" />
                <VDivider />
                <StatBlock label="Humidity" value={humidity != null ? humidity.toFixed(0) : '—'} unit={humidity != null ? '%' : undefined} valueColor={theme.humid} valueSize="18px" />
                <VDivider />
                <StatBlock label="Power" value={powerUsage != null ? powerUsage.toFixed(1) : '—'} unit={powerUsage != null ? 'kW' : undefined} valueColor={theme.power} valueSize="18px" />
                {rackUnitUtilization != null && (
                    <>
                        <VDivider />
                        <StatBlock
                            label="Rack U"
                            value={Math.round(rackUnitUtilization * 100)}
                            unit="%"
                            valueColor={rackUnitUtilization > 0.9 ? theme.crit : rackUnitUtilization > 0.75 ? theme.warn : theme.ok}
                            valueSize="18px"
                        />
                    </>
                )}
                <VDivider />
                <StatBlock label="Stations" value={stationCount} valueSize="18px" />
            </div>

            {/* CENTER: room switcher + nav */}
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', minWidth: 0 }}>
                <ArrowBtn direction="left" onClick={onPrev} />
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', minWidth: '150px' }}>
                    {rooms.length > 1 && onSelectRoom ? (
                        <select
                            className="dcim-room-select"
                            aria-label="Select room"
                            value={currentRoomId ?? ''}
                            onChange={(e) => onSelectRoom(Number(e.target.value))}
                        >
                            {rooms.map((room) => (
                                <option key={room.id} value={room.id}>
                                    {room.name}
                                </option>
                            ))}
                        </select>
                    ) : (
                        <span style={{ fontFamily: theme.font, fontSize: '15px', fontWeight: 700, letterSpacing: '0.10em', textTransform: 'uppercase', color: theme.text, textAlign: 'center', lineHeight: 1.1 }}>
                            {roomName}
                        </span>
                    )}
                    {locationString && (
                        <span style={{ fontFamily: theme.font, fontSize: '10px', letterSpacing: '0.08em', color: theme.label, textAlign: 'center', lineHeight: 1.2 }}>
                            {buildingPath
                                ? <Link to={buildingPath} title="Show the building" style={{ color: 'inherit', textDecoration: 'underline' }}>{locationString}</Link>
                                : locationString}
                        </span>
                    )}
                </div>
                <ArrowBtn direction="right" onClick={onNext} />
            </div>

            {/* RIGHT: clickable alert triage · live · clock */}
            <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginRight: '10px' }}>
                    <button className="dcim-alert-trigger" onClick={() => onFilterStatus?.('ok')} title="Filter healthy stations">
                        <AlertBadge count={notifications.ok} dotColor={theme.ok} label="OK" />
                    </button>
                    <button className="dcim-alert-trigger" onClick={() => onFilterStatus?.('warning')} title="Inspect warning stations">
                        <AlertBadge count={notifications.warning} dotColor={theme.warn} label="Warn" />
                    </button>
                    <button className="dcim-alert-trigger" onClick={() => onFilterStatus?.('critical')} title="Inspect critical alerts">
                        <AlertBadge count={notifications.critical} dotColor={theme.crit} label="Crit" />
                    </button>
                    <button className="dcim-alert-trigger" onClick={() => onFilterStatus?.('unknown')} title="Filter stations without telemetry">
                        <AlertBadge count={notifications.unknown} dotColor={theme.label} label="No data" />
                    </button>
                </div>
                <VDivider />
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginRight: '10px' }}>
                    <span style={{
                        width: '7px', height: '7px', borderRadius: '50%',
                        background: isLive ? theme.ok : '#64748b',
                        animation: isLive ? 'live-fade 2.4s ease-in-out infinite' : undefined,
                        flexShrink: 0,
                    }} />
                    <span style={{
                        fontFamily: theme.font, fontSize: '10px', fontWeight: 700,
                        letterSpacing: '0.16em', textTransform: 'uppercase',
                        color: isLive ? theme.ok : theme.label,
                    }}>
                        {isLive ? 'Live' : 'Snapshot'}
                    </span>
                </div>
                {gateway && (
                    <>
                        <VDivider />
                        <div
                            title={`Gateway ${gateway.name}: ${gateway.connectivity}`}
                            style={{ display: 'flex', alignItems: 'center', gap: '5px', margin: '0 10px 0 4px' }}
                        >
                            <span style={{ width: '7px', height: '7px', borderRadius: '50%', flexShrink: 0, background: GATEWAY_COLOR[gateway.connectivity] }} />
                            <span style={{
                                fontFamily: theme.font, fontSize: '10px', fontWeight: 700,
                                letterSpacing: '0.16em', textTransform: 'uppercase', color: theme.label,
                            }}>
                                Gateway {gateway.connectivity}
                            </span>
                        </div>
                    </>
                )}
                <VDivider />
                <span style={{ fontFamily: theme.font, fontSize: '16px', fontWeight: 700, letterSpacing: '0.06em', color: theme.text, fontVariantNumeric: 'tabular-nums' }}>
                    {time}
                </span>
            </div>
        </div>
    );
}

const GATEWAY_COLOR = { online: theme.ok, stale: theme.warn, offline: theme.crit, unknown: theme.label } as const;

function formatTime(d: Date): string {
    return [d.getHours(), d.getMinutes(), d.getSeconds()].map((part) => String(part).padStart(2, '0')).join(':');
}