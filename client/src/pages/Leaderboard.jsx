import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '../api';
import {useAuth} from '../auth';
import {Paged} from '../Program';

export function Leaderboard(){
  const {user}=useAuth();
  const [players,setPlayers]=useState(null);
  const [error,setError]=useState('');
  useEffect(()=>{api('/api/winter').then(r=>setPlayers(r.leaderboard)).catch(e=>setError(e.message));},[]);
  const mine=players?.find(player=>player.id===user.userId);
  return <main className="shell narrow program-fit">
    <header><div><h1>Winter leaderboard</h1>{mine&&<p>You are <strong>#{mine.rank}</strong> with {mine.points} pts</p>}</div><Link to="/">Back to hub</Link></header>
    {error&&<p className="error" role="alert">{error}</p>}
    {players===null&&!error&&<p className="tv-wait-line" role="status">Calculating rankings…</p>}
    {players?.length===0&&<div className="program-empty"><strong>No points awarded yet</strong><p>Rankings appear after volunteers approve the first challenge proof.</p></div>}
    {players?.length>0&&<Paged label="Winter challenge rankings" listClass="leaderboard" items={players}
      render={player=><div className={`leaderboard-row${player.id===user.userId?' is-you':''}`} key={player.id}>
        <span className="rank">#{player.rank}</span>
        <span><strong>{player.name}</strong><small>{player.participantId}{player.id===user.userId?' (you)':''}</small></span>
        <span><strong>{player.points} pts</strong><small>{player.completed} challenge{player.completed===1?'':'s'}</small></span>
      </div>}/>}
  </main>;
}
