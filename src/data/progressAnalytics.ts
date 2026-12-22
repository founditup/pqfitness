export type ScheduledAssignment = {scheduled_date:string|null;completed_at:string|null;status?:string|null};
export type ExerciseInstance = {scheduled_date:string|null;status:string;verified_at:string|null;pq_eligible?:boolean|null};
export type WorkoutSession = {started_at:string;completed_at:string|null;status:string};

export function gymDate(value:string|Date,timezone:string):string {
  try{return new Date(value).toLocaleDateString('sv-SE',{timeZone:timezone});}
  catch{return new Date(value).toISOString().slice(0,10);}
}
export function weekStart(day:string):string {
  const date=new Date(day+'T12:00:00Z');
  const weekday=(date.getUTCDay()+6)%7;
  date.setUTCDate(date.getUTCDate()-weekday);
  return date.toISOString().slice(0,10);
}
export function datePlus(day:string,days:number):string {
  const date=new Date(day+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+days);return date.toISOString().slice(0,10);
}
export function periodMetrics(args:{start:string;end:string;today:string;assignments:ScheduledAssignment[];instances:ExerciseInstance[];sessions:WorkoutSession[];timezone:string}) {
  const {start,end,today,assignments,instances,sessions,timezone}=args;
  const cutoff=end<today?end:today;
  const eligible=assignments.filter(a=>a.scheduled_date&&a.scheduled_date>=start&&a.scheduled_date<=cutoff&&a.status!=='cancelled');
  const completed=eligible.filter(a=>a.completed_at&&gymDate(a.completed_at,timezone)<=cutoff);
  const missed=eligible.filter(a=>(a.scheduled_date||'')<today&&!a.completed_at);
  // Progress tracks training activity independently from PQ eligibility.
  const recorded=instances.filter(i=>i.scheduled_date&&i.scheduled_date>=start&&i.scheduled_date<=cutoff);
  const verified=recorded.filter(i=>i.status==='verified_completed'&&!!i.verified_at);
  const durationMinutes=Math.round(sessions.filter(s=>s.status==='completed'&&s.completed_at&&gymDate(s.completed_at,timezone)>=start&&gymDate(s.completed_at,timezone)<=cutoff).reduce((total,s)=>total+Math.max(0,(new Date(s.completed_at!).getTime()-new Date(s.started_at).getTime())/60000),0));
  return {assigned:eligible.length,completed:completed.length,missed:missed.length,upcoming:assignments.filter(a=>a.scheduled_date&&a.scheduled_date>today&&a.scheduled_date<=end&&a.status!=='cancelled').length,adherence:eligible.length?Math.round(completed.length/eligible.length*100):null,recordedExercises:recorded.length,verifiedExercises:verified.length,exerciseCompletion:recorded.length?Math.round(verified.length/recorded.length*100):null,durationMinutes};
}
