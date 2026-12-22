import React,{useEffect} from 'react';
import {AccessibilityInfo,Pressable,StyleSheet,Text,View} from 'react-native';
import {useVideoPlayer,VideoView} from 'expo-video';
/** The client-supplied launch film plays once per application launch. */
export default function StartupVideo({onDone}:{onDone:()=>void}) {
 const player=useVideoPlayer(require('../assets/brand/startup.mp4'),p=>{p.muted=true;p.loop=false;p.play();});
 useEffect(()=>{const end=player.addListener('playToEnd',onDone);const status=player.addListener('statusChange',e=>{if(e.status==='error')onDone();});const timeout=setTimeout(onDone,8500);AccessibilityInfo.isReduceMotionEnabled().then(reduce=>{if(reduce)onDone();});return()=>{end.remove();status.remove();clearTimeout(timeout);};},[player,onDone]);
 return <View style={[StyleSheet.absoluteFill,{backgroundColor:'#050807',zIndex:100,justifyContent:'center'}]}><VideoView player={player} style={{width:'100%',height:'100%'}} contentFit="contain" nativeControls={false}/><Pressable accessibilityRole="button" accessibilityLabel="Skip introduction" onPress={onDone} style={{position:'absolute',right:24,bottom:48,padding:16,borderRadius:30,backgroundColor:'#14171F'}}><Text style={{color:'#F5F7FA',fontFamily:'Montserrat_600SemiBold'}}>Skip introduction →</Text></Pressable></View>;
}
