import React,{useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,AppState,Easing,Pressable,Text,View,type PressableProps} from 'react-native';
import {useFitnessTheme,typography} from '../themes';
import InteractiveStickman from '../stickman/InteractiveStickman';
import {GamePressable} from './GameMotion';

function useActivityMotion(){
 const [enabled,setEnabled]=useState(false);
 const reduced=useRef(true),active=useRef(AppState.currentState!=='background');
 useEffect(()=>{let alive=true;const sync=()=>{if(alive)setEnabled(!reduced.current&&active.current)};
 AccessibilityInfo.isReduceMotionEnabled().then(value=>{reduced.current=value;sync()}).catch(()=>{});
 const motion=AccessibilityInfo.addEventListener('reduceMotionChanged',value=>{reduced.current=value;sync()});
 const app=AppState.addEventListener('change',value=>{active.current=value==='active';sync()});
 return()=>{alive=false;motion.remove();app.remove()};},[]);
 return enabled;
}

/** Animated feedback is driven by confirmed client responses, never by a tap alone. */
export function ActivityFeedback({message}:{message:string}){
 const {theme:c}=useFitnessTheme();const enabled=useActivityMotion();const value=useRef(new Animated.Value(1)).current;
 useEffect(()=>{value.stopAnimation();value.setValue(enabled&&message?0:1);if(enabled&&message)Animated.spring(value,{toValue:1,damping:15,stiffness:190,mass:.7,useNativeDriver:true}).start();return()=>value.stopAnimation()},[message,enabled,value]);
 if(!message)return null;
 return <Animated.View accessibilityLiveRegion="polite" style={{marginBottom:12,padding:15,borderRadius:18,borderWidth:1,borderColor:c.accent,backgroundColor:c.accentWash,flexDirection:'row',alignItems:'center',gap:12,opacity:value,transform:[{scale:value.interpolate({inputRange:[0,1],outputRange:[.93,1]})},{translateY:value.interpolate({inputRange:[0,1],outputRange:[10,0]})}]}}><Text style={{fontSize:24,color:c.accent}}>✦</Text><View style={{flex:1}}><Text style={{color:c.accent,fontFamily:typography.label,fontSize:10,letterSpacing:1}}>PROGRESS SAVED</Text><Text style={{color:c.text,fontFamily:typography.body,fontSize:13,lineHeight:19,marginTop:3}}>{message}</Text></View></Animated.View>;
}

export function ActivityQuest({title,subtitle,completed,total,unit,pose=3,rank=0}:{title:string;subtitle:string;completed:number;total:number;unit:string;pose?:number;rank?:number}){
 const {theme:c}=useFitnessTheme();const enabled=useActivityMotion();const progress=useRef(new Animated.Value(0)).current;
 const ratio=Number.isFinite(completed)&&total>0?Math.min(1,Math.max(0,completed/total)):0;
 useEffect(()=>{progress.stopAnimation();if(enabled)Animated.timing(progress,{toValue:ratio,duration:650,easing:Easing.out(Easing.cubic),useNativeDriver:false}).start();else progress.setValue(ratio);return()=>progress.stopAnimation()},[ratio,enabled,progress]);
 return <View style={{backgroundColor:c.accentWash,borderColor:c.border,borderWidth:1,borderRadius:22,padding:16,marginBottom:16,overflow:'hidden'}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:10}}><View style={{flex:1}}><Text style={{color:c.accent,fontFamily:typography.label,fontSize:10,letterSpacing:1.3}}>YOUR DAILY QUEST</Text><Text style={{color:c.text,fontFamily:typography.title,fontSize:21,marginTop:6}}>{title}</Text><Text style={{color:c.muted,fontFamily:typography.body,fontSize:12,lineHeight:18,marginTop:6}}>{subtitle}</Text></View><InteractiveStickman rank={rank} size={106} pose={pose} enabled={enabled}/></View>
  <View style={{flexDirection:'row',justifyContent:'space-between',gap:8,marginTop:8}}><Text style={{color:c.text,fontFamily:typography.label,fontSize:12}}>{completed.toLocaleString()}{total>0?' / '+total.toLocaleString():''} {unit}</Text><Text style={{color:c.accent,fontFamily:typography.label,fontSize:12}}>{total>0?Math.round(ratio*100)+'%':'Awaiting plan'}</Text></View>
  <View accessibilityRole="progressbar" accessibilityLabel={title} accessibilityValue={{min:0,max:Math.max(1,total),now:Math.min(completed,Math.max(1,total))}} style={{height:9,borderRadius:10,backgroundColor:c.surface,overflow:'hidden',marginTop:10}}><Animated.View style={{height:9,borderRadius:10,backgroundColor:c.accent,width:progress.interpolate({inputRange:[0,1],outputRange:['0%','100%']})}}/></View>
 </View>;
}

/** Shared press feedback preserves React Native Web button layout and disabled styles. */
export function ActivityButton(props:PressableProps){return <GamePressable {...props}/>;}
