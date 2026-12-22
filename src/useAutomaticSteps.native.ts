import {useCallback,useEffect,useRef,useState} from 'react';
import {AppState,Platform} from 'react-native';
import {Pedometer} from 'expo-sensors';
import type {AutomaticStepsOptions,AutomaticStepsResult,AutomaticStepsStatus} from './useAutomaticSteps.types';

type StepSource = 'ios_pedometer' | 'android_health_connect';

function gymLocalDate(timezone:string):string {
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const read=(type:string)=>parts.find(p=>p.type===type)?.value||'';
  return `${read('year')}-${read('month')}-${read('day')}`;
}

// Convert the gym's wall-clock midnight into an absolute instant. The second
// pass handles the offset on a daylight-saving transition day.
function zonedMidnight(date:string,timezone:string):Date {
  const candidate=new Date(`${date}T00:00:00.000Z`);
  const parts=(instant:Date)=>{
    const fields=new Intl.DateTimeFormat('en-US',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(instant);
    const read=(type:string)=>Number(fields.find(p=>p.type===type)?.value||0);
    return Date.UTC(read('year'),read('month')-1,read('day'),read('hour'),read('minute'),read('second'));
  };
  const target=candidate.getTime();
  let result=new Date(candidate.getTime()-(parts(candidate)-target));
  result=new Date(result.getTime()-(parts(result)-target));
  return result;
}

async function readDeviceSteps(timezone:string,askPermission:boolean):Promise<{steps:number;source:StepSource}|{reason:'permission_required'|'unavailable';message:string}> {
  const date=gymLocalDate(timezone);
  const start=zonedMidnight(date,timezone);
  const end=new Date();
  if(Platform.OS==='ios') {
    if(!(await Pedometer.isAvailableAsync())) return {reason:'unavailable',message:'This iPhone does not provide step data.'};
    const permission=askPermission?await Pedometer.requestPermissionsAsync():await Pedometer.getPermissionsAsync();
    if(!permission.granted) return {reason:'permission_required',message:'Allow Motion & Fitness access to track steps automatically.'};
    const result=await Pedometer.getStepCountAsync(start,end);
    return {steps:Math.max(0,Math.floor(result.steps||0)),source:'ios_pedometer'};
  }
  if(Platform.OS==='android') {
    // Health Connect provides a full-day aggregate and removes overlapping
    // phone/watch samples. It requires the installed native build, not Expo Go.
    let health:typeof import('react-native-health-connect');
    try {health=await import('react-native-health-connect');}
    catch {return {reason:'unavailable',message:'Install the PQ FIT Android build to connect Health Connect. Expo Go cannot read steps.'};}
    let initialized=false;
    try {initialized=await health.initialize();} catch { /* unavailable provider */ }
    if(!initialized) return {reason:'unavailable',message:'Health Connect is unavailable. Install or enable it to track daily steps.'};
    const allowed=(list:readonly {accessType?:string;recordType?:string}[])=>list.some(p=>p.accessType==='read'&&p.recordType==='Steps');
    const granted=askPermission?await health.requestPermission([{accessType:'read',recordType:'Steps'}]):await health.getGrantedPermissions();
    if(!allowed(granted)) return {reason:'permission_required',message:'Allow PQ FIT to read Steps in Health Connect.'};
    const aggregate=await health.aggregateRecord({recordType:'Steps',timeRangeFilter:{operator:'between',startTime:start.toISOString(),endTime:end.toISOString()}});
    return {steps:Math.max(0,Math.floor(aggregate.COUNT_TOTAL||0)),source:'android_health_connect'};
  }
  return {reason:'unavailable',message:'Automatic steps need the installed mobile app.'};
}

export default function useAutomaticSteps({client,gymId,memberId,timezone,enabled=true,onSynced}:AutomaticStepsOptions):AutomaticStepsResult {
  const [steps,setSteps]=useState<number|null>(null);
  const [status,setStatus]=useState<AutomaticStepsStatus>('checking');
  const [message,setMessage]=useState('Checking device step access…');
  const inFlight=useRef(false);
  const onSyncedRef=useRef(onSynced);
  onSyncedRef.current=onSynced;

  const sync=useCallback(async(askPermission:boolean)=>{
    if(!enabled||!client||!gymId||!memberId||inFlight.current)return;
    inFlight.current=true;
    setStatus('syncing');
    setMessage('Syncing steps from your device…');
    try {
      const result=await readDeviceSteps(timezone,askPermission);
      if('reason' in result){setStatus(result.reason);setMessage(result.message);return;}
      const localDate=gymLocalDate(timezone);
      const {data,error}=await client.rpc('record_device_steps',{p_gym_id:gymId,p_local_date:localDate,p_steps:result.steps,p_source:result.source});
      if(error)throw error;
      const saved=Number(data);
      setSteps(saved);
      setStatus('ready');
      setMessage(result.source==='android_health_connect'?'Automatically synced from Health Connect.':'Automatically synced from iPhone Motion & Fitness.');
      onSyncedRef.current?.(saved);
    }catch(error:any){
      setStatus('error');
      setMessage(error?.message||'Step sync failed. Pull to refresh or try again.');
    }finally {inFlight.current=false;}
  },[client,enabled,gymId,memberId,timezone]);

  useEffect(()=>{
    if(!enabled||!gymId||!memberId)return;
    void sync(false);
    const sub=AppState.addEventListener('change',state=>{if(state==='active')void sync(false);});
    const timer=setInterval(()=>{if(AppState.currentState==='active')void sync(false);},60_000);
    return()=>{sub.remove();clearInterval(timer);};
  },[enabled,gymId,memberId,sync]);

  return {steps,status,message,requestAccess:()=>sync(true),refresh:()=>sync(false)};
}
