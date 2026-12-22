import React,{useEffect,useState} from 'react';
import {useRive,Layout,Fit,Alignment} from '@rive-app/react-canvas';
import {RIVE_WEB_URL} from './riveAsset';
import type {RiveSurfaceProps} from './RiveSurface.types';
function Runtime(p:RiveSurfaceProps) {
 const [failed,setFailed]=useState(false);
 const {rive,RiveComponent}=useRive({src:RIVE_WEB_URL!,artboard:'PQFIT',stateMachines:'Character Motion',autoBind:true,autoplay:true,layout:new Layout({fit:Fit.Contain,alignment:Alignment.Center}),onLoadError:()=>setFailed(true)});
 useEffect(()=>{const vm=rive?.viewModelInstance;const index=vm?.number('characterIndex');if(index)index.value=p.index;},[rive,p.index]);
 useEffect(()=>{const vm=rive?.viewModelInstance;const reduced=vm?.boolean('reducedMotion');if(reduced)reduced.value=p.reduced||!p.playing;const serial=vm?.number('actionSerial');if(serial)serial.value=p.serial;rive?.play('Character Motion');},[rive,p.serial,p.reduced,p.playing]);
 if(failed)return <>{p.fallback}</>;
 return <div style={{width:p.size,height:p.size,position:'relative',pointerEvents:'none'}}>{!rive&&p.fallback}<RiveComponent style={{position:'absolute',inset:0,width:'100%',height:'100%'}}/></div>;
}
export default function RiveSurface(p:RiveSurfaceProps){return RIVE_WEB_URL?<Runtime {...p}/>:<>{p.fallback}</>;}
