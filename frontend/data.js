import {configureStore,createSlice} from '@reduxjs/toolkit';
import {useEffect,useState} from 'react';
const session = createSlice({
  name:'session', initialState:{value:JSON.parse(sessionStorage.getItem('session') || 'null')},
  reducers:{setSession(state,action){state.value=action.payload}}
});
export const store=configureStore({reducer:session.reducer});
export function signIn(value) {
  sessionStorage.setItem('session',JSON.stringify(value));
  store.dispatch(session.actions.setSession(value));
}
export async function api(path,method='GET',body) {
  const token=store.getState().value?.token;
  const response=await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json',Authorization:`Bearer ${token || ''}`},body:JSON.stringify(body)});
  if(response.status===401 && token) signIn(null);
  if(response.status===204) return null;
  const data=await response.json().catch(()=>null);
  if(!response.ok) throw Error(data?.error || `Ошибка запроса: ${response.status}`);
  return data;
}
export function useLedger(detail) {
  const [result,setResult]=useState(null);
  useEffect(()=>{
    let active=true;
    const paths=['accounts','categories','operations'];
    if(detail) paths.push(detail);
    Promise.all(paths.map(path=>api(path))).then(([accounts,categories,operations,item])=>{
      if(active) setResult({accounts,categories,operations,item});
    }).catch(error=>{if(active)setResult({error:error.message})});
    return ()=>{active=false};
  },[detail]);
  return result;
}
