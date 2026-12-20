import {Link} from 'react-router-dom';

export function BackButton({to}){
  return <Link className="back-btn" to={to}>BACK</Link>;
}
