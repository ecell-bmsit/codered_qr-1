import {Link} from 'react-router-dom';

export function WinterVillageGame(){
  return <main className="winter-game-page">
    <header className="winter-game-header"><Link to="/">← Participant portal</Link><h1>Winter Village</h1><Link to="/timer">Timer & standings</Link><Link to="/winter-challenges">Winter challenges</Link><Link to="/quests">Quests →</Link></header>
    <iframe title="CodeRed Winter Village game" src="/winter-village/index.html" allow="fullscreen" />
  </main>;
}
