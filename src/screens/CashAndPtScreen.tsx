import React, {useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Pressable,Text,TextInput,View} from 'react-native';
import * as Crypto from 'expo-crypto';
import {useFitnessTheme} from '../themes';

type Row=Record<string,any>;
type Base={client:any;gymId:string;demo?:boolean;onChanged?:()=>void};
const money=(n:number)=>'₹'+(n/100).toLocaleString('en-IN',{maximumFractionDigits:2});
const timePattern=/^(?:[01]\d|2[0-3]):[0-5]\d$/;

function useUi(){const {theme:c}=useFitnessTheme();return {
 c,card:{backgroundColor:c.surface,borderColor:c.border,borderWidth:1,borderRadius:18,padding:16,marginBottom:12} as const,
 title:{color:c.text,fontSize:20,fontWeight:'800' as const,marginBottom:7},
 body:{color:c.muted,fontSize:13,lineHeight:19},
 field:{backgroundColor:c.surfaceRaised,borderColor:c.border,borderWidth:1,borderRadius:12,color:c.text,padding:12,marginTop:10,fontSize:14} as const,
};}
function SelectChip({text,selected,onPress}:{text:string;selected:boolean;onPress:()=>void}){
 const {c}=useUi();return <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{selected}} style={{borderWidth:1,borderColor:selected?c.accent:c.border,backgroundColor:selected?c.accentWash:c.surfaceRaised,borderRadius:9,paddingHorizontal:11,paddingVertical:9,marginRight:6,marginBottom:6}}><Text style={{color:selected?c.accent:c.text,fontWeight:'700',fontSize:12}}>{text}</Text></Pressable>;
}
function Action({text,onPress,disabled=false}:{text:string;onPress:()=>void;disabled?:boolean}){
 const {c}=useUi();return <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{disabled}} style={{backgroundColor:c.accent,borderRadius:12,padding:14,alignItems:'center',opacity:disabled?.45:1,marginTop:12}}><Text style={{color:c.ink,fontWeight:'800',fontSize:13}}>{text}</Text></Pressable>;
}
function Message({text,error=false}:{text:string;error?:boolean}){const {c}=useUi();return text?<Text accessibilityRole="alert" style={{color:error?c.danger:c.accent,fontSize:13,lineHeight:19,marginBottom:10}}>{text}</Text>:null;}

