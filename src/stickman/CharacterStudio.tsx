import React,{useEffect,useState} from 'react';
import {Pressable,Text,View,ScrollView,useWindowDimensions} from 'react-native';
import InteractiveStickman,{PERSONALITIES,POSES} from './InteractiveStickman';
import ScoreOrbit from '../ScoreOrbit';
import {useFitnessTheme} from '../themes';
export default function CharacterStudio({rank=0,score=0,pending=false}:{rank?:number;score?:number;pending?:boolean}) {
 const {width}=useWindowDimensions();
 const [preview,setPreview]=useState(false);const [stage,setStage]=useState(0);
 useEffect(()=>{if(!preview)return;const id=setInterval(()=>setStage(s=>(s+1)%3),3000);return()=>clearInterval(id);},[preview]);
 const {theme:c}=useFitnessTheme();const [person,setPerson]=useState(0);const [pose,setPose]=useState(1);
 return <View style={{backgroundColor:c.surface,borderColor:c.border,borderWidth:1,borderRadius:24,padding:18,gap:14,marginBottom:20}}>
  <Text style={{color:c.text,fontFamily:'Montserrat_600SemiBold',fontSize:20}}>Your stickman in motion</Text>
  <Text style={{color:c.muted,fontSize:13}}>Same character. Your selected chess rank. Moves automatically. Tap your character to see its 185 → 520 → 880 PQ progression.</Text>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}>{PERSONALITIES.map((name,i)=><Pressable key={name} accessibilityRole="button" accessibilityState={{selected:person===i}} onPress={()=>setPerson(i)} style={{padding:12,minHeight:44,borderRadius:16,backgroundColor:person===i?c.accentWash:c.background,borderWidth:1,borderColor:person===i?c.accent:c.border}}><Text style={{color:c.text,fontSize:12}}>{name}</Text></Pressable>)}</ScrollView>
  <ScoreOrbit score={preview?[185,520,880][stage]:score} pending={!preview&&pending} characterFirst size={Math.min(330,width-76)} onPress={()=>{if(!preview){setStage(0);setPreview(true);}}} renderMascot={celebrating=><InteractiveStickman rank={rank} person={person} pose={celebrating?6:preview?[1,3,6][stage]:pose} size={Math.min(304,(width-76)*.92)}/>}/>
  {!preview&&<Pressable accessibilityRole="button" accessibilityLabel="Demo PQ score increase" onPress={()=>{setStage(0);setPreview(true);}} style={{alignSelf:'center',paddingHorizontal:18,paddingVertical:12,borderRadius:18,backgroundColor:c.accentWash}}><Text style={{color:c.text,fontFamily:'Montserrat_600SemiBold'}}>✦ Demo score increase</Text></Pressable>}
  {preview&&<View style={{alignItems:'center',gap:10}}><Text accessibilityLiveRegion="polite" style={{color:c.accent,fontSize:22,fontFamily:'Orbitron_700Bold'}}>{[185,520,880][stage]} PQ</Text><Text style={{color:c.muted,fontSize:12}}>Preview · {['Foundation','Momentum','Elite'][stage]} · Your live score is unchanged</Text><View style={{flexDirection:'row',gap:8}}>{[185,520,880].map((score,i)=><Pressable key={score} accessibilityRole="button" accessibilityLabel={`Studio preview ${score} PQ`} accessibilityState={{selected:stage===i}} onPress={()=>setStage(i)} style={{padding:12,borderRadius:12,backgroundColor:stage===i?c.accentWash:c.background}}><Text style={{color:c.text}}>{score}</Text></Pressable>)}</View><Pressable accessibilityRole="button" onPress={()=>setPreview(false)} style={{padding:12}}><Text style={{color:c.text}}>Back to my chosen pose</Text></Pressable></View>}
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{POSES.map((name,i)=><Pressable key={name} accessibilityRole="button" accessibilityState={{selected:pose===i}} onPress={()=>{setPreview(false);setPose(i);}} style={{padding:12,minHeight:44,borderRadius:14,backgroundColor:pose===i?c.accentWash:c.background,borderWidth:1,borderColor:pose===i?c.accent:c.border}}><Text style={{color:c.text,fontSize:12}}>{name}</Text></Pressable>)}</View>
 </View>;
}
