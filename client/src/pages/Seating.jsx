import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth';
import { api } from '../api';
import { FinalSeatingPlan, SeatingArrangement } from '../components/SeatingArrangement';
import layout from '../lib/finalSeatingLayout.json';
import { SEATING_DATA } from '../lib/seatingData';
import { hallIdFor, seatFor, teamKey, teamOnHall } from '../lib/seatingHall';
import './seating.css';


const DEMO_HALLS = [
    { id: 'Small Hall 2', number: '01', label: 'KALPANA CHAWLA', lab: 'Kalpana Chawla' },
    { id: 'Main Hall', number: '02', label: 'APJ Abdul Kalam Lab' }
];

function ChevronLeft() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3-3" />
    </svg>
  );
}

function hallById(id) {
    return DEMO_HALLS.find(hall => hall.id === id) || DEMO_HALLS[0];
}

function findSmallHallTeam(query) {
    const search = query.trim().toLowerCase();
    if (!search) return null;
    const seats = SEATING_DATA.filter(seat => seat.hall === 'Small Hall 2' && seat.team.trim());
    return seats.find(seat => seat.team.trim().toLowerCase() === search)
        || seats.find(seat => seat.team.trim().toLowerCase().startsWith(search))
        || seats.find(seat => seat.team.trim().toLowerCase().includes(search));
}

export function Seating() {
    const { user } = useAuth();
    const [params] = useSearchParams();
    const requestedHall = DEMO_HALLS.find(hall => hall.id === params.get('hall'))?.id || '';
    const [assignment, setAssignment] = React.useState(null);
    React.useEffect(() => {
        if (user?.role !== 'participant' || user.eventKey === 'venturex26') return;
        let active = true;
        api('/api/participants/event').then(({assignment: next}) => {
            if (active) setAssignment(next || null);
        }).catch(() => {});
        return () => { active = false; };
    }, [user?.userId]);
    const assignedTeam = user?.role === 'participant' && user.eventKey !== 'venturex26' ? assignment?.teamId?.trim() || user.teamId?.trim() || '' : '';
    const assignedSeat = assignment?.seatNumber?.trim() || '';
    const located = seatFor(assignedTeam, assignedSeat);
    const highlightTeam = located?.team || assignedTeam;
    const assignedHall = hallIdFor(assignment?.hall, assignedTeam, assignedSeat) || requestedHall;
    const [hallId, setHallId] = React.useState(() => {
        if (requestedHall) return requestedHall;
        const savedHall = sessionStorage.getItem('codered:seating-hall');
        return DEMO_HALLS.find(hall => hall.id === savedHall)?.id ?? 'Small Hall 2';
    });

    React.useEffect(() => {
        if (assignedHall) setHallId(assignedHall);
    }, [assignedHall]);

    React.useEffect(() => {
        sessionStorage.setItem('codered:seating-hall', hallId);
    }, [hallId]);
    const [searchQuery, setSearchQuery] = React.useState('');
    const search = searchQuery.trim().toLowerCase();
    const isFinal = hallId === 'Main Hall';
    const hall = hallById(hallId);
    const smallHallMatch = !isFinal ? (search ? findSmallHallTeam(search) : highlightTeam ? SEATING_DATA.find(seat => seat.hall === 'Small Hall 2' && teamKey(seat.team) === teamKey(highlightTeam)) : null) : null;
    const matches = search && (isFinal
        ? layout.some(({rows}) => rows.some(row => row.some(([team]) => team?.toLowerCase().includes(search))))
        : Boolean(smallHallMatch));
    const placed = highlightTeam ? teamOnHall(hallId, highlightTeam) : false;

    return (
        <div className="seating-page">
            <div className="seating-shell">
                <header className="seating-header">
                    <div className="seating-masthead">
                        <Link className="seating-back" to={user?.role === 'participant' || !user ? '/menu' : '/'}>
                            <ChevronLeft />
                            <span>Back</span>
                        </Link>
                        <div className="seating-title-group">
                            <p className="seating-kicker">CodeRed ’26 / Seating plan</p>
                            <h1 className="seating-title">{hall.label}</h1>
                        </div>
                    </div>
                    <label className="seating-search">
                        <SearchIcon />
                        <input
                            type="search"
                            value={searchQuery}
                            onChange={event => setSearchQuery(event.target.value)}
                            placeholder="Find a team"
                            aria-label={'Find a team in ' + hall.label}
                        />
                    </label>
                </header>

                <div className="seating-toolbar">
                    <div className="seating-halls" role="group" aria-label="Choose hall">
                        {DEMO_HALLS.map(item => (
                            <button
                                key={item.id}
                                type="button"
                                aria-pressed={item.id === hallId}
                                onClick={() => {
                                    setHallId(item.id);
                                    setSearchQuery('');
                                }}
                            >
                                <span aria-hidden="true">{item.number}</span>
                                {item.label}
                            </button>
                        ))}
                    </div>

                    {isFinal ? (
                        <ul className="seating-legend" aria-label="Map key">
                            <li><i className="seating-key-team" aria-hidden="true" />Team</li>
                            <li><i className="seating-key-reserved" aria-hidden="true" />Reserved</li>
                        </ul>
                    ) : <p className="seating-lab">{hall.lab} Lab · Unisys Track</p>}
                </div>

                {(assignedTeam || assignedSeat) && (
                    <p className="seating-assignment" role="status">
                        {assignedSeat ? `Your seat ${assignedSeat}` : 'Your team'}
                        {assignedTeam ? ` · ${assignedTeam}` : ''}
                        {assignedHall ? ` · ${hallById(assignedHall).label}` : assignment?.hall ? ` · ${assignment.hall}` : ''}
                        {assignedTeam && !placed ? ' · this team is not placed on the hall map yet' : ''}
                    </p>
                )}

                <main className="seating-main" aria-label={hall.label + ' seating map'}>
                    <div className="seating-map-frame">
                        <div key={hallId} className="seating-map-content">
                            {isFinal ? <FinalSeatingPlan query={searchQuery} highlightTeam={highlightTeam} /> : (
                                <SeatingArrangement hallId={hallId} teamName={smallHallMatch?.team || highlightTeam} seatId={located?.seatId || assignedSeat} query={searchQuery} />
                            )}
                        </div>
                        <div className="seating-search-status" role="status">
                            {search && !matches && <span>No team matches “{searchQuery.trim()}” in this hall.</span>}
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
