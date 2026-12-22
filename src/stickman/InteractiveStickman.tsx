import React,{memo,useEffect,useMemo,useRef,useState} from 'react';
import {AccessibilityInfo,AppState,Pressable,View} from 'react-native';
import Svg,{G,Path,Ellipse,Rect,Circle,Line,Polygon,Polyline} from 'react-native-svg';
import rawCharacters from './characters.json';
import {characterIndex,ambientPoseAngles} from './motion';
import {useFitnessTheme} from '../themes';

type Drawing={tag:string;props:Record<string,string>;children:Drawing[]};
const shapes:Record<string,React.ElementType>={g:G,path:Path,ellipse:Ellipse,rect:Rect,circle:Circle,line:Line,polygon:Polygon,polyline:Polyline};
const data=rawCharacters as unknown as {id:string;tree:Drawing}[];
export const PERSONALITIES=['Lean Athlete','Muscle Builder','Endurance Runner','Balanced Fit','Curvy Strong','Skinny Starter','Power Lifter','Soft Fit','Skinny Lean','Big Dreamer'];
export const POSES=['Signature','Wave','Squat','Dumbbell curl','Run','Reach','Celebrate'];
const Part=memo(function Part({node,angles,dark=false,face=false}:{node:Drawing;angles:Record<string,number>;dark?:boolean;face?:boolean}) {
 const Component=shapes[node.tag];
 if(!Component)return null;
 const {id,...props}=node.props;
 const inFace=face||id==='head-and-expression';
 if(dark&&!inFace&&props.stroke==='#202124')props.stroke='#93AEBE';
 if(dark&&!inFace&&['#28292D','#303136','#35363A'].includes(props.fill))props.fill='#35485C';
 const angle=angles[id];
 const transform=angle===undefined?props.transform:`${props.transform||''} rotate(${angle})`;
 return <Component {...props} transform={transform}>{node.children.map((child,i)=><Part key={i} node={child} angles={angles} dark={dark} face={inFace}/>)}</Component>;
});
const REST:Record<string,number>={};
export default function InteractiveStickman({rank=0,person=0,pose=1,size=230,enabled=true,onAction}: {rank?:number;person?:number;pose?:number;size?:number;enabled?:boolean;onAction?:()=>void}) {
 const {theme}=useFitnessTheme();
 const [angles,setAngles]=useState(REST);
 const [reduced,setReduced]=useState(true);
 const [active,setActive]=useState(AppState.currentState!=='background' && AppState.currentState!=='inactive');
 const raf=useRef<number|null>(null);
 const index=characterIndex(rank,person,pose);
 const drawing=useMemo(()=>data[index].tree,[index]);
 useEffect(()=>{let alive=true;AccessibilityInfo.isReduceMotionEnabled().then(x=>{if(alive)setReduced(x);}).catch(()=>{if(alive)setReduced(false);});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);return()=>{alive=false;sub.remove();};},[]);
 useEffect(()=>{const sub=AppState.addEventListener('change',s=>setActive(s==='active'));return()=>sub.remove();},[]);
 useEffect(()=>{
  if(!enabled||reduced||!active){setAngles(REST);return;}
  let cancelled=false;let start:number|undefined;let last=-Infinity;
  const frame=(now:number)=>{
   if(cancelled)return;
   if(start===undefined)start=now;
   const elapsed=now-start;
   if(now-last>=1000/30){setAngles(ambientPoseAngles(index%7,elapsed));last=now;}
   raf.current=requestAnimationFrame(frame);
  };
  raf.current=requestAnimationFrame(frame);
  return()=>{cancelled=true;if(raf.current!==null)cancelAnimationFrame(raf.current);raf.current=null;};
 },[index,enabled,reduced,active]);
 const vector=<Svg testID={`pq-stickman-${rank}-${person}-${pose}`} width={size} height={size} viewBox="-20 -20 280 360">{size>=140&&<G><Ellipse cx={120} cy={306} rx={77} ry={13} fill={theme.accent} opacity={.08}/><Ellipse cx={120} cy={306} rx={65} ry={8} fill={theme.surfaceRaised} stroke={theme.accent} strokeWidth={1.4} opacity={.9}/><Path d="M 46 306 L 56 310 M 184 310 L 194 306 M 120 316 L 120 320" stroke={theme.accent} strokeWidth={2}/></G>}<Part node={drawing} angles={angles} dark={theme.dark}/></Svg>;
 const art=<View pointerEvents="none" style={{backgroundColor:'transparent'}}>{vector}</View>;
 return <View style={{alignItems:'center'}}>{onAction?<Pressable accessibilityRole="button" accessibilityLabel={`Preview ${PERSONALITIES[Math.floor(index%70/7)]} progression`} accessibilityHint="See the 185, 520 and 880 PQ performance stages" onPress={onAction} style={{width:size,height:size}}>{art}</Pressable>:art}</View>;
}
