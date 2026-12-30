import {QrBadge} from './pages/QrBadge';
import {VenturexBadge} from './pages/VenturexBadge';
import {VenturexHome,VenturexProfile,VenturexMenu} from './pages/VenturexHome';
import {VenturexPass,VenturexScan,VenturexNetwork,VenturexPublicProfile,VenturexEvent,VenturexWifi,VenturexSeating,VolunteerQrCard} from './pages/VenturexPages';
import {VenturexVolunteer} from './pages/VenturexVolunteer';
import {VenturexAdmin} from './pages/VenturexAdmin';
import React from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter,Navigate,Route,createRoutesFromChildren,matchRoutes} from 'react-router-dom';
import {Analytics} from '@vercel/analytics/react';
import {AuthProvider,useAuth} from './auth';
import {Login} from './pages/Login';import {Dashboard} from './pages/Dashboard';import {Profile} from './pages/Profile';import {NfcProfile} from './pages/NfcProfile';import {StaffLogin} from './pages/StaffLogin';import {VolunteerNfc} from './pages/VolunteerNfc';import {VolunteerQrDesk} from './pages/VolunteerQrDesk';import {Network} from './pages/Network';import {PublicProfile} from './pages/PublicProfile';import {Operations} from './pages/Operations';import {Repository} from './pages/Repository';
import {Wifi} from './pages/Wifi';
import {Leaderboard} from './pages/Leaderboard';
import {StaffManagement} from './pages/StaffManagement';
import {BadgeRegistry} from './pages/BadgeRegistry';
import {ParticipantDetail} from './pages/ParticipantDetail';
import {VolunteerFoodDay,VolunteerFoodDays,VolunteerInventoryHome,VolunteerInventorySection,VolunteerMealScan} from './pages/VolunteerInventory';
import {ResourceTracking} from './pages/ResourceTracking';
import {RepositoryAudit} from './pages/RepositoryAudit';
import {QrScanner} from './pages/QrScanner';
import {PortalGuide,Welcome} from './pages/PortalGuide';
import {ParticipantRoster} from './pages/ParticipantRoster';
import {VolunteerRoster} from './pages/VolunteerRoster';
import {CampusMap} from './pages/CampusMap';
import {Seating} from './pages/Seating';
import {WinterControl} from './pages/WinterTimer';
import {WinterTimer} from './pages/WinterDisplay';
import {WinterChallenges} from './pages/WinterChallenges';
import {WinterVillageGame} from './pages/WinterVillageGame';
import {ErrorBoundary} from './ErrorBoundary';
import '@fontsource/jersey-10/400.css';import '@fontsource/instrument-serif/400-italic.css';import '@fontsource/bowlby-one/400.css';import '@fontsource-variable/rubik/wght.css';
import './fonts.css';import './styles.css';import './nfc.css';import './map.css';import './dashboard.css';import './arcade.css';import './arcade-theme.css';import './volunteer.css';
import {PortalTV,ScreenWait} from './PortalTV';
import {PlayerMenu,PassScreen} from './pages/ParticipantDashboard';
const Loading=ScreenWait;
const StaffLoading=ScreenWait;
function Arcade({children}){return children;}
function Guard({children}){const {user,loading}=useAuth();if(loading)return <Loading/>;if(user?.eventKey==='venturex26')return <Navigate to={user.role==='volunteer'?'/venturex/volunteer':user.role==='admin'?'/venturex/admin':'/venturex'} replace/>;return user?children:<Navigate to="/login" replace/>;}
function RoleGuard({role,children}){const {user,loading}=useAuth();if(loading)return <StaffLoading/>;if(user?.eventKey==='venturex26')return <Navigate to={user.role==='volunteer'?'/venturex/volunteer':'/venturex/admin'} replace/>;const returnTo=encodeURIComponent(`${window.location.pathname}${window.location.search}`);return user?.role===role?children:<Navigate to={`/staff-login?role=${role}&event=codered&returnTo=${returnTo}`} replace/>;}
function StaffGuard({children}){const {user,loading}=useAuth();if(loading)return <StaffLoading/>;if(user?.eventKey==='venturex26')return <Navigate to={user.role==='volunteer'?'/venturex/volunteer':'/venturex/admin'} replace/>;const returnTo=encodeURIComponent(`${window.location.pathname}${window.location.search}`);return ['volunteer','admin'].includes(user?.role)?children:<Navigate to={`/staff-login?role=volunteer&event=codered&returnTo=${returnTo}`} replace/>;}
function ParticipantGuard({children,allowOnboarding=false}){const {user,loading}=useAuth();if(loading)return <Loading/>;if(user?.eventKey==='venturex26')return <Navigate to="/venturex" replace/>;if(user?.role!=='participant')return <Navigate to="/login" replace/>;if(!allowOnboarding&&!user.onboardingCompleted)return <Navigate to="/profile" replace/>;return children;}
function VenturexGuard({children,allowOnboarding=false}){const {user,loading}=useAuth();if(loading)return <Loading/>;if(user?.role!=='participant'||user.eventKey!=='venturex26')return <Navigate to="/login" replace/>;if(!allowOnboarding&&!user.onboardingCompleted)return <Navigate to="/venturex/profile" replace/>;return children;}
function VenturexStaffGuard({children}){const {user,loading}=useAuth();if(loading)return <Loading/>;const returnTo=encodeURIComponent(`${window.location.pathname}${window.location.search}`);return user?.role==='volunteer'&&user.eventKey==='venturex26'?children:<Navigate to={`/staff-login?role=volunteer&event=venturex&returnTo=${returnTo}`} replace/>;}
function VenturexAdminGuard({children}){const {user,loading}=useAuth();if(loading)return <Loading/>;const returnTo=encodeURIComponent(`${window.location.pathname}${window.location.search}`);return user?.role==='admin'&&user.eventKey==='venturex26'?children:<Navigate to={`/staff-login?role=admin&event=venturex&returnTo=${returnTo}`} replace/>;}
function VenturexTracking(){
  const {user,loading}=useAuth();
  if(loading)return <StaffLoading/>;
  const staff=['admin','volunteer'].includes(user?.role)&&user.eventKey==='venturex26';
  if(!staff)return <Navigate to="/staff-login?role=volunteer&event=venturex&returnTo=%2Fventurex%2Fresources" replace/>;
  return <ResourceTracking apiRoot="/api/venturex/resources" homePath={user.role==='admin'?'/venturex/admin':'/venturex/volunteer'}/>;
}
const GamingCorner=React.lazy(()=>import('./games/GamingCorner').then(m=>({default:m.GamingCorner})));
const portalRoutes = <>
  <Route path="/qr/:number" element={<QrBadge/>}/>
  <Route path="/venturex/qr/:code" element={<VenturexBadge/>}/>
  <Route path="/volunteer/qr/:code" element={<VolunteerQrCard/>}/>
  <Route path="/venturex" element={<VenturexGuard><VenturexHome/></VenturexGuard>}/>
  <Route path="/venturex/menu" element={<VenturexGuard><VenturexMenu/></VenturexGuard>}/>
  <Route path="/venturex/operations" element={<VenturexGuard><Operations apiRoot="/api/venturex" homePath="/venturex" hideBack/></VenturexGuard>}/>
  <Route path="/venturex/profile" element={<VenturexGuard allowOnboarding><VenturexProfile/></VenturexGuard>}/>
  <Route path="/venturex/pass" element={<VenturexGuard><VenturexPass/></VenturexGuard>}/>
  <Route path="/venturex/scan" element={<VenturexGuard><VenturexScan/></VenturexGuard>}/>
  <Route path="/venturex/network" element={<VenturexGuard><VenturexNetwork/></VenturexGuard>}/>
  <Route path="/venturex/p/:username" element={<VenturexPublicProfile/>}/>
  <Route path="/venturex/event" element={<VenturexGuard><VenturexEvent/></VenturexGuard>}/>
  <Route path="/venturex/wifi" element={<VenturexGuard><VenturexWifi/></VenturexGuard>}/>
  <Route path="/venturex/seating" element={<VenturexGuard><VenturexSeating/></VenturexGuard>}/>
  <Route path="/venturex/map" element={<VenturexGuard><CampusMap homePath="/venturex" title="VentureX campus map" hideBack/></VenturexGuard>}/>
  <Route path="/venturex/volunteer" element={<VenturexStaffGuard><VenturexVolunteer/></VenturexStaffGuard>}/>
  <Route path="/venturex/resources" element={<VenturexTracking/>}/>
  <Route path="/venturex/admin" element={<VenturexAdminGuard><VenturexAdmin/></VenturexAdminGuard>}/>
  <Route path="/wifi" element={<ParticipantGuard><Wifi/></ParticipantGuard>}/>
  <Route path="/menu" element={<ParticipantGuard><PlayerMenu/></ParticipantGuard>}/>
  <Route path="/pass" element={<ParticipantGuard><PassScreen/></ParticipantGuard>}/>
  <Route path="/welcome" element={<ParticipantGuard><Welcome/></ParticipantGuard>}/>
  <Route path="/portal-guide" element={<ParticipantGuard><PortalGuide/></ParticipantGuard>}/>
  <Route path="/login" element={<Login/>}/><Route path="/staff-login" element={<StaffLogin/>}/>
  <Route path="/p/:username" element={<Arcade><PublicProfile/></Arcade>}/><Route path="/nfc/t/:token" element={<NfcProfile/>}/>
  <Route path="/volunteer/nfc/:token" element={<RoleGuard role="volunteer"><VolunteerNfc/></RoleGuard>}/>
  <Route path="/volunteer/nfc/:token/food" element={<RoleGuard role="volunteer"><VolunteerNfc/></RoleGuard>}/>
  <Route path="/volunteer/nfc/:token/food/:day" element={<RoleGuard role="volunteer"><VolunteerNfc/></RoleGuard>}/>
  <Route path="/volunteer/nfc/:token/:section" element={<RoleGuard role="volunteer"><VolunteerNfc/></RoleGuard>}/>
  <Route path="/volunteer/badge/:number" element={<RoleGuard role="volunteer"><VolunteerQrDesk/></RoleGuard>}/>
  <Route path="/volunteer/badge/:number/food" element={<RoleGuard role="volunteer"><VolunteerQrDesk/></RoleGuard>}/>
  <Route path="/volunteer/badge/:number/food/:day" element={<RoleGuard role="volunteer"><VolunteerQrDesk/></RoleGuard>}/>
  <Route path="/volunteer/badge/:number/:section" element={<RoleGuard role="volunteer"><VolunteerQrDesk/></RoleGuard>}/>
  <Route path="/volunteer/inventory" element={<StaffGuard><VolunteerInventoryHome/></StaffGuard>}/>
  <Route path="/volunteer/inventory/food" element={<StaffGuard><VolunteerFoodDays/></StaffGuard>}/>
  <Route path="/volunteer/inventory/food/:day" element={<StaffGuard><VolunteerFoodDay/></StaffGuard>}/>
  <Route path="/volunteer/inventory/food/:day/:resourceId" element={<StaffGuard><VolunteerMealScan/></StaffGuard>}/>
  <Route path="/volunteer/inventory/:section" element={<StaffGuard><VolunteerInventorySection/></StaffGuard>}/>
  <Route path="/volunteer/quests" element={<Navigate to="/timer/control#review" replace/>}/>
  <Route path="/staff/resources" element={<StaffGuard><ResourceTracking/></StaffGuard>}/>
  <Route path="/volunteer/badges" element={<Navigate to="/admin/tags" replace/>}/>
  <Route path="/admin/nfc" element={<Navigate to="/admin/tags" replace/>}/>
  <Route path="/admin/overview" element={<Navigate to="/" replace/>}/>
  <Route path="/admin/tags" element={<RoleGuard role="admin"><BadgeRegistry/></RoleGuard>}/>
  <Route path="/admin/staff" element={<RoleGuard role="admin"><StaffManagement/></RoleGuard>}/>
  <Route path="/admin/volunteers/:volunteerId?" element={<RoleGuard role="admin"><VolunteerRoster/></RoleGuard>}/>
  <Route path="/admin/participants/:id" element={<RoleGuard role="admin"><ParticipantDetail/></RoleGuard>}/>
  <Route path="/admin/repositories" element={<RoleGuard role="admin"><RepositoryAudit/></RoleGuard>}/>
  <Route path="/admin/participants" element={<RoleGuard role="admin"><ParticipantRoster/></RoleGuard>}/>
  <Route path="/" element={<Guard><Dashboard/></Guard>}/><Route path="/profile" element={<ParticipantGuard allowOnboarding><Arcade><Profile/></Arcade></ParticipantGuard>}/><Route path="/network" element={<ParticipantGuard><Arcade><Network/></Arcade></ParticipantGuard>}/><Route path="/quests" element={<Navigate to="/winter-challenges" replace/>}/>
  <Route path="/operations" element={<Guard><Arcade><Operations/></Arcade></Guard>}/>
  <Route path="/repository" element={<ParticipantGuard><Arcade><Repository/></Arcade></ParticipantGuard>}/>
  <Route path="/event" element={<ParticipantGuard><Navigate to="/seating" replace/></ParticipantGuard>}/><Route path="/leaderboard" element={<ParticipantGuard><Arcade><Leaderboard/></Arcade></ParticipantGuard>}/>
  <Route path="/timer/control" element={<StaffGuard><WinterControl/></StaffGuard>}/>
  <Route path="/timer" element={<WinterTimer/>}/>
  <Route path="/winter-challenges" element={<ParticipantGuard><WinterChallenges/></ParticipantGuard>}/>
  <Route path="/games/:id?" element={<ParticipantGuard><React.Suspense fallback={<Loading/>}><GamingCorner/></React.Suspense></ParticipantGuard>}/>
  <Route path="/game" element={<ParticipantGuard><WinterVillageGame/></ParticipantGuard>}/>
  <Route path="/campus-map" element={<ParticipantGuard><Arcade><CampusMap/></Arcade></ParticipantGuard>}/>
  <Route path="/demo/seating" element={<Navigate to="/seating" replace/>}/>
  <Route path="/seating" element={<Seating/>}/>
  <Route path="/scan" element={<ParticipantGuard><Arcade><QrScanner/></Arcade></ParticipantGuard>}/>
  <Route path="*" element={<Navigate to="/" replace/>}/>
</>;

const routes = createRoutesFromChildren(portalRoutes);

// Report route patterns only. URLs can contain NFC tokens and participant IDs.
function sanitizePageview(event) {
  const {origin, pathname} = new URL(event.url, window.location.origin);
  const path = matchRoutes(routes, pathname)?.at(-1)?.route.path;
  if (!path || path === '*') return null;
  return {...event, url: origin + path.replace(/\?$/, '')};
}

function App() {
  return <>
    <PortalTV>{portalRoutes}</PortalTV>
    <Analytics beforeSend={sanitizePageview}/>
  </>;
}
createRoot(document.getElementById('root')).render(<React.StrictMode><ErrorBoundary><BrowserRouter><AuthProvider><App/></AuthProvider></BrowserRouter></ErrorBoundary></React.StrictMode>);
