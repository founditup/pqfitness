import React,{useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,StyleSheet,Text,View} from 'react-native';
import {useFitnessTheme} from '../themes';

import {scoreGain} from './motion';
export default function ScoreCelebration({score,children}:{score?:number;children:React.ReactNode}){
 const {theme:c}=useFitnessTheme();const previous=useRef(score);const progress=useRef(new Animated.Value(0)).current;
 const [gain,setGain]=useState(0);const [reduced,setReduced]=useState(true);
 useEffect(()=>{let live=true;AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(live)setReduced(v);}).catch(()=>{});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);return()=>{live=false;sub.remove();};},[]);
 useEffect(()=>{
  const delta=scoreGain(previous.current,score);previous.current=score;
  if(!delta)return;
  setGain(delta);progress.setValue(0);
  const animation=Animated.timing(progress,{toValue:1,duration:1800,useNativeDriver:true});animation.start();
  const timeout=setTimeout(()=>setGain(0),1800);
  return()=>{animation.stop();clearTimeout(timeout);setGain(0);};
 },[score,progress]);
 const opacity=progress.interpolate({inputRange:[0,.12,.72,1],outputRange:[0,1,1,0]});
 return <View style={{alignItems:'center',justifyContent:'center'}}>
  {children}
  {gain>0&&<View pointerEvents="none" style={StyleSheet.absoluteFill}>
   {!reduced&&Array.from({length:10},(_,i)=>{const angle=i*Math.PI/5;return <Animated.View key={i} style={{position:'absolute',left:'50%',top:'48%',width:i%2?6:9,height:i%2?6:9,borderRadius:2,backgroundColor:i%2?c.accent:'#D4AF37',opacity,transform:[{translateX:progress.interpolate({inputRange:[0,1],outputRange:[Math.cos(angle)*35,Math.cos(angle)*120]})},{translateY:progress.interpolate({inputRange:[0,1],outputRange:[Math.sin(angle)*35,Math.sin(angle)*110]})},{rotate:`${i*36}deg`}]}}/>;})}
   <Animated.View style={{position:'absolute',bottom:4,alignSelf:'center',borderRadius:18,paddingHorizontal:16,paddingVertical:8,backgroundColor:c.surface,borderColor:c.accent,borderWidth:1,opacity:reduced?1:opacity,transform:[{translateY:reduced?0:progress.interpolate({inputRange:[0,1],outputRange:[6,-16]})}]}}><Text accessibilityLiveRegion="polite" style={{color:c.accent,fontFamily:'Montserrat_600SemiBold',fontSize:15}}>✦ +{gain} PQ · Nice work!</Text></Animated.View>
  </View>}
 </View>;
}
