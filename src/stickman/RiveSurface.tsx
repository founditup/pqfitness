import React,{useEffect,useState} from 'react';
import Constants from 'expo-constants';
import {RIVE_ASSET} from './riveAsset';
import type {RiveSurfaceProps} from './RiveSurface.types';
type Setter<T>={setValue:(value:T)=>void};
type NativeRuntime={
 useRiveFile:(asset:number)=>{riveFile:object|null;error:unknown};
 useViewModelInstance:(file:object|null,options:{viewModelName:string})=>{instance:object|null};
 useRiveNumber:(name:string,instance:object|null)=>Setter<number>;
 useRiveBoolean:(name:string,instance:object|null)=>Setter<boolean>;
 Fit:{Contain:number};
 RiveView:React.ComponentType<{file:object;dataBind:object;stateMachineName:string;artboardName:string;fit:number;autoPlay:boolean;frameRate:number;onError:()=>void;style:{width:number;height:number}}>;
};
// Expo Go has no Rive native module. Keep the same interactive SVG controller there.
function Runtime(p:RiveSurfaceProps) {
 const R=require('@rive-app/react-native') as NativeRuntime;
 const [failed,setFailed]=useState(false);
 const {riveFile,error}=R.useRiveFile(RIVE_ASSET!);
 const {instance}=R.useViewModelInstance(riveFile,{viewModelName:'Character'});
 const index=R.useRiveNumber('characterIndex',instance);
 const serial=R.useRiveNumber('actionSerial',instance);
 const reduced=R.useRiveBoolean('reducedMotion',instance);
 useEffect(()=>{index.setValue(p.index);},[index.setValue,p.index]);
 useEffect(()=>{reduced.setValue(p.reduced||!p.playing);serial.setValue(p.serial);},[reduced.setValue,serial.setValue,p.serial,p.reduced,p.playing]);
 if(failed||error||!riveFile||!instance)return <>{p.fallback}</>;
 return <R.RiveView file={riveFile} dataBind={instance} stateMachineName="Character Motion" artboardName="PQFIT" fit={R.Fit.Contain} autoPlay frameRate={30} onError={()=>setFailed(true)} style={{width:p.size,height:p.size}}/>;
}
export default function RiveSurface(p:RiveSurfaceProps){return RIVE_ASSET&&Constants.executionEnvironment!=='storeClient'?<Runtime {...p}/>:<>{p.fallback}</>;}
