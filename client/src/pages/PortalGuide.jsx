import {Link} from 'react-router-dom';
import {useAuth} from '../auth';
import {WifiDetails} from './Wifi';

const features=[
  {title:'NFC networking',to:'/network',link:'Meet other players',
    text:'Tap another player\'s NFC badge with your phone, or scan their QR code, to open their player card and connect. Your connections are listed under Meet other players.'},
  {title:'Tasks and challenges',to:'/winter-challenges',link:'Winter challenges',
    text:'Explore your village from the home page and take on the winter challenges. Standings are on the Winter leaderboard.'},
  {title:'Games',to:'/games',link:'Gaming Corner',
    text:'Take a break in the Gaming Corner and play the arcade games between sessions.'},
  {title:'Event essentials',to:'/menu',link:'Event menu',
    text:'The event menu has your schedule and seating, the campus map, Wi-Fi details, your event pass, project repository submission, and help and announcements.'}
];

export function Welcome(){
  const {user}=useAuth();
  const name=user?.name?.trim().split(/\s+/)[0];
  return <main className="shell narrow"><section className="panel">
    <h1>{name?`Welcome, ${name}`:'Welcome'}</h1>
    <p>Your player card is ready. Connect to the event Wi-Fi first.</p>
    <h2>Event Wi-Fi</h2>
    <WifiDetails/>
    <p className="muted">You can find these again under Wi-Fi ID &amp; password in the event menu.</p>
    <div className="welcome-actions">
      <Link className="login-link primary" to="/portal-guide">Know about the portal</Link>
      <Link className="login-link" to="/">Go to the portal</Link>
    </div>
  </section></main>;
}

export function PortalGuide(){
  return <main className="shell narrow"><section className="panel">
    <h1>Know about the portal</h1>
    <p>Here is what you can do in your participant portal.</p>
    {features.map(({title,text,to,link})=><div key={title}>
      <h2>{title}</h2>
      <p>{text} <Link to={to}>{link}</Link></p>
    </div>)}
    <div className="welcome-actions">
      <Link className="login-link primary" to="/">Go to the portal</Link>
    </div>
  </section></main>;
}