/** Cash is attested by the owner and logged separately from Razorpay. */
export function OwnerCashMembershipScreen({client,gymId,demo=false,onChanged}:Base){
 const ui=useUi();const [members,setMembers]=useState<Row[]>([]),[profiles,setProfiles]=useState<Row[]>([]),[plans,setPlans]=useState<Row[]>([]),[versions,setVersions]=useState<Row[]>([]),[receipts,setReceipts]=useState<Row[]>([]);
 const [memberId,setMemberId]=useState(''),[versionId,setVersionId]=useState(''),[receipt,setReceipt]=useState('');
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const requestId=useRef(Crypto.randomUUID());
 const load=useCallback(async()=>{
  if(!client||!gymId){setLoading(false);return;}
  const r=await Promise.all([
   client.from('gym_memberships').select('user_id').eq('gym_id',gymId).eq('role','member').eq('status','active'),
   client.from('profiles').select('id,display_name').limit(500),
   client.from('membership_plans').select('id,name,current_version_id').eq('gym_id',gymId).eq('status','published'),
   client.from('membership_plan_versions').select('id,plan_id,price_minor,duration_value,duration_unit').eq('gym_id',gymId),
   client.from('cash_membership_receipts').select('id,receipt_number,amount_minor,recorded_at,member_id').eq('gym_id',gymId).order('recorded_at',{ascending:false}).limit(20)
  ]);
  const failure=r.find(x=>x.error);if(failure)setError(failure.error.message);else{setMembers(r[0].data||[]);setProfiles(r[1].data||[]);setPlans(r[2].data||[]);setVersions(r[3].data||[]);setReceipts(r[4].data||[]);setError('');}setLoading(false);
 },[client,gymId]);
 useEffect(()=>{void load()},[load]);
 const currentVersions=versions.filter(v=>plans.some(p=>p.current_version_id===v.id));
 const selectedVersion=currentVersions.find(v=>v.id===versionId);
 const labelFor=(id:string)=>profiles.find(p=>p.id===id)?.display_name||id.slice(0,8);
 const save=async()=>{
  if(demo){setNotice('Cash receipts are available after signing in as a gym owner.');return;}
  if(!memberId||!versionId||!receipt.trim()){setError('Choose a member, a plan and enter the paper receipt number.');return;}
  setBusy(true);setError('');setNotice('');
  try{
   const {error:e}=await client.rpc('record_cash_membership',{p_gym_id:gymId,p_member_id:memberId,p_plan_version_id:versionId,p_receipt_number:receipt.trim(),p_request_id:requestId.current});
   if(e)throw e;
   requestId.current=Crypto.randomUUID();setReceipt('');setNotice('Cash payment recorded and membership renewed.');await load();onChanged?.();
  }catch(e:any){setError(e?.message||'Could not record cash payment.');}
  finally{setBusy(false);}
 };
 return <View style={ui.card}><Text style={ui.title}>Record cash renewal</Text><Text style={ui.body}>For cash already received at the gym desk. The owner records the receipt, and the member’s entitlement extends from the current expiry. This does not create a Razorpay transaction.</Text>
  {loading&&<ActivityIndicator color={ui.c.accent}/>}<Message text={error} error/><Message text={notice}/>
  <Text style={[ui.body,{marginTop:13,marginBottom:8}]}>Member</Text><View style={{flexDirection:'row',flexWrap:'wrap'}}>{members.map(m=><SelectChip key={m.user_id} text={labelFor(m.user_id)} selected={memberId===m.user_id} onPress={()=>setMemberId(m.user_id)}/>)}</View>
  {!members.length&&<Text style={ui.body}>No active members in this gym yet.</Text>}
  <Text style={[ui.body,{marginTop:8,marginBottom:8}]}>Published plan</Text><View style={{flexDirection:'row',flexWrap:'wrap'}}>{currentVersions.map(v=>{const p=plans.find(p=>p.id===v.plan_id);return <SelectChip key={v.id} text={`${p?.name||'Plan'} · ${money(v.price_minor)}`} selected={versionId===v.id} onPress={()=>setVersionId(v.id)}/>})}</View>
  {selectedVersion&&<Text style={ui.body}>Renewal amount: {money(selectedVersion.price_minor)} · {selectedVersion.duration_value} {selectedVersion.duration_unit}</Text>}
  <TextInput value={receipt} onChangeText={setReceipt} placeholder="Paper receipt number" placeholderTextColor={ui.c.muted} accessibilityLabel="Paper receipt number" autoCapitalize="characters" style={ui.field}/>
  <Action text={busy?'Recording…':'Confirm cash received and renew'} disabled={busy||!memberId||!versionId||!receipt.trim()} onPress={()=>void save()}/>
  {!!receipts.length&&<><Text style={[ui.title,{fontSize:16,marginTop:22}]}>Recent cash receipts</Text>{receipts.map(r=><View key={r.id} style={{borderTopColor:ui.c.border,borderTopWidth:1,paddingVertical:8}}><Text style={{color:ui.c.text,fontSize:13,fontWeight:'700'}}>{r.receipt_number} · {money(r.amount_minor)}</Text><Text style={ui.body}>{labelFor(r.member_id)} · {new Date(r.recorded_at).toLocaleDateString()}</Text></View>)}</>}
 </View>;
}

