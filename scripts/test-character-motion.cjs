const assert=require('node:assert/strict');
const ts=require('typescript');const fs=require('node:fs');const vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../src/stickman/motion.ts'),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
const sandbox={exports:{}};vm.runInNewContext(compiled,sandbox);
const {characterIndex,poseAngles}=sandbox.exports;
const data=require('../src/stickman/characters.json');
assert.equal(data.length,420);const ids=new Set();
for(let r=0;r<6;r++)for(let p=0;p<10;p++)for(let pose=0;pose<7;pose++){
 const i=characterIndex(r,p,pose);ids.add(i);assert.equal(data[i].pose,pose);
 for(const time of [0,2400,3000])assert(Object.values(poseAngles(pose,time)).every(v=>Math.abs(v)<1e-10));
 const active=poseAngles(pose,900);assert(Object.values(active).some(v=>Math.abs(v)>.01));
 assert(!('character-root' in active));assert(!('left-leg' in active));assert(!('right-leg' in active));
 for(let t=0;t<=2400;t+=50)assert(Object.values(poseAngles(pose,t)).every(Number.isFinite));
}
assert.equal(ids.size,420);assert.equal(characterIndex(NaN,Infinity,-5),0);
console.log('PASS: all 420 selections, motion, fixed feet, finite angles and return to rest.');

const {scoreGain}=sandbox.exports;
assert.equal(scoreGain(undefined,768),0);
assert.equal(scoreGain(768,768),0);
assert.equal(scoreGain(880,185),0);
assert.equal(scoreGain(185,520),335);
assert.equal(scoreGain(520,880),360);
assert.equal(scoreGain(768,undefined),0);
assert.equal(scoreGain(NaN,880),0);
console.log('PASS: score celebrations only on valid increases, never on initial load, refresh, decreases or pending scores.');
const artworkSource=fs.readFileSync(require.resolve('../src/CharacterArtwork.tsx'),'utf8');
const artworkCompiled=ts.transpileModule(artworkSource,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText;
const artworkSandbox={exports:{},require(name){return name==='react'?{__esModule:true,default:{createElement:(type,props)=>({type,props})}}:{__esModule:true,default:'AnimatedPQStickman'};}};
vm.runInNewContext(artworkCompiled,artworkSandbox);
for(const legacyStyle of ['reference_chess','stickman','pq_stickman',undefined]){
 assert.equal(artworkSandbox.exports.characterStyleFrom(legacyStyle),'pq_stickman');
 const rendered=artworkSandbox.exports.default({rankIndex:2,score:880,styleChoice:legacyStyle});
 assert.equal(rendered.type,'AnimatedPQStickman');assert.equal(rendered.props.rank,2);assert.equal(rendered.props.pose,6);
}
assert.equal(artworkSandbox.exports.CHARACTER_STYLE_OPTIONS.length,1);
console.log('PASS: every legacy preference renders permanent animated PQ Stickman.');

const rankCompiled=ts.transpileModule(fs.readFileSync(require.resolve('../src/characters.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
const ranks={exports:{}};vm.runInNewContext(rankCompiled,ranks);
for(const [count,expected] of [[0,0],[200,0],[201,1],[500,1],[501,2],[1500,2],[1501,3],[2500,3],[2501,4],[3500,4],[3501,5],[5000,5]]) assert.equal(ranks.exports.characterIndex(count),expected);
for(const [score,pose] of [[0,1],[299,1],[300,3],[699,3],[700,6],[1000,6]]) assert.equal(artworkSandbox.exports.default({rankIndex:2,score}).props.pose,pose);
const themeCompiled=ts.transpileModule(fs.readFileSync(require.resolve('../src/themes.tsx'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText;
const themes={exports:{},require(name){return name==='react'?{createContext:()=>({})}:{};}};
vm.runInNewContext(themeCompiled,themes);
assert.deepEqual(Object.keys(themes.exports.FITNESS_THEMES),['ivory','warmIvory']);
assert.equal(themes.exports.FITNESS_THEMES.ivory.name,'Bio-Teal');
assert.equal(themes.exports.FITNESS_THEMES.warmIvory.name,'Warm Ivory');
console.log('PASS: every rank threshold, live PQ stage boundary, and exactly two supported themes.');
const orbCompiled=ts.transpileModule(fs.readFileSync(require.resolve('../src/orbs/scoreOrb.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
const orb={exports:{}};vm.runInNewContext(orbCompiled,orb);
for(const [score,color] of [[0,'#E33645'],[299,'#E33645'],[299.9,'#E33645'],[300,'#E57918'],[699,'#E57918'],[699.9,'#E57918'],[700,'#2375E8'],[1000,'#2375E8']]) assert.equal(orb.exports.scoreTier(score).from,color);
assert.equal(orb.exports.scoreTier(700,'green').from,'#159B65');assert.equal(orb.exports.boundedScore(NaN),0);assert.equal(orb.exports.boundedScore(5000),1000);
assert.equal(orb.exports.orbFilaments.length,8);for(const path of orb.exports.orbFilaments)assert(!/NaN|Infinity/.test(path));
console.log('PASS: orb red/orange/blue/green tier boundaries and finite woven-ring geometry.');

const {ambientPoseAngles}=sandbox.exports;
for(let pose=0;pose<7;pose++){
 for(let time=0;time<10000;time+=100){
  const now=ambientPoseAngles(pose,time), next=ambientPoseAngles(pose,time+100);
  assert(Object.values(now).every(value=>Number.isFinite(value)&&Math.abs(value)<=80));
  assert(Object.keys(now).some(key=>Math.abs(now[key]-next[key])>.01),'ambient motion must not pause between cycles');
  assert(!('left-leg' in now)&&!('right-leg' in now)&&!('character-root' in now));
 }
}
console.log('PASS: continuous ambient motion for all seven poses, bounded joints and planted feet over ten seconds.');
