'use client';
import {useEffect,useState} from 'react';
import {createClient} from '@supabase/supabase-js';
import Link from 'next/link';

type Meal={slot:string;time_label?:string;vegetarian:string;non_vegetarian:string};
type Day={weekday:number;title:string;meals:Meal[]};
type Week={id:string;goal:string;week_start:string;published_at:string};
const url=process.env.NEXT_PUBLIC_SUPABASE_URL||'';
const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||'';
const client=url&&key?createClient(url,key):null;
const goals=[['muscle_gain','Muscle gain'],['fat_loss','Weight loss'],['weight_management','Weight management']] as const;
const slots=['early_morning','breakfast','mid_morning','lunch','pre_workout','post_workout','dinner','bedtime'];
const box:React.CSSProperties={background:'#fff',border:'1px solid #e8e2da',borderRadius:18,padding:22,marginBottom:18};
const control:React.CSSProperties={padding:'12px 14px',border:'1px solid #d8d0c8',borderRadius:10,background:'#fff',color:'#25232d',fontSize:14};
const button:React.CSSProperties={...control,background:'#7255e8',color:'#fff',border:0,cursor:'pointer',fontWeight:700};
const csvColumns=['weekday','title','slot','time_label','vegetarian','non_vegetarian'] as const;
function csvCell(value:unknown){return '"'+String(value??'').replaceAll('"','""')+'"'}
function toCsv(days:Day[]){return [csvColumns.join(','),...days.flatMap(day=>day.meals.map(meal=>[day.weekday,day.title,meal.slot,meal.time_label||'',meal.vegetarian,meal.non_vegetarian].map(csvCell).join(',')))].join('\r\n')+'\r\n'}
function parseCsv(text:string):Day[]{
  const rows:string[][]=[];let row:string[]=[],cell='',quoted=false;
  for(let i=0;i<text.length;i++){const ch=text[i];if(ch==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}else if(ch===','&&!quoted){row.push(cell);cell='';}else if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell='';}else cell+=ch;}
  if(quoted)throw Error('CSV has an unclosed quoted field.');row.push(cell);if(row.some(x=>x.trim()))rows.push(row);
  if(rows[0]?.join(',')!==csvColumns.join(','))throw Error('Use the downloaded CSV columns without renaming them.');
  const byDay=new Map<number,Day>();for(const cells of rows.slice(1)){if(cells.length!==6)throw Error('Each CSV row needs six columns.');const [weekday,title,slot,time_label,vegetarian,non_vegetarian]=cells;const n=Number(weekday);if(!Number.isInteger(n)||n<1||n>7)throw Error('Weekday must be 1 through 7.');const day=byDay.get(n)||{weekday:n,title,meals:[]};if(day.title!==title)throw Error(`Day ${n} has inconsistent titles.`);day.meals.push({slot,time_label,vegetarian,non_vegetarian});byDay.set(n,day);}
  return validateDays([...byDay.values()].sort((a,b)=>a.weekday-b.weekday));
}
function validateDays(value:unknown):Day[]{
  if(!Array.isArray(value)||value.length!==7)throw Error('File needs seven days, Monday through Sunday.');
  value.forEach((day,i)=>{
    if(day.weekday!==i+1||typeof day.title!=='string'||!Array.isArray(day.meals)||day.meals.length!==8)throw Error(`Day ${i+1} needs a title and eight meals.`);
    const names=day.meals.map((meal:Meal)=>meal.slot);
    if(slots.some(slot=>!names.includes(slot))||new Set(names).size!==8||day.meals.some((meal:Meal)=>!meal.vegetarian?.trim()||!meal.non_vegetarian?.trim()))throw Error(`Day ${i+1} has a missing meal or food option.`);
  });
  return value as Day[];
}
export default function DietAdminPage(){
  const [session,setSession]=useState(false),[allowed,setAllowed]=useState(false),[superAdmin,setSuperAdmin]=useState(false);
  const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[grantEmail,setGrantEmail]=useState('');
  const [goal,setGoal]=useState<(typeof goals)[number][0]>('muscle_gain'),[weekStart,setWeekStart]=useState('');
  const [days,setDays]=useState<Day[]|null>(null),[weeks,setWeeks]=useState<Week[]>([]),[notice,setNotice]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function refresh(){
    if(!client)return;
    const {data:{session}}=await client.auth.getSession();setSession(!!session);
    if(!session){setAllowed(false);return;}
    const [{data:access,error:accessError},{data:admin}]=await Promise.all([client.rpc('diet_editor_access'),client.rpc('get_my_access')]);
    if(accessError){setError(accessError.message);return;}
    setAllowed(access===true);setSuperAdmin(Boolean(admin?.[0]?.is_super_admin));
    if(access===true){const {data,error:weekError}=await client.from('diet_weekly_plans').select('id,goal,week_start,published_at').order('week_start',{ascending:false}).limit(30);if(weekError)setError(weekError.message);else setWeeks(data||[]);}
  }
  useEffect(()=>{void refresh()},[]);
  async function signIn(e:React.FormEvent){e.preventDefault();if(!client)return;setError('');const {error}=await client.auth.signInWithPassword({email,password});if(error){setError(error.message);return;}setPassword('');await refresh();}
  async function downloadTemplate(){
    if(!client)return;setError('');const {data,error}=await client.from('diet_baseline_days').select('weekday,title,meals').eq('goal',goal).order('weekday');
    if(error){setError(error.message);return;}const content=toCsv(validateDays(data));const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([content],{type:'text/csv'}));link.download=`pqfit-${goal}-week-template.csv`;link.click();URL.revokeObjectURL(link.href);
  }
  async function readFile(file?:File){if(!file)return;setError('');try{const text=await file.text();setDays(file.name.toLowerCase().endsWith('.csv')?parseCsv(text):validateDays(JSON.parse(text)));setNotice('Seven-day plan loaded. Review every meal before publishing.')}catch(e){setDays(null);setError(e instanceof Error?e.message:'Invalid template file.')}}
  async function publish(){
    if(!client||!days)return;setError('');setNotice('');if(!/^\d{4}-\d{2}-\d{2}$/.test(weekStart)||new Date(weekStart+'T12:00:00Z').getUTCDay()!==1){setError('Choose the Monday that starts this plan.');return;}
    setBusy(true);const user=(await client.auth.getUser()).data.user;
    const {error}=await client.from('diet_weekly_plans').upsert({goal,week_start:weekStart,days,published_by:user?.id},{onConflict:'goal,week_start'});
    setBusy(false);if(error){setError(error.message);return;}setNotice(`Published ${goals.find(g=>g[0]===goal)?.[1]} for the week of ${weekStart}.`);setDays(null);await refresh();
  }
  async function setEditor(enabled:boolean){if(!client)return;setBusy(true);setError('');const {error}=await client.rpc('set_diet_editor',{p_email:grantEmail.trim(),p_enabled:enabled});setBusy(false);if(error)setError(error.message);else{setNotice(enabled?'Dietician access granted.':'Dietician access removed.');setGrantEmail('');}}
  return <main style={{minHeight:'100vh',background:'#f5f1e9',color:'#25232d',fontFamily:'Arial, sans-serif',padding:'32px max(22px,calc((100vw - 980px)/2))'}}>
    <Link href="/" style={{color:'#7255e8',fontWeight:700,textDecoration:'none'}}>← Platform dashboard</Link>
    <header style={{margin:'24px 0 30px'}}><div style={{letterSpacing:3,color:'#7255e8',fontSize:12,fontWeight:800}}>PQ FIT / NUTRITION</div><h1 style={{fontSize:36,margin:'9px 0'}}>Weekly diet plans</h1><p style={{color:'#77717b',lineHeight:1.6}}>Publish goal-based daily menus for members. Live meal photos still require trainer review. The supplied calorie and BMI guidance is reference material for dietician review, not automatic individual advice.</p></header>
    {!!error&&<div role="alert" style={{...box,color:'#b82936',borderColor:'#f0bec4'}}>{error}</div>}{!!notice&&<div role="status" style={{...box,color:'#26634b',borderColor:'#b6e5ce'}}>{notice}</div>}
    {!session?<form onSubmit={signIn} style={box}><h2>Dietician sign in</h2><p>Use an account with diet editor access.</p><div style={{display:'flex',gap:10,flexWrap:'wrap'}}><input type="email" aria-label="Email" required value={email} onChange={e=>setEmail(e.target.value)} style={control}/><input type="password" aria-label="Password" required value={password} onChange={e=>setPassword(e.target.value)} style={control}/><button style={button}>Sign in</button></div></form>:!allowed?<div style={box}>This account has no diet editor access. A platform admin can grant it to your registered email.</div>:<>
      <section style={box}><h2 style={{marginTop:0}}>Publish a week</h2><p style={{color:'#77717b'}}>Download the source-based CSV template and edit its 56 meal rows in Excel or Sheets. Keep the column names, weekday numbers (1–7), and eight unique slots per day. Update the title, time and both food options; save as CSV and upload it here. Publishing the same goal and Monday replaces that week’s menu for future daily assignments; existing meal photos remain intact.</p>
        <div style={{display:'flex',gap:12,flexWrap:'wrap',alignItems:'end'}}><label>Fitness goal<br/><select value={goal} onChange={e=>setGoal(e.target.value as typeof goal)} style={control}>{goals.map(([value,name])=><option key={value} value={value}>{name}</option>)}</select></label><label>Week starts Monday<br/><input type="date" value={weekStart} onChange={e=>setWeekStart(e.target.value)} style={control}/></label><button type="button" style={{...button,background:'#25232d'}} onClick={()=>void downloadTemplate()}>Download template</button></div>
        <label style={{display:'block',marginTop:20}}>Edited weekly plan CSV (or JSON)<br/><input type="file" accept="text/csv,.csv,application/json,.json" onChange={e=>void readFile(e.target.files?.[0])} style={{marginTop:9}}/></label>
        {days&&<div style={{marginTop:20}}><strong>Review before publishing: {days.length} days, {days.reduce((n,d)=>n+d.meals.length,0)} meals</strong><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:10,margin:'12px 0'}}>{days.map(d=><div key={d.weekday} style={{background:'#f8f5ff',borderRadius:10,padding:12}}><b>{d.weekday}. {d.title}</b><p style={{fontSize:12,color:'#77717b'}}>{d.meals.length} meal times · vegetarian and non-vegetarian</p></div>)}</div><button disabled={busy} onClick={()=>void publish()} style={{...button,opacity:busy?.5:1}}>{busy?'Publishing…':'Publish week'}</button></div>}
      </section>
      <section style={box}><h2 style={{marginTop:0}}>Published weeks</h2>{weeks.length?weeks.map(w=><div key={w.id} style={{padding:'10px 0',borderBottom:'1px solid #eee5dc'}}><b>{goals.find(g=>g[0]===w.goal)?.[1]}</b> · Monday {w.week_start} <span style={{color:'#77717b'}}>· published {new Date(w.published_at).toLocaleString('en-IN')}</span></div>):<p>No weekly override yet. Members receive the seven-day source template until a reviewed week is published.</p>}</section>
      {superAdmin&&<section style={box}><h2 style={{marginTop:0}}>Dietician access</h2><p>Grant this editor to an existing PQ FIT account. It does not grant platform admin access.</p><div style={{display:'flex',gap:10,flexWrap:'wrap'}}><input type="email" aria-label="Dietician email" value={grantEmail} onChange={e=>setGrantEmail(e.target.value)} style={control}/><button disabled={!grantEmail.trim()||busy} onClick={()=>void setEditor(true)} style={button}>Grant access</button><button disabled={!grantEmail.trim()||busy} onClick={()=>void setEditor(false)} style={{...button,background:'#25232d'}}>Remove access</button></div></section>}
    </>}
  </main>;
}
