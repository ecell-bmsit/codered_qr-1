import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '../api';
import {useAuth} from '../auth';
import '../program.css';

export function Leaderboard(){
  const {user}=useAuth();
  const [data,setData]=useState(null);
  const [error,setError]=useState('');
  useEffect(()=>{api('/api/winter').then(setData).catch(e=>setError(e.message));},[]);
  const top=data?.leaderboard.slice(0,3)||[];
  return <main className="shell narrow program-fit">
    <header><h1>Winter top 3</h1><Link to="/">Back to hub</Link></header>
    {error&&<p className="error" role="alert">{error}</p>}
    {!data&&!error&&<p className="tv-wait-line" role="status">Calculating rankings…</p>}
    {data&&top.length===0&&<div className="program-empty"><strong>No points awarded yet</strong><p>The podium fills once volunteers approve the first challenge proof.</p></div>}
    {top.length>0&&<ol className="podium" aria-label="Top 3 players">
      {top.map(player=><li className="podium-place" key={player.id}>
        <div className="podium-who"><strong>{player.name}</strong>{player.id===user.userId?<span className="podium-you">You</span>:<small>{player.participantId}</small>}</div>
        <div className="podium-step"><span className="podium-rank" aria-label={`Rank ${player.rank}`}>{player.rank}</span><span className="podium-points">{player.points} pts</span></div>
      </li>)}
    </ol>}
  </main>;
}
