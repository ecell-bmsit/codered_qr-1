import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import SeatingMap from '../components/SeatingMap';
import { findTeamByMember } from '../lib/teamData';
import { SEATING_DATA } from '../lib/seatingData';
import './seating.css';

const DEMO_HALLS = [
    { id: 'Small Hall 2', label: 'Small Hall 2', lab: 'Kalpana Chawla', hint: '10-team Unisys grid' },
    { id: 'Main Hall', label: 'Main Hall', lab: 'APJ', hint: 'Main hall radial map' }
];

function ChevronLeft() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}

function MapIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M9 18l-6 3V6l6-3 6 3 6-3v15l-6 3-6-3z" />
      <path d="M9 3v15M15 6v15" />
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

function findSeatByTeam(teamName) {
    const normalized = String(teamName || '').trim().toLowerCase();
    if (!normalized) return null;
    return SEATING_DATA.find(s => s.team.trim().toLowerCase() === normalized) || null;
}

function findDemoTeam(query) {
    const memberTeam = findTeamByMember(query);
    if (memberTeam) {
        const seat = findSeatByTeam(memberTeam);
        if (seat && DEMO_HALLS.some(hall => hall.id === seat.hall)) return seat;
    }

    const queryLower = query.toLowerCase().trim();
    const demoSeats = SEATING_DATA.filter(s => DEMO_HALLS.some(hall => hall.id === s.hall) && s.team.trim() !== '');
    return demoSeats.find(s => s.team.trim().toLowerCase() === queryLower)
        || demoSeats.find(s => s.team.trim().toLowerCase().startsWith(queryLower))
        || demoSeats.find(s => s.team.trim().toLowerCase().includes(queryLower))
        || null;
}

export function Seating() {
    const { user } = useAuth();
    const [hallId, setHallId] = React.useState('Small Hall 2');
    const [searchQuery, setSearchQuery] = React.useState('');
    const [displayTeam, setDisplayTeam] = React.useState('');
    const hall = hallById(hallId);

    const chooseHall = (nextHallId) => {
        setHallId(nextHallId);
        setSearchQuery('');
        setDisplayTeam('');
    };

    const handleSearch = (e) => {
        const query = e.target.value;
        setSearchQuery(query);

        if (query.trim().length === 0) {
            setDisplayTeam('');
            return;
        }

        const seat = findDemoTeam(query);
        if (seat) {
            setHallId(seat.hall);
            setDisplayTeam(seat.team.trim());
        } else {
            setDisplayTeam('');
        }
    };

    const pageTitle = displayTeam
        ? `Zone: ${displayTeam}`
        : hall.label;

    return (
        <div className="seating-page">
            <div className="seating-grid" />

            <div className="seating-shell">
                <header className="seating-header">
                    <div className="seating-heading">
                        <Link to={user ? '/' : '/login'}>
                            <button type="button" className="seating-back">
                                <ChevronLeft />
                                Back
                            </button>
                        </Link>
                        <div>
                            <h1 className="seating-title">
                                <MapIcon />
                                {pageTitle}
                            </h1>
                            <p className="seating-sub">
                                {displayTeam
                                    ? `Showing seating for team ${displayTeam} in ${hall.label}`
                                    : `${hall.hint}. Switch halls or search for a team.`}
                            </p>
                        </div>
                    </div>

                    <label className="seating-search">
                        <SearchIcon />
                        <input
                            value={searchQuery}
                            onChange={handleSearch}
                            placeholder="Search member or team"
                            aria-label="Search member or team"
                        />
                    </label>
                </header>

                <div className="seating-halls" role="group" aria-label="Choose hall">
                    {DEMO_HALLS.map(item => (
                        <button
                            key={item.id}
                            type="button"
                            aria-pressed={item.id === hallId}
                            onClick={() => chooseHall(item.id)}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>

                <main className="seating-main">
                    <div className="seating-map-frame">
                        <SeatingMap teamName={displayTeam} lab={hall.lab} />

                        {searchQuery && !displayTeam && (
                            <div className="seating-miss">
                                No team found for "{searchQuery}"
                            </div>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
}
