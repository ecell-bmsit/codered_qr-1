import {createContext,useContext,useEffect,useState} from 'react';
import {api} from './api';
import {clearHomeCache,prefetchHome} from './homeCache';
import {clearVenturexCache} from './venturexCache';

const AuthContext=createContext(null);
const SHELL_KEY='codered:shell';

function readShell(){
  try{return sessionStorage.getItem(SHELL_KEY)||'';}catch{return '';}
}

function writeShell(role){
  try{
    if(role)sessionStorage.setItem(SHELL_KEY,role);
    else sessionStorage.removeItem(SHELL_KEY);
  }catch{}
}

export function AuthProvider({children}){
  const [user,setUserState]=useState(null);
  const [loading,setLoading]=useState(true);
  const [shell,setShell]=useState(readShell);

  function setUser(next){
    const value=next||null;
    setUserState(value);
    const role=value?.role||'';
    setShell(role);
    writeShell(role);
    if(!value){clearHomeCache();clearVenturexCache();}
    else if(value.role==='participant'&&value.eventKey!=='venturex26')prefetchHome(value);
  }

  async function refresh(){
    try{setUser((await api('/api/auth/me')).user);}
    catch{setUser(null);}
    finally{setLoading(false);}
  }

  useEffect(()=>{
    const expired=()=>setUser(null);
    window.addEventListener('codered:unauthorized',expired);
    refresh();
    return()=>window.removeEventListener('codered:unauthorized',expired);
  },[]);

  async function logout(){
    try{await api('/api/auth/logout',{method:'POST'});}
    finally{setUser(null);}
  }

  return <AuthContext.Provider value={{user,loading,shell,setUser,refresh,logout}}>{children}</AuthContext.Provider>;
}

export const useAuth=()=>useContext(AuthContext);
