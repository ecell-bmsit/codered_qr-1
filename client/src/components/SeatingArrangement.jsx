import React from 'react';
import SeatingMap from './SeatingMap';
import layout from '../lib/finalSeatingLayout.json';
import {SEATING_DATA} from '../lib/seatingData';
import {teamKey} from '../lib/seatingHall';
import '../pages/seating.css';

// Most rows stretch their teams over unused chairs (team null).
// A row with an empty name ("") keeps those chairs visible, so teams stay at their real seats. An optional third value sets the box width in chairs.
function visibleGroups(groups) {
  if (groups.some(([team, , span]) => team === '' || span)) return groups.map(([team, count, span = count]) => ({team, count, span}));
  const assigned = groups.filter(([team]) => team);
  const total = groups.reduce((sum, [, count]) => sum + count, 0);
  const hasUnusedSpace = assigned.length !== groups.length;
  return assigned.map(([team, count], index) => ({
    team,
    count,
    span: hasUnusedSpace ? Math.floor(total / assigned.length) + (index < total % assigned.length ? 1 : 0) : count,
  }));
}

const ROW_COUNT = Math.max(...layout.map(({rows}) => rows.length)) + 1;

export function FinalSeatingPlan({query,highlightTeam}) {
  const search = query.trim().toLowerCase();
  const highlighted = teamKey(highlightTeam);
  const yoursRef = React.useRef(null);
  React.useEffect(() => {
    yoursRef.current?.scrollIntoView({block:'nearest', inline:'nearest'});
  }, [highlighted]);
  return (
        <div className="seating-plan-scroll" tabIndex={0} role="region" aria-label="Team seating layout">
          <div className="seating-plan" style={{'--row-count': ROW_COUNT}}>
            <div className="seating-stage">Stage / Front</div>
            <div className="seating-front-aisle">Entry passage<span className="seating-entry"><span>Entry</span><span aria-hidden="true">▲</span></span></div>
            <div className="seating-aisle">Walking aisle</div>
            {layout.map(({label, chairs, rows}, blockIndex) => {
              const rowNumberClass = blockIndex === 0 ? "seating-row-number-landscape" : "seating-row-number-portrait";
              return (
              <section key={label} aria-label={label} className="seating-block"
                style={{'--chair-count': chairs}}>
                <h2>{label}</h2>
                <div className="seating-chair-row">
                  <span><span className={rowNumberClass}>R1</span></span>
                  <div className="seating-reserved" style={{'--seat-span': chairs}}>Reserved for TEAM</div>
                </div>
                {Array.from({length: ROW_COUNT - 1}, (_, rowIndex) => rows[rowIndex] || []).map((groups, rowIndex) => (
                  <div className="seating-chair-row" key={rowIndex}>
                    <span><span className={rowNumberClass}>R{rowIndex + 2}</span></span>
                    {visibleGroups(groups).map(({team, count, span}, groupIndex, assigned) => {
                      if (!team) return <div key={groupIndex} className="seating-empty" aria-hidden="true"
                        style={{'--seat-span': span, '--chair-order': assigned.length - groupIndex}} />;
                      const yours = Boolean(highlighted && teamKey(team) === highlighted);
                      return (
                      <div key={groupIndex}
                        ref={yours ? yoursRef : undefined}
                        className="seating-team-block"
                        data-match={Boolean((search && team.toLowerCase().includes(search)) || yours)}
                        data-yours={yours || undefined}
                        aria-current={yours ? 'true' : undefined}
                        style={{'--seat-span': span, '--chair-order': assigned.length - groupIndex}}>
                        <strong style={{'--longest-word': Math.max(...team.split(/[\s-]+/).map(word => word.length))}}>{team}</strong><small className="seating-chair-markers">
                          <span className="seating-sr-only">{count} {count === 1 ? "seat" : "seats"}</span>
                          {Array.from({length: count}, (_, index) => (
                            <i key={index} aria-hidden="true" />
                          ))}
                        </small>
                      </div>
                      );
                    })}
                  </div>
                ))}
                {blockIndex === 1 && (
                  <div className="seating-bottom-rows" aria-label="Row numbers">
                    {Array.from({length: ROW_COUNT}, (_, index) => (
                      <span key={index}>R{index + 1}</span>
                    ))}
                  </div>
                )}
              </section>
              );
            })}
          </div>
        </div>
  );
}

export function SeatingArrangement({hallId,teamName='',seatId='',query=''}) {
  if(hallId==='Main Hall')return <FinalSeatingPlan query={query} highlightTeam={teamName}/>;
  if(hallId==='Small Hall 2'){
    const match=teamName?SEATING_DATA.find(seat=>seat.hall==='Small Hall 2'&&teamKey(seat.team)===teamKey(teamName)):null;
    const bySeat=!match&&seatId?SEATING_DATA.find(seat=>seat.hall==='Small Hall 2'&&seat.seatId===seatId):null;
    return <SeatingMap teamName={match?.team||bySeat?.team||teamName} lab="Kalpana Chawla"/>;
  }
  return null;
}
