import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import SeatingMap from '../components/SeatingMap';
import layout from '../lib/finalSeatingLayout.json';
import { SEATING_DATA } from '../lib/seatingData';
import './seating.css';


const DEMO_HALLS = [
    { id: 'Small Hall 2', number: '01', label: 'Small Hall 2', lab: 'Kalpana Chawla' },
    { id: 'Main Hall', number: '02', label: 'Main Hall' }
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
    const seats = SEATING_DATA.filter(seat => seat.hall === 'Small Hall 2' && seat.team.trim());
    return seats.find(seat => seat.team.trim().toLowerCase() === search)
        || seats.find(seat => seat.team.trim().toLowerCase().startsWith(search))
        || seats.find(seat => seat.team.trim().toLowerCase().includes(search));
}

function FinalSeatingPlan({query}) {
  const search = query.trim().toLowerCase();
  return (
        <div className="seating-plan-scroll" tabIndex={0} role="region" aria-label="Team seating layout">
          <div className="seating-plan">
            <div className="seating-stage">Stage / Front</div>
            <div className="seating-front-aisle">Entry passage<span className="seating-entry"><span>Entry</span><span aria-hidden="true">▲</span></span></div>
            <div className="seating-aisle">Walking aisle</div>
            {layout.map(({label, chairs, rows}, blockIndex) => (
              <section key={label} aria-label={label} className="seating-block"
                style={{'--chair-count': chairs}}>
                <h2>{label}</h2>
                <div className="seating-chair-row seating-chair-guide">
                  <span>Seat</span>
                  {Array.from({length: chairs}, (_, index) => <span key={index} style={{'--chair-order': chairs - index}}>{index + 1}</span>)}
                </div>
                <div className="seating-chair-row">
                  <span>{blockIndex === 0 ? "R1" : null}</span>
                  <div className="seating-reserved" style={{'--seat-span': chairs}}>Reserved for TEAM</div>
                </div>
                {rows.map((groups, rowIndex) => (
                  <div className="seating-chair-row" key={rowIndex}>
                    <span>{blockIndex === 0 ? `R${rowIndex + 2}` : null}</span>
                    {groups.map(([team, count], groupIndex) => (
                      <div key={groupIndex}
                        className={team ? 'seating-team-block' : 'seating-empty-block'}
                        data-match={Boolean(team && search && team.toLowerCase().includes(search))}
                        style={{'--seat-span': count, '--chair-order': groups.length - groupIndex}}>
                        {team && <><strong style={{'--longest-word': Math.max(...team.split(/[\s-]+/).map(word => word.length))}}>{team}</strong><small className="seating-chair-markers">
                          <span className="seating-sr-only">{count} {count === 1 ? "seat" : "seats"}</span>
                          {Array.from({length: count}, (_, index) => (
                            <i key={index} aria-hidden="true" />
                          ))}
                        </small></>}
                      </div>
                    ))}
                  </div>
                ))}
                {blockIndex === 1 && (
                  <div className="seating-bottom-rows" aria-label="Row numbers">
                    {Array.from({length: rows.length + 1}, (_, index) => (
                      <span key={index}>R{index + 1}</span>
                    ))}
                    <span>Seat</span>
                  </div>
                )}
              </section>
            ))}
          </div>
        </div>
  );
}

export function Seating() {
    const { user } = useAuth();
    const [hallId, setHallId] = React.useState(() => {
        const savedHall = sessionStorage.getItem('codered:seating-hall');
        return DEMO_HALLS.find(hall => hall.id === savedHall)?.id ?? 'Small Hall 2';
    });

    React.useEffect(() => {
        sessionStorage.setItem('codered:seating-hall', hallId);
    }, [hallId]);
    const [searchQuery, setSearchQuery] = React.useState('');
    const search = searchQuery.trim().toLowerCase();
    const isFinal = hallId === 'Main Hall';
    const hall = hallById(hallId);
    const smallHallMatch = !isFinal && search ? findSmallHallTeam(search) : null;
    const matches = search && (isFinal
        ? layout.some(({rows}) => rows.some(row => row.some(([team]) => team?.toLowerCase().includes(search))))
        : Boolean(smallHallMatch));

    return (
        <div className="seating-page">
            <div className="seating-shell">
                <header className="seating-header">
                    <div className="seating-masthead">
                        <Link className="seating-back" to={user ? '/' : '/login'}>
                            <ChevronLeft />
                            <span>Portal</span>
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
                            <li><i className="seating-key-open" aria-hidden="true" />Open</li>
                        </ul>
                    ) : <p className="seating-lab">{hall.lab} Lab · Unisys Track</p>}
                </div>

                <main className="seating-main" aria-label={hall.label + ' seating map'}>
                    <div className="seating-map-frame">
                        <div key={hallId} className="seating-map-content">
                            {isFinal ? <FinalSeatingPlan query={searchQuery} /> : (
                                <SeatingMap teamName={smallHallMatch?.team ?? ''} lab={hall.lab} />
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