const days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
export function TrainerPtSlotsScreen({client,gymId,trainerId,demo=false,onChanged}:Base&{trainerId:string}){
 const ui=useUi();const [assignments,setAssignments]=useState<Row[]>([]),[profiles,setProfiles]=useState<Row[]>([]),[slots,setSlots]=useState<Row[]>([]);
 const [day,setDay]=useState(new Date().getDay()),[start,setStart]=useState('17:00'),[end,setEnd]=useState('18:00'),[capacity,setCapacity]=useState('1'),[kind,setKind]=useState<'open'|'pt'>('open'),[ptMember,setPtMember]=useState('');
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const load=useCallback(async()=>{if(!client||!gymId){setLoading(false);return;}const r=await Promise.all([
  client.from('trainer_assignments').select('member_id').eq('gym_id',gymId).eq('trainer_id',trainerId),
  client.from('profiles').select('id,display_name').limit(500),
  client.from('trainer_weekly_slots').select('*').eq('gym_id',gymId).eq('trainer_id',trainerId).order('weekday').order('starts_local')]);
  const failure=r.find(x=>x.error);if(failure)setError(failure.error.message);else{setAssignments(r[0].data||[]);setProfiles(r[1].data||[]);setSlots(r[2].data||[]);setError('');}setLoading(false);
 },[client,gymId,trainerId]);useEffect(()=>{void load()},[load]);
 const name=(id:string)=>profiles.find(p=>p.id===id)?.display_name||id.slice(0,8);
 const create=async()=>{
  if(demo){setNotice('Sign in as a trainer to publish your weekly slots.');return;}
  if(!timePattern.test(start)||!timePattern.test(end)||start>=end||kind==='pt'&&!ptMember||kind==='open'&&(!Number.isInteger(Number(capacity))||Number(capacity)<1||Number(capacity)>25)){setError('Check the time, capacity and PT member.');return;}
  setBusy(true);setError('');setNotice('');
  try{
   const {error:e}=await client.from('trainer_weekly_slots').insert({gym_id:gymId,trainer_id:trainerId,weekday:day,starts_local:start,ends_local:end,capacity:kind==='pt'?1:Number(capacity),kind,pt_member_id:kind==='pt'?ptMember:null});if(e)throw e;
   const {data:published,error:p}=await client.rpc('publish_trainer_weekly_slots',{p_gym_id:gymId,p_trainer_id:trainerId,p_days:28});if(p)throw p;
   setNotice(`Weekly session saved. ${published||0} upcoming slots published.`);await load();onChanged?.();
  }catch(e:any){setError(e?.message||'Could not publish sessions.');}
  finally{setBusy(false);}
 };
 const toggle=async(slot:Row)=>{setBusy(true);setError('');try{const {error:e}=await client.from('trainer_weekly_slots').update({active:!slot.active}).eq('id',slot.id);if(e)throw e;if(!slot.active){const {error:p}=await client.rpc('publish_trainer_weekly_slots',{p_gym_id:gymId,p_trainer_id:trainerId,p_days:28});if(p)throw p;}await load();onChanged?.();}catch(e:any){setError(e?.message||'Could not update session.');}finally{setBusy(false);}};
 return <View style={ui.card}><Text style={ui.title}>Weekly coaching slots</Text><Text style={ui.body}>Set open capacity or reserve a fixed personal-training session for an assigned member. Upcoming sessions publish to the gym booking calendar for 28 days.</Text>
  {loading&&<ActivityIndicator color={ui.c.accent}/>}<Message text={error} error/><Message text={notice}/>
  <Text style={[ui.body,{marginTop:12,marginBottom:8}]}>Repeat every</Text><View style={{flexDirection:'row',flexWrap:'wrap'}}>{days.map((d,i)=><SelectChip key={d} text={d} selected={day===i} onPress={()=>setDay(i)}/>)}</View>
  <View style={{flexDirection:'row',gap:8}}><TextInput value={start} onChangeText={setStart} placeholder="17:00" placeholderTextColor={ui.c.muted} accessibilityLabel="Session start, 24-hour time" style={[ui.field,{flex:1}]}/><TextInput value={end} onChangeText={setEnd} placeholder="18:00" placeholderTextColor={ui.c.muted} accessibilityLabel="Session end, 24-hour time" style={[ui.field,{flex:1}]}/></View>
  <View style={{flexDirection:'row',marginTop:11}}><SelectChip text="Open session" selected={kind==='open'} onPress={()=>setKind('open')}/><SelectChip text="Fixed PT" selected={kind==='pt'} onPress={()=>setKind('pt')}/></View>
  {kind==='open'?<TextInput value={capacity} onChangeText={setCapacity} placeholder="Member capacity" keyboardType="numeric" placeholderTextColor={ui.c.muted} accessibilityLabel="Member capacity" style={ui.field}/>:<><Text style={[ui.body,{marginTop:8,marginBottom:8}]}>Assigned PT member</Text><View style={{flexDirection:'row',flexWrap:'wrap'}}>{assignments.map(a=><SelectChip key={a.member_id} text={name(a.member_id)} selected={ptMember===a.member_id} onPress={()=>setPtMember(a.member_id)}/>)}</View>{!assignments.length&&<Text style={ui.body}>Ask the gym owner to assign a member to you first.</Text>}</>}
  <Action text={busy?'Saving…':'Save and publish 4 weeks'} disabled={busy||!timePattern.test(start)||!timePattern.test(end)||start>=end||kind==='pt'&&!ptMember} onPress={()=>void create()}/>
  {!!slots.length&&<><Text style={[ui.title,{fontSize:16,marginTop:22}]}>Your recurring sessions</Text>{slots.map(s=><View key={s.id} style={{borderTopWidth:1,borderTopColor:ui.c.border,paddingVertical:10,flexDirection:'row',alignItems:'center',gap:8}}><View style={{flex:1}}><Text style={{color:ui.c.text,fontWeight:'700',fontSize:13}}>{days[s.weekday]} · {String(s.starts_local).slice(0,5)}–{String(s.ends_local).slice(0,5)}</Text><Text style={ui.body}>{s.kind==='pt'?`PT · ${name(s.pt_member_id)}`:`Open · ${s.capacity} members`} · {s.active?'Active':'Paused'}</Text></View><SelectChip text={s.active?'Pause':'Resume'} selected={false} onPress={()=>void toggle(s)}/></View>)}</>}
  <Text style={[ui.body,{marginTop:12}]}>Payout bank details are collected only through a verified payment provider account. PQ FIT does not store raw bank numbers.</Text>
 </View>;
}
