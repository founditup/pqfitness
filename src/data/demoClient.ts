import AsyncStorage from '@react-native-async-storage/async-storage';
import type { LiveIdentity, LiveRole } from '../screens/LiveWorkspaceScreen';

/** A local sandbox, never a Supabase credential or live authorization mechanism. */
export const DEMO_PASSWORD = 'DemoFit!2026';
export type DemoAccount = LiveIdentity & { password: string };
export const DEMO_ACCOUNTS: DemoAccount[] = [
  {role:'member',userId:'demo-member',displayName:'Alex Morgan',email:'member@demo.pqfit.test',password:DEMO_PASSWORD,gymId:'demo-gym',gymName:'Peak Performance'},
  {role:'trainer',userId:'demo-trainer',displayName:'Jamie Chen',email:'trainer@demo.pqfit.test',password:DEMO_PASSWORD,gymId:'demo-gym',gymName:'Peak Performance'},
  {role:'owner',userId:'demo-owner',displayName:'Sam Patel',email:'owner@demo.pqfit.test',password:DEMO_PASSWORD,gymId:'demo-gym',gymName:'Peak Performance'},
  {role:'admin',userId:'demo-admin',displayName:'Platform team',email:'admin@demo.pqfit.test',password:DEMO_PASSWORD},
];
type Row = Record<string, any>;
type Store = { accounts: DemoAccount[]; tables: Record<string, Row[]> };
const KEY = 'pqfit:local-demo-v1';
let state: Store | undefined;
let current: DemoAccount | undefined;
let queue = Promise.resolve();
const now = () => new Date().toISOString();
const id = () => `demo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,9)}`;
const day = () => new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'});
const dayOffset = (offset:number) => {const d=new Date();d.setDate(d.getDate()+offset);return d.toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'});};
function seed(): Store {
  const future = (hours: number) => new Date(Date.now()+hours*3600000).toISOString();
  const yesterday=new Date(Date.now()-86400000).toISOString();
  const previousWeek=dayOffset(-8);
  const oldVerified=Array.from({length:10},(_,i)=>({id:`demo-verified-old-${i}`,gym_id:'demo-gym',member_id:'demo-member',session_id:'demo-session-complete',plan_version_id:'demo-upper-v1',exercise_id:i%2?'demo-row':'demo-bench',exercise_name_snapshot:i%2?'Seated cable row':'Bench press',sequence:i+1,scheduled_date:previousWeek,planned_sets:3,verified_sets:3,pq_eligible:true,status:'verified_completed',verified_by:'demo-trainer',verified_at:yesterday,created_at:yesterday}));
  const todayInstances=[
    {id:'demo-instance-bench',gym_id:'demo-gym',member_id:'demo-member',session_id:'demo-session-active',plan_version_id:'demo-upper-v1',exercise_id:'demo-bench',exercise_name_snapshot:'Bench press',sequence:1,scheduled_date:day(),planned_sets:3,verified_sets:3,reps_target:'8-10',load_target:'40 kg',rest_seconds:90,instructions:'Controlled tempo; keep shoulders set.',pq_eligible:true,status:'verified_completed',verified_by:'demo-trainer',verified_at:now(),created_at:now()},
    {id:'demo-instance-row',gym_id:'demo-gym',member_id:'demo-member',session_id:'demo-session-active',plan_version_id:'demo-upper-v1',exercise_id:'demo-row',exercise_name_snapshot:'Seated cable row',sequence:2,scheduled_date:day(),planned_sets:3,verified_sets:3,reps_target:'10-12',load_target:'35 kg',rest_seconds:75,instructions:'Pause briefly at the torso.',pq_eligible:true,status:'verified_completed',verified_by:'demo-trainer',verified_at:now(),created_at:now()},
    {id:'demo-instance-press',gym_id:'demo-gym',member_id:'demo-member',session_id:'demo-session-active',plan_version_id:'demo-upper-v1',exercise_id:'demo-press',exercise_name_snapshot:'Shoulder press',sequence:3,scheduled_date:day(),planned_sets:3,verified_sets:0,reps_target:'8-10',load_target:'Trainer to assess load',rest_seconds:90,instructions:'Keep ribs stacked over hips.',pq_eligible:true,status:'planned',verified_by:null,verified_at:null,created_at:now()},
  ];
  const demoSets=[{id:'demo-set-bench',gym_id:'demo-gym',instance_id:'demo-instance-bench',set_number:1,actual_reps:9,actual_load:40,load_unit:'kg',load_context:'external_load',variation:'barbell',entry_source:'member',verification_status:'verified',recorded_by:'demo-member',verified_by:'demo-trainer',verified_at:now(),created_at:now()},{id:'demo-set-row',gym_id:'demo-gym',instance_id:'demo-instance-row',set_number:1,actual_reps:11,actual_load:35,load_unit:'kg',load_context:'machine_stack',variation:'seated cable',entry_source:'trainer',verification_status:'verified',recorded_by:'demo-trainer',verified_by:'demo-trainer',verified_at:now(),created_at:now()}];
  const accounts = DEMO_ACCOUNTS.map(a=>({...a}));
  const profiles = [...accounts.map(a=>({id:a.userId,display_name:a.displayName})),{id:'demo-member-2',display_name:'Priya Shah'},{id:'demo-member-3',display_name:'Jordan Lee'}];
  return {accounts,tables:{
    gyms:[{id:'demo-gym',name:'Peak Performance',slug:'peak-performance-demo',city:'Bengaluru',timezone:'Asia/Kolkata',created_at:now()}],
    profiles,
    gym_memberships:[...accounts.filter(a=>a.role!=='admin').map(a=>({id:'membership-'+a.userId,gym_id:'demo-gym',user_id:a.userId,role:a.role,status:'active'})),...['demo-member-2','demo-member-3'].map(user_id=>({id:'membership-'+user_id,gym_id:'demo-gym',user_id,role:'member',status:'active'}))],
    member_workout_assignments:[{id:'demo-assignment-upper',gym_id:'demo-gym',member_id:'demo-member',plan_id:'demo-upper',plan_version_id:'demo-upper-v1',scheduled_date:day(),assigned_by:'demo-trainer',assigned_at:yesterday,completed_at:null},{id:'demo-assignment-prior',gym_id:'demo-gym',member_id:'demo-member',plan_id:'demo-upper',plan_version_id:'demo-upper-v1',scheduled_date:previousWeek,assigned_by:'demo-trainer',assigned_at:yesterday,completed_at:yesterday}],
    trainer_assignments:['demo-member','demo-member-2'].map(member_id=>({id:'assignment-'+member_id,gym_id:'demo-gym',trainer_id:'demo-trainer',member_id})),
    workout_plans:[{id:'demo-upper',gym_id:'demo-gym',title:'Upper body strength',description:'3 rounds: bench press, seated row, shoulder press and a controlled core finisher. Rest 60 seconds between sets.',duration_minutes:45,difficulty:'intermediate',is_published:true,created_by:'demo-trainer',created_at:now()},{id:'demo-mobility',gym_id:'demo-gym',title:'Move & recover',description:'A gentle full-body mobility session: hips, hamstrings, shoulders and breathing.',duration_minutes:25,difficulty:'beginner',is_published:true,created_by:'demo-trainer',created_at:now()}],
    gym_slots:[2,5,24,28].map((h,i)=>({id:'demo-slot-'+i,gym_id:'demo-gym',starts_at:future(h),ends_at:future(h+1),capacity:i===0?8:12,status:'open'})),
    slot_bookings:[{id:'demo-booking-other',gym_id:'demo-gym',slot_id:'demo-slot-0',user_id:'demo-member-2',status:'confirmed'}],
    member_progress:[{gym_id:'demo-gym',member_id:'demo-member',score:768},{gym_id:'demo-gym',member_id:'demo-member-2',score:845},{gym_id:'demo-gym',member_id:'demo-member-3',score:420}],
    member_pq_summary:[{gym_id:'demo-gym',member_id:'demo-member',main_pq:768,daily_pq:800,weekly_pq:768,eligible_days_28:7,status:'ready',formula_version:'demo-only'},{gym_id:'demo-gym',member_id:'demo-member-2',main_pq:845,eligible_days_28:7,status:'ready',formula_version:'demo-only'},{gym_id:'demo-gym',member_id:'demo-member-3',main_pq:420,eligible_days_28:7,status:'ready',formula_version:'demo-only'}],
    member_step_counts:[{gym_id:'demo-gym',member_id:'demo-member',local_date:day(),steps:6240,source:'demo'}],
    pq_daily_breakdown:Array.from({length:7},(_,i)=>({gym_id:'demo-gym',member_id:'demo-member',local_date:dayOffset(-(i+1)),workout_points:i===2?0:356,attendance_points:i===2?0:300,diet_points:i===2?0:160,steps_points:i===2?0:80,normalized_daily_pq:i===2?0:896,status:'finalized'})),
    member_character_progress:[{gym_id:'demo-gym',member_id:'demo-member',total_verified_exercises:12,rank_level:1,character_name:'Pawn',progress_percent:6,remaining_exercises:189},{gym_id:'demo-gym',member_id:'demo-member-2',total_verified_exercises:7,rank_level:1,character_name:'Pawn',progress_percent:3.5,remaining_exercises:194},{gym_id:'demo-gym',member_id:'demo-member-3',total_verified_exercises:0,rank_level:1,character_name:'Pawn',progress_percent:0,remaining_exercises:201}],
    member_character_preferences:[{member_id:'demo-member',character_style:'pq_stickman'},{member_id:'demo-member-2',character_style:'pq_stickman'},{member_id:'demo-member-3',character_style:'pq_stickman'}],
    member_fitness_profiles:[{gym_id:'demo-gym',member_id:'demo-member',goal:'strength',experience:'intermediate',days_per_week:4,workout_weekdays:[1,2,4,6],preferred_weekdays:[1,2,4,6],session_minutes:45}],
    workout_plan_versions:[{id:'demo-upper-v1',gym_id:'demo-gym',plan_id:'demo-upper',version_no:1,status:'published',created_by:'demo-trainer',created_at:yesterday}],
    exercise_library:[{id:'demo-bench',name:'Bench press',exercise_type:'strength',equipment:'barbell',is_active:true},{id:'demo-row',name:'Seated cable row',exercise_type:'strength',equipment:'cable',is_active:true},{id:'demo-press',name:'Shoulder press',exercise_type:'strength',equipment:'dumbbell',is_active:true}],
    workout_plan_exercises:[{id:'demo-plan-bench',gym_id:'demo-gym',version_id:'demo-upper-v1',exercise_id:'demo-bench',sequence:1,sets_target:3,reps_target:'8-10',load_target:'40 kg',rest_seconds:90,instructions:'Controlled tempo.'},{id:'demo-plan-row',gym_id:'demo-gym',version_id:'demo-upper-v1',exercise_id:'demo-row',sequence:2,sets_target:3,reps_target:'10-12',load_target:'35 kg',rest_seconds:75,instructions:'Pause at the torso.'},{id:'demo-plan-press',gym_id:'demo-gym',version_id:'demo-upper-v1',exercise_id:'demo-press',sequence:3,sets_target:3,reps_target:'8-10',load_target:null,rest_seconds:90,instructions:'Keep ribs stacked.'}],
    workout_sessions:[{id:'demo-session-active',gym_id:'demo-gym',member_id:'demo-member',plan_id:'demo-upper',plan_version_id:'demo-upper-v1',status:'in_progress',scheduled_date:day(),started_at:new Date(Date.now()-45*60000).toISOString(),completed_at:null},{id:'demo-session-complete',gym_id:'demo-gym',member_id:'demo-member',plan_id:'demo-upper',plan_version_id:'demo-upper-v1',status:'completed',scheduled_date:previousWeek,started_at:new Date(Date.now()-9*86400000-45*60000).toISOString(),completed_at:new Date(Date.now()-9*86400000).toISOString()}],
    exercise_instances:[...oldVerified,...todayInstances],exercise_set_records:demoSets,
    member_challenge_progress:[{id:'demo-challenge',gym_id:'demo-gym',member_id:'demo-member',plan_id:'demo-upper',title:'Five verified moves',category:'consistency',target_verified_exercises:5,verified_exercises:2,percent_complete:40,starts_on:dayOffset(-1),ends_on:dayOffset(6),status:'active',effective_status:'active',created_at:yesterday}],member_challenges:[],trainer_progress_reviews:[{id:'demo-review',gym_id:'demo-gym',member_id:'demo-member',trainer_id:'demo-trainer',period_start:dayOffset(-7),period_end:day(),observations:'Two upper-body exercises verified this week.',recommendations:'Keep a steady tempo on shoulder presses.',created_at:now()}],
    exercise_performance_history:demoSets.map(s=>({...s,record_id:s.id,member_id:'demo-member',exercise_name_snapshot:s.instance_id==='demo-instance-bench'?'Bench press':'Seated cable row',exercise_id:s.instance_id==='demo-instance-bench'?'demo-bench':'demo-row'})),
    exercise_load_records:demoSets.map(s=>({record_id:s.id,gym_id:'demo-gym',member_id:'demo-member',exercise_name_snapshot:s.instance_id==='demo-instance-bench'?'Bench press':'Seated cable row',variation:s.variation,load_unit:s.load_unit,load_context:s.load_context,best_load:s.actual_load,reps_at_best_load:s.actual_reps,verification_status:s.verification_status,created_at:s.created_at})),
    groot_notifications:[],groot_user_settings:[],groot_category_preferences:[],
    nutrition_logs:[{id:'demo-meal',gym_id:'demo-gym',member_id:'demo-member',title:'Greek yogurt & berries',meal_type:'breakfast',calories:320,protein_g:24,logged_on:day(),created_at:now()}],
    member_meal_assignments:[{id:'demo-meal-breakfast',gym_id:'demo-gym',member_id:'demo-member',scheduled_date:day(),meal_type:'breakfast',meal_reference:'Greek yogurt, berries and oats'},{id:'demo-meal-lunch',gym_id:'demo-gym',member_id:'demo-member',scheduled_date:day(),meal_type:'lunch',meal_reference:'Chicken grain bowl'}],member_workout_recommendations:[],
    member_meal_captures:[],
    member_hydration_targets:[{gym_id:'demo-gym',member_id:'demo-member',target_ml:2200}],
    member_hydration_entries:[{id:'demo-water',gym_id:'demo-gym',member_id:'demo-member',amount_ml:500,status:'valid',local_date:day(),received_at:now()}],
    score_events:[{id:'demo-event',gym_id:'demo-gym',member_id:'demo-member',source:'workout',points:60,occurred_at:new Date(Date.now()-86400000).toISOString()}],
    membership_payments:[{id:'demo-payment',gym_id:'demo-gym',member_id:'demo-member',amount_minor:240000,status:'paid',currency:'INR',paid_at:now(),created_at:now(),external_reference:'DEMO-PAID-001'}],gym_invites:[],gym_checkins:[],trainer_notes:[],
  }};
}
async function ready() {
  if (!state) {const saved=await AsyncStorage.getItem(KEY);try {state=saved?JSON.parse(saved):seed();const fresh=seed().tables;for(const [name,rows] of Object.entries(fresh))state!.tables[name] ||= rows;for(const member of state!.accounts.filter(a=>a.role==='member')){if(!state!.tables.member_character_preferences.some(p=>p.member_id===member.userId))state!.tables.member_character_preferences.push({member_id:member.userId,character_style:'pq_stickman'});}for(const pref of state!.tables.member_character_preferences){pref.character_style='pq_stickman';}for(const payment of state!.tables.membership_payments||[]){payment.member_id ||= 'demo-member';payment.created_at ||= now();payment.paid_at ||= payment.status==='paid'?payment.created_at:null;payment.external_reference ||= 'DEMO-'+payment.id;}} catch {state=seed();}}
  return state!;
}
async function persist() {await AsyncStorage.setItem(KEY,JSON.stringify(state));}
function transaction<T>(fn:()=>Promise<T>):Promise<T> {const job=queue.then(fn,fn);queue=job.then(()=>{},()=>{});return job;}
export async function resetDemo() {return transaction(async()=>{state=seed();await persist();});}
export async function signInDemo(email:string,password:string):Promise<LiveIdentity> {
  const db=await ready();const account=db.accounts.find(a=>a.email.toLowerCase()===email.trim().toLowerCase());
  if (!account || password!==DEMO_PASSWORD) throw new Error('Use a demo email and the demo password shown below.');
  current=account;const {password:_,...identity}=account;return identity;
}
export async function createDemoAccount(displayName:string,role:LiveRole):Promise<LiveIdentity> {
  if (!displayName.trim()) throw new Error('Enter your name to create a demo profile.');
  return transaction(async()=>{const db=await ready();const userId=id();const account:DemoAccount={userId,role,displayName:displayName.trim(),email:`${userId}@demo.pqfit.test`,password:DEMO_PASSWORD,gymId:role==='admin'?undefined:'demo-gym',gymName:role==='admin'?undefined:'Peak Performance'};
    db.accounts.push(account);db.tables.profiles.push({id:userId,display_name:account.displayName});
    if(role!=='admin')db.tables.gym_memberships.push({id:id(),gym_id:'demo-gym',user_id:userId,role,status:'active'});
    if(role==='member'){db.tables.member_progress.push({gym_id:'demo-gym',member_id:userId,score:0});db.tables.member_character_preferences.push({member_id:userId,character_style:'pq_stickman'});db.tables.trainer_assignments.push({id:id(),gym_id:'demo-gym',trainer_id:'demo-trainer',member_id:userId});}
    await persist();current=account;const {password:_,...identity}=account;return identity;});
}
function award(db:Store,member:string,gym:string,source:string,points:number) {
  const events=db.tables.score_events;
  if(events.some(e=>e.member_id===member&&e.source===source&&new Date(e.occurred_at).toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'})===day()))return;
  events.push({id:id(),gym_id:gym,member_id:member,source,points,occurred_at:now()});
  let progress=db.tables.member_progress.find(p=>p.member_id===member&&p.gym_id===gym);
  if(!progress){progress={gym_id:gym,member_id:member,score:0};db.tables.member_progress.push(progress);}progress.score=Math.min(1000,progress.score+points);
}
function validate(db:Store,table:string,row:Row,previous?:Row) {
  if(table==='member_character_preferences'&&(current?.role!=='member'||current.userId!==row.member_id||row.character_style!=='pq_stickman'||Boolean(previous)&&row.member_id!==previous?.member_id))throw new Error('Only a member can choose their own character look.');
  if(table==='gym_checkins'){if(current?.role!=='owner'&&current?.role!=='trainer')throw new Error('Only gym staff can record attendance.');if(current.role==='trainer'&&!db.tables.trainer_assignments.some(a=>a.trainer_id===current?.userId&&a.member_id===row.member_id))throw new Error('This member is not assigned to you.');if(row.booking_id&&!db.tables.slot_bookings.some(b=>b.id===row.booking_id&&b.user_id===row.member_id&&b.status==='confirmed'&&db.tables.gym_slots.some(slot=>slot.id===b.slot_id&&new Date(slot.starts_at).toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'})===day())))throw new Error('A confirmed booking for today is required.');if(db.tables.gym_checkins.some(c=>c.member_id===row.member_id&&c.checked_in_on===day()))throw new Error('This member is already checked in today.');const member=db.tables.gym_memberships.find(m=>m.user_id===row.member_id&&m.role==='member'&&m.status==='active');if(!member)throw new Error('An active member is required.');}
  if(table==='gym_memberships'&&previous){if(current?.role!=='owner'||previous.role==='owner'||Object.keys(row).some(k=>k!=='status'&&row[k]!==previous[k]))throw new Error('Only an owner can change staff or member status.');}
  if(table==='member_workout_assignments'){if(current?.role!=='owner'&&current?.role!=='trainer')throw new Error('Gym staff must assign workouts.');if(current.role==='trainer'&&!db.tables.trainer_assignments.some(a=>a.trainer_id===current?.userId&&a.member_id===row.member_id))throw new Error('This student is not assigned to you.');if(!db.tables.workout_plans.some(p=>p.id===row.plan_id&&p.gym_id===row.gym_id&&p.is_published))throw new Error('Choose a published gym workout.');if(db.tables.member_workout_assignments.some(a=>a.member_id===row.member_id&&a.plan_id===row.plan_id&&!a.completed_at))throw new Error('This workout is already assigned.');}
  if(table==='trainer_notes'&&(!db.tables.trainer_assignments.some(a=>a.trainer_id===current?.userId&&a.member_id===row.member_id)||!row.note?.trim()))throw new Error('Only assigned trainers can write coaching notes.');
  if(table==='slot_bookings'&&row.status==='confirmed'){
    const slot=db.tables.gym_slots.find(s=>s.id===row.slot_id);if(!slot||slot.status!=='open'||new Date(slot.starts_at)<=new Date())throw new Error('This slot is no longer available.');
    const used=db.tables.slot_bookings.filter(b=>b.slot_id===row.slot_id&&b.status==='confirmed'&&b.id!==row.id).length;
    if(used>=slot.capacity)throw new Error('This slot is full. Choose another time.');
    if(db.tables.slot_bookings.some(b=>b.slot_id===row.slot_id&&b.user_id===row.user_id&&b.id!==row.id))throw new Error('You already have a reservation for this slot.');
  }
  if(table==='workout_sessions'){
    if(row.status==='in_progress'&&db.tables.workout_sessions.some(s=>s.member_id===row.member_id&&s.status==='in_progress'&&s.id!==row.id))throw new Error('Finish your active workout first.');
    if(row.status==='completed'&&previous?.status==='completed')throw new Error('This workout is already complete.');
    if(row.status==='completed'&&previous?.status!=='in_progress')throw new Error('Start the workout before completing it.');
  }
  if(table==='nutrition_logs'&&([row.calories,row.protein_g].some(n=>n!=null&&(!Number.isFinite(n)||n<0))))throw new Error('Nutrition values must be positive numbers.');
  if(table==='trainer_assignments'&&db.tables.trainer_assignments.some(a=>a.member_id===row.member_id&&a.trainer_id===row.trainer_id&&a.id!==row.id))throw new Error('This trainer is already assigned.');
  if(table==='gym_slots'&&(!Number.isInteger(row.capacity)||row.capacity<1||new Date(row.starts_at)<=new Date()))throw new Error('Choose a future time and a valid capacity.');
  if(table==='workout_plans'&&(!row.title?.trim()||row.duration_minutes<1))throw new Error('Enter a workout name and a positive duration.');
  if(table==='gyms'&&db.tables.gyms.some(g=>g.slug===row.slug&&g.id!==row.id))throw new Error('This gym URL is already in use.');
}
class DemoQuery implements PromiseLike<any> {
  private filters:((r:Row)=>boolean)[]=[];private action='select';private values:any;private sort?:{key:string;ascending:boolean};private maximum=Infinity;private one=false;private promise?:Promise<any>;
  constructor(private table:string){}
  select(_?:string){return this;}eq(k:string,v:any){this.filters.push(r=>r[k]===v);return this;}is(k:string,v:any){this.filters.push(r=>r[k]===v);return this;}gte(k:string,v:any){this.filters.push(r=>r[k]>=v);return this;}lt(k:string,v:any){this.filters.push(r=>r[k]<v);return this;}in(k:string,v:any[]){this.filters.push(r=>v.includes(r[k]));return this;}
  order(key:string,o?:{ascending?:boolean}){this.sort={key,ascending:o?.ascending!==false};return this;}limit(n:number){this.maximum=n;return this;}single(){this.one=true;return this;}maybeSingle(){this.one=true;return this;}
  insert(v:any){this.action='insert';this.values=v;return this;}update(v:any){this.action='update';this.values=v;return this;}upsert(v:any){this.action='insert';this.values=v;return this;}delete(){this.action='delete';return this;}
  then<TResult1=any,TResult2=never>(fulfilled?:((v:any)=>TResult1|PromiseLike<TResult1>)|null,rejected?:((e:any)=>TResult2|PromiseLike<TResult2>)|null):Promise<TResult1|TResult2>{this.promise??=transaction(()=>this.run());return this.promise.then(fulfilled,rejected);}
  private async run(){try {const db=await ready();if(!current)throw new Error('Open a demo account first.');const name=this.table==='member_progress_with_rank'?'member_progress':this.table;const table=db.tables[name];if(!table)throw new Error('This demo feature is unavailable.');if(this.action!=='select'&&['member_pq_summary','member_character_progress','member_progress_with_rank','member_challenge_progress','member_challenges','trainer_progress_reviews','exercise_performance_history','exercise_load_records','groot_notifications','groot_user_settings','groot_category_preferences','workout_plan_versions','workout_plan_exercises','exercise_instances','exercise_set_records'].includes(this.table))throw new Error('This is a read-only local demo. Sign in to a live gym account to save this change.');if(name==='member_fitness_profiles'&&this.action!=='select'){const value=this.values;if(this.action!=='insert'||Array.isArray(value)||current.role!=='member'||value?.member_id!==current.userId||value?.gym_id!==current.gymId||table.some(r=>r.member_id===current!.userId&&r.gym_id===current!.gymId))throw new Error('Only your new member training profile can be saved in this demo.');}let result=table.filter(r=>this.filters.every(f=>f(r)));
    if(this.action==='insert'){
      const records=(Array.isArray(this.values)?this.values:[this.values]).map(v=>({id:id(),created_at:now(),...(name==='slot_bookings'?{status:'confirmed'}:{}),...(name==='workout_sessions'?{started_at:now()}:{}),...v}));
      for(const record of records){if(name==='gym_checkins'){record.checked_in_by=current.userId;record.checked_in_at=now();record.checked_in_on=day();}if(name==='member_workout_assignments'){record.assigned_by=current.userId;record.assigned_at=now();record.completed_at=null;}validate(db,name,record);}table.push(...records);result=records;
      if(name==='nutrition_logs')for(const r of records)award(db,r.member_id,r.gym_id,'nutrition',35);
      if(name==='gym_checkins')for(const r of records)award(db,r.member_id,r.gym_id,'attendance',25);
    }else if(this.action==='update'){
      for(const old of result)validate(db,name,{...old,...this.values},old);
      for(const old of result){Object.assign(old,this.values);if(name==='workout_sessions'&&old.status==='completed'){old.completed_at=now();for(const assignment of db.tables.member_workout_assignments.filter(a=>a.member_id===old.member_id&&a.plan_id===old.plan_id&&!a.completed_at))assignment.completed_at=now();award(db,old.member_id,old.gym_id,'workout',60);}}
    }else if(this.action==='delete'){db.tables[name]=table.filter(r=>!result.includes(r));}
    if(this.action!=='select')await persist();
    if(this.sort){const {key,ascending}=this.sort;result=[...result].sort((a,b)=>(a[key]<b[key]?-1:a[key]>b[key]?1:0)*(ascending?1:-1));}result=result.slice(0,this.maximum);
    if(name==='member_progress')result=result.map(r=>{const character=db.tables.member_character_progress.find(c=>c.member_id===r.member_id);return {...r,level:character?.rank_level??1,character_name:character?.character_name??'Pawn'};});
    return {data:this.one?(result[0]??null):JSON.parse(JSON.stringify(result)),error:null};
  }catch(e){return {data:null,error:{message:e instanceof Error?e.message:'Could not update the demo.'}};}}
}
export const demoClient = {
  from:(table:string)=>new DemoQuery(table),
  rpc:(name:string,args:Row={})=>transaction(async()=>{try {const db=await ready();if(!current)throw new Error('Open a demo account first.');const gym=args.p_gym_id;let data:any;
    if(name==='get_gym_owner_summary'){if(current.role!=='owner')throw new Error('Owner access required.');const memberships=db.tables.gym_memberships.filter(m=>m.gym_id===gym&&m.status==='active');data=[{active_members:memberships.filter(m=>m.role==='member').length,active_trainers:memberships.filter(m=>m.role==='trainer').length,reservations_today:db.tables.slot_bookings.filter(b=>b.gym_id===gym&&b.status==='confirmed'&&db.tables.gym_slots.some(s=>s.id===b.slot_id&&new Date(s.starts_at).toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'})===day())).length,checkins_today:db.tables.gym_checkins.filter(c=>c.gym_id===gym&&c.checked_in_on===day()).length,paid_minor:db.tables.membership_payments.filter(p=>p.gym_id===gym&&p.status==='paid').reduce((n,p)=>n+p.amount_minor,0),pending_minor:0,refunded_minor:0}];}
    else if(name==='get_slot_availability')data=db.tables.gym_slots.filter(s=>s.gym_id===gym).map(s=>{const confirmed_count=db.tables.slot_bookings.filter(b=>b.slot_id===s.id&&b.status==='confirmed').length;return {slot_id:s.id,capacity:s.capacity,confirmed_count,available:Math.max(0,s.capacity-confirmed_count)};});
    else if(name==='list_gym_invites')data=db.tables.gym_invites.filter(i=>i.gym_id===gym).map(({invite_code,...i})=>i);
    else if(name==='create_gym_invite'){if(current.role!=='owner')throw new Error('Open the owner demo to create invites.');const invite={id:id(),gym_id:gym,role:args.p_role,max_uses:args.p_max_uses,use_count:0,expires_at:new Date(Date.now()+args.p_expires_hours*3600000).toISOString(),revoked_at:null,created_at:now(),invite_code:'DEMO-'+Math.random().toString(36).slice(2,10).toUpperCase()};db.tables.gym_invites.push(invite);data=[{invite_id:invite.id,invite_code:invite.invite_code,expires_at:invite.expires_at}];await persist();}
    else if(name==='revoke_gym_invite'){const invite=db.tables.gym_invites.find(i=>i.id===args.p_invite_id);if(invite)invite.revoked_at=now();data=!!invite;await persist();}
    else throw new Error('This action is not available in the local demo.');
    return {data,error:null};
  }catch(e){return {data:null,error:{message:e instanceof Error?e.message:'Demo action failed.'}};}}),
};
