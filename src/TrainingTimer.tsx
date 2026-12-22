import React,{useEffect,useState} from 'react';
import {Text,View} from 'react-native';
import Svg,{Circle} from 'react-native-svg';
import {useFitnessTheme} from './themes';
/** Display only: database workout verification remains authoritative. */
export default function TrainingTimer({startedAt,targetMinutes=45}:{startedAt:string;targetMinutes?:number}) {
 const {theme:c}=useFitnessTheme();const [now,setNow]=useState(Date.now());
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer)},[]);
 const elapsed=Math.max(0,Math.floor((now-new Date(startedAt).getTime())/1000))||0;
 const progress=Math.min(1,elapsed/(Math.max(1,targetMinutes)*60));const perimeter=2*Math.PI*87;
 return <View style={{padding:24,borderRadius:24,backgroundColor:c.surface,alignItems:'center',gap:12,marginBottom:18}}><Text style={{color:c.accent,fontFamily:'Montserrat_600SemiBold',fontSize:12,letterSpacing:2}}>TRAINING IN PROGRESS</Text><View style={{width:200,height:200,alignItems:'center',justifyContent:'center'}}><Svg width={200} height={200} style={{position:'absolute'}}><Circle cx={100} cy={100} r={87} fill="none" stroke={c.border} strokeWidth={8}/><Circle cx={100} cy={100} r={87} fill="none" stroke={c.accent} strokeWidth={8} strokeLinecap="round" strokeDasharray={`${perimeter} ${perimeter}`} strokeDashoffset={perimeter*(1-progress)} rotation={-90} origin="100,100"/></Svg><Text style={{color:c.text,fontFamily:'SpaceGrotesk_700Bold',fontSize:42}}>{String(Math.floor(elapsed/60)).padStart(2,'0')}:{String(elapsed%60).padStart(2,'0')}</Text><Text style={{color:c.muted,fontSize:11}}>ELAPSED / {targetMinutes} MIN PLAN</Text></View><Text style={{color:c.muted,fontFamily:'Poppins_400Regular',fontSize:12,textAlign:'center'}}>One set at a time. Your trainer verifies your completed work.</Text></View>
}
