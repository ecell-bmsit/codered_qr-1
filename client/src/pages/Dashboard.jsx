import {useAuth} from '../auth';
import {ParticipantDashboard} from './ParticipantDashboard';
import {VolunteerHome} from './VolunteerHome';
import {AdminHome} from './AdminHome';

export function Dashboard(){
  const {user,logout}=useAuth();
  if(!user)return null;
  if(user.role==='volunteer')return <VolunteerHome user={user} logout={logout}/>;
  if(user.role==='admin')return <AdminHome user={user} logout={logout}/>;
  return <ParticipantDashboard user={user} logout={logout}/>;
}
