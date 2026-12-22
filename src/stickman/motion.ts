/** Same bounded motion contract as the Rive controller; radians converted to SVG degrees. */
export function poseAngles(pose:number, elapsed:number):Record<string,number> {
 const t=Math.max(0,Math.min(1,elapsed/2400));
 const envelope=Math.sin(Math.PI*t)**2;
 const wave=Math.sin(t*Math.PI*6)*envelope;
 const amp=pose===3?.42:pose===4?.3:pose===6?.18:.12;
 const degrees=180/Math.PI;
 return {'left-arm':wave*amp*degrees,'right-arm':(pose===1?(-2.2*envelope+wave*.2):-wave*amp)*degrees,'head-and-expression':envelope*.04*degrees,cape:wave*.06*degrees,ponytail:wave*.06*degrees};
}
export function characterIndex(rank:number,person:number,pose:number) {
 const clamp=(n:number,max:number)=>Math.max(0,Math.min(max,Number.isFinite(n)?Math.floor(n):0));
 return clamp(rank,5)*70+clamp(person,9)*7+clamp(pose,6);
}

/** Only celebrate a new increase; mounting, refreshes and decreases never award points. */
export function scoreGain(previous:number|undefined,next:number|undefined){
 return previous!==undefined&&next!==undefined&&Number.isFinite(previous)&&Number.isFinite(next)&&next>previous?Math.round(next-previous):0;
}

/** Continuous ambient training loop. Feet stay planted; arms articulate at shoulders. */
export function ambientPoseAngles(pose:number, elapsed:number):Record<string,number> {
 const seconds=(Number.isFinite(elapsed)?Math.max(0,elapsed):0)/1000;
 const slow=Math.sin(seconds*Math.PI*2/3.2);
 const fast=Math.sin(seconds*Math.PI*2/1.8);
 const counter=Math.sin(seconds*Math.PI*2/3.2+Math.PI/3);
 let left=slow*13;let right=-counter*13;
 if(pose===1){left=slow*12;right=-48+fast*32;}
 else if(pose===2){left=slow*19;right=-slow*19;}
 else if(pose===3){left=-16+slow*30;right=16-counter*30;}
 else if(pose===4){left=fast*24;right=-fast*24;}
 else if(pose===5){left=slow*16;right=-slow*16;}
 else if(pose===6){left=slow*23;right=-slow*23;}
 return {'left-arm':left,'right-arm':right,'head-and-expression':slow*3.2,cape:counter*4,ponytail:counter*5};
}
