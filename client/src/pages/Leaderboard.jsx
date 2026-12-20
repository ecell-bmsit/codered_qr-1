import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '../api';
import {useAuth} from '../auth';
import {Paged} from '../Program';

export function Leaderboard(){
  const {user}=useAuth();
  const [teams,setTeams]=useState(null);
  const [error,setError]=useState('');
  useEffect(()=>{api('/api/participants/leaderboard').then(r=>setTeams(r.leaderboard)).catch(e=>setError(e.message));},[]);
  const mine=teams?.find(team=>team.teamId===user.teamId);
  return <main className="shell narrow program-fit">
    <header><div><h1>Team leaderboard</h1>{mine&&<p>Your team is <strong>#{mine.rank}</strong> with {mine.points} XP</p>}</div><Link to="/">Back to hub</Link></header>
    {error&&<p className="error" role="alert">{error}</p>}
    {teams===null&&!error&&<p role="status">Calculating rankings…</p>}
    {teams?.length===0&&<div className="program-empty"><strong>No points awarded yet</strong><p>Rankings appear after volunteers approve the first quest proof.</p></div>}
    {teams?.length>0&&<Paged label="Team rankings" listClass="leaderboard" items={teams}
      render={team=><div className={`leaderboard-row${team.teamId===user.teamId?' is-you':''}`} key={team.teamId}>
        <span className="rank">#{team.rank}</span>
        <span><strong>{team.teamId}</strong>{team.teamId===user.teamId&&<small>Your team</small>}</span>
        <span><strong>{team.points} XP</strong><small>{team.completed} quest{team.completed===1?'':'s'}</small></span>
      </div>}/>}
  </main>;
}
