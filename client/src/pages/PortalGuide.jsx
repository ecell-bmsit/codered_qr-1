import {Link} from 'react-router-dom';

export function PortalGuide(){
  return <main className="shell narrow"><section className="panel">
    <p className="eyebrow">PLAYER CARD READY</p>
    <h1>How to use your participant portal</h1>
    <p>Your card is ready. Start from the portal home page to find your event details and activities.</p>
    <h2>Meet other players</h2>
    <p>Open Meet other players to see your connections. Scan another player's QR code or tap their NFC badge to view their card and connect.</p>
    <h2>Explore the village</h2>
    <p>Open the village from the home page to explore and take part in challenges. You can move between villages there.</p>
    <h2>Play in the Gaming Corner</h2>
    <p>Choose Gaming Corner to play games. Your home page also has links to challenges and the leaderboard.</p>
    <Link className="login-link" to="/">GO TO PARTICIPANT PORTAL →</Link>
  </section></main>;
}
