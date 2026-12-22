import React from 'react';
import {Text,View} from 'react-native';
import {useFitnessTheme} from '../themes';
import {GamePressable} from './GameMotion';
import NavArtwork from '../NavArtwork';
export default function DailyQuests({training,booking,exercises,onOpen}:{training:string;booking:string;exercises:number;onOpen:(tab:'Train'|'Book'|'Fuel'|'Progress')=>void}){
 const {theme:c}=useFitnessTheme();
 const quests=[{tab:'Train' as const,title:'Training quest',detail:training},{tab:'Book' as const,title:'Plan your visit',detail:booking},{tab:'Fuel' as const,title:'Fuel your day',detail:'Meals, captures & hydration'},{tab:'Progress' as const,title:'Your evolution',detail:`${exercises.toLocaleString()} verified exercises`}];
 return <View style={{gap:12}}><Text style={{color:c.text,fontFamily:'Syne_600SemiBold',fontSize:22}}>Your daily quests</Text><Text style={{color:c.muted,fontSize:12,lineHeight:18}}>Every verified action builds your journey. Choose your next move.</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}>{quests.map(q=><GamePressable key={q.tab} accessibilityRole="button" accessibilityLabel={`Open ${q.tab} quest`} onPress={()=>onOpen(q.tab)} style={{flexBasis:'47%',flexGrow:1,padding:16,borderRadius:20,borderWidth:1,borderColor:c.border,backgroundColor:c.surface,minHeight:145,gap:8}}><NavArtwork name={q.tab} size={42}/><Text style={{color:c.text,fontFamily:'Montserrat_600SemiBold',fontSize:14}}>{q.title}</Text><Text style={{color:c.muted,fontSize:12,lineHeight:18}}>{q.detail}</Text><Text style={{color:c.accent,fontSize:12}}>Open {q.tab} →</Text></GamePressable>)}</View></View>;
}
