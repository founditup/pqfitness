import React, {useCallback,useEffect,useState} from 'react';
import {ActivityIndicator,Image,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {decode} from 'base64-arraybuffer';
import {useVideoPlayer,VideoView} from 'expo-video';
import {useFitnessTheme} from '../themes';
import type {LiveIdentity} from './LiveWorkspaceScreen';

type Post={id:string;gym_id:string;author_id:string;body:string;category:'progress'|'tip'|'milestone';media_path:string|null;media_type:'image'|'video'|null;created_at:string};
type Profile={id:string;display_name:string;avatar_url:string|null};
type Engagement={post_id:string;likes:number;celebrates:number;supports:number;comments:number;my_reaction:'like'|'celebrate'|'support'|null};
type Comment={id:string;post_id:string;author_id:string;body:string;created_at:string};
const BUCKET='pq-community';
const REACTIONS=[['like','♥','Like'],['celebrate','✦','Celebrate'],['support','✊','Support']] as const;
function PostVideo({uri}:{uri:string}){const player=useVideoPlayer(uri);return <VideoView player={player} nativeControls style={s.image}/>;}
const formatDate=(date:string)=>new Date(date).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
export default function CommunityScreen({identity,client,demo=false}: {identity:LiveIdentity;client:any;demo?:boolean}) {
  const {theme}=useFitnessTheme();
  const [posts,setPosts]=useState<Post[]>([]);const [profiles,setProfiles]=useState<Record<string,Profile>>({});const [media,setMedia]=useState<Record<string,string>>({});
  const [engagement,setEngagement]=useState<Record<string,Engagement>>({});const [comments,setComments]=useState<Record<string,Comment[]>>({});
  const [openComments,setOpenComments]=useState<string|null>(null);const [commentDraft,setCommentDraft]=useState('');const [viewProfile,setViewProfile]=useState<string|null>(null);const [profilePosts,setProfilePosts]=useState<Post[]>([]);
  const [body,setBody]=useState('');const [category,setCategory]=useState<Post['category']>('progress');const [asset,setAsset]=useState<ImagePicker.ImagePickerAsset|null>(null);
  const [busy,setBusy]=useState(false);const [loading,setLoading]=useState(true);const [error,setError]=useState('');
  const load=useCallback(async()=>{if(demo){setLoading(false);return;}setLoading(true);try{
    const {data,error}=await client.from('community_posts').select('id,gym_id,author_id,body,category,media_path,media_type,created_at').order('created_at',{ascending:false}).limit(50);if(error)throw error;
    const rows=(data||[]) as Post[];setPosts(rows);
    const ids=rows.map(x=>x.id);if(ids.length){const e=await client.rpc('community_post_engagement',{post_ids:ids});if(e.error)throw e.error;setEngagement(Object.fromEntries(((e.data||[]) as Engagement[]).map(x=>[x.post_id,x])));}else setEngagement({});
    const authors=[...new Set(rows.map(x=>x.author_id))];if(authors.length){const p=await client.from('community_identity_cards').select('id,display_name,avatar_url').in('id',authors);if(p.error)throw p.error;setProfiles(old=>({...old,...Object.fromEntries(((p.data||[]) as Profile[]).map(x=>[x.id,x]))}));}
    const signed=await Promise.all(rows.filter(x=>x.media_path).map(async x=>{const {data}=await client.storage.from(BUCKET).createSignedUrl(x.media_path!,3600);return [x.id,data?.signedUrl||''] as const;}));setMedia(Object.fromEntries(signed));setError('');
  }catch(e:any){setError(e?.message||'Community could not load.');}finally{setLoading(false);}},[client,demo]);
  useEffect(()=>{void load();},[load]);
  async function chooseMedia(){const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images','videos'],allowsEditing:false,quality:.8,base64:true,videoMaxDuration:30});if(!result.canceled)setAsset(result.assets[0]);}
  async function publish(){if(demo||busy||!identity.gymId||(!body.trim()&&!asset))return;setBusy(true);setError('');let path:string|null=null;try{
    let kind:'image'|'video'|null=null;
    if(asset){kind=asset.type==='video'?'video':'image';const ext=kind==='video'?(asset.mimeType==='video/quicktime'?'mov':'mp4'):asset.mimeType==='image/png'?'png':'jpg';path=`${identity.gymId}/${identity.userId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const bytes=asset.base64?decode(asset.base64):await (await fetch(asset.uri)).arrayBuffer();if(bytes.byteLength>50*1024*1024)throw new Error('Choose media under 50 MB.');
      const upload=await client.storage.from(BUCKET).upload(path,bytes,{contentType:asset.mimeType||(kind==='video'?'video/mp4':'image/jpeg'),upsert:false});if(upload.error)throw upload.error;
    }
    const result=await client.from('community_posts').insert({gym_id:identity.gymId,author_id:identity.userId,body:body.trim(),category,media_path:path,media_type:kind});if(result.error)throw result.error;
    setBody('');setAsset(null);await load();
  }catch(e:any){if(path)await client.storage.from(BUCKET).remove([path]);setError(e?.message||'Could not publish post.');}finally{setBusy(false);}}
  async function react(postId:string,kind:Engagement['my_reaction']){if(busy)return;setBusy(true);setError('');try{
    const current=engagement[postId]?.my_reaction;const result=current===kind
      ?await client.from('community_reactions').delete().eq('post_id',postId).eq('user_id',identity.userId)
      :current
        ?await client.from('community_reactions').update({kind}).eq('post_id',postId).eq('user_id',identity.userId)
        :await client.from('community_reactions').insert({post_id:postId,user_id:identity.userId,kind});
    if(result.error)throw result.error;await refreshEngagement(postId);
  }catch(e:any){setError(e?.message||'Could not update reaction.');}finally{setBusy(false);}}
  async function refreshEngagement(postId:string){const {data,error}=await client.rpc('community_post_engagement',{post_ids:[postId]});if(error)throw error;const row=data?.[0] as Engagement|undefined;if(row)setEngagement(old=>({...old,[postId]:row}));}
  async function showComments(postId:string){if(openComments===postId){setOpenComments(null);return;}setOpenComments(postId);setCommentDraft('');await loadComments(postId);}
  async function loadComments(postId:string){const {data,error}=await client.from('community_comments').select('id,post_id,author_id,body,created_at').eq('post_id',postId).order('created_at',{ascending:true}).limit(100);if(error){setError(error.message);return;}const rows=(data||[]) as Comment[];setComments(old=>({...old,[postId]:rows}));const ids=[...new Set(rows.map(x=>x.author_id).filter(x=>!profiles[x]))];if(ids.length){const p=await client.from('community_identity_cards').select('id,display_name,avatar_url').in('id',ids);if(!p.error)setProfiles(old=>({...old,...Object.fromEntries(((p.data||[]) as Profile[]).map(x=>[x.id,x]))}));}}
  async function addComment(postId:string){const value=commentDraft.trim();if(!value||busy)return;setBusy(true);setError('');try{const r=await client.from('community_comments').insert({post_id:postId,author_id:identity.userId,body:value});if(r.error)throw r.error;setCommentDraft('');await Promise.all([loadComments(postId),refreshEngagement(postId)]);}catch(e:any){setError(e?.message||'Could not add comment.');}finally{setBusy(false);}}
  async function openProfile(userId:string){setViewProfile(userId);setLoading(true);setError('');try{
    const result=await client.from('community_posts').select('id,gym_id,author_id,body,category,media_path,media_type,created_at').eq('author_id',userId).order('created_at',{ascending:false}).limit(30);if(result.error)throw result.error;
    const rows=(result.data||[]) as Post[];setProfilePosts(rows);
    if(rows.length){const e=await client.rpc('community_post_engagement',{post_ids:rows.map(x=>x.id)});if(e.error)throw e.error;setEngagement(old=>({...old,...Object.fromEntries(((e.data||[]) as Engagement[]).map(x=>[x.post_id,x]))}));}
    const signed=await Promise.all(rows.filter(x=>x.media_path&&!media[x.id]).map(async x=>{const {data}=await client.storage.from(BUCKET).createSignedUrl(x.media_path!,3600);return [x.id,data?.signedUrl||''] as const;}));setMedia(old=>({...old,...Object.fromEntries(signed)}));
  }catch(e:any){setError(e?.message||'Profile could not load.');}finally{setLoading(false);}}
  const ink=theme.text,muted=theme.muted,accent=theme.accent,surface=theme.surface;
  const shown=viewProfile?profilePosts:posts;
  const profile=viewProfile?profiles[viewProfile]:null;
  if(demo)return <View style={s.page}><Text style={[s.title,{color:ink}]}>Community</Text><Text style={{color:muted}}>Sign in and join a gym to share progress, photos, videos and tips with PQ FIT.</Text></View>;
  return <ScrollView contentContainerStyle={s.page}>
    {viewProfile?<><Pressable accessibilityRole="button" onPress={()=>setViewProfile(null)}><Text style={{color:accent,fontWeight:'700',marginBottom:16}}>‹ Back to community</Text></Pressable>{profile?.avatar_url?<Image source={{uri:profile.avatar_url}} style={s.avatar}/>:<View style={[s.avatar,{backgroundColor:accent+'33',alignItems:'center',justifyContent:'center'}]}><Text style={{color:accent,fontSize:28,fontWeight:'800'}}>{(profile?.display_name||'M').slice(0,1).toUpperCase()}</Text></View>}<Text style={[s.title,{color:ink}]}>{profile?.display_name||'Member'}</Text><Text style={{color:muted,marginBottom:18}}>Community profile · {shown.length} recent {shown.length===1?'post':'posts'}</Text></>:<><Text style={[s.title,{color:ink}]}>Community</Text><Text style={{color:muted,marginBottom:18}}>Progress, advice and milestones from across PQ FIT.</Text>
      <View style={[s.card,{backgroundColor:surface,borderColor:theme.border}]}><Text style={[s.h,{color:ink}]}>Share an update</Text><View style={s.row}>{(['progress','tip','milestone'] as const).map(c=><Pressable key={c} onPress={()=>setCategory(c)} style={[s.chip,{borderColor:theme.border,backgroundColor:category===c?accent:'transparent'}]}><Text style={{color:category===c?theme.ink:ink,fontWeight:'700',textTransform:'capitalize'}}>{c}</Text></Pressable>)}</View>
      <TextInput multiline value={body} onChangeText={setBody} maxLength={2000} placeholder="Share a win, tip or update…" placeholderTextColor={muted} style={[s.input,{color:ink,borderColor:theme.border}]}/>
      <View style={s.row}><Pressable accessibilityRole="button" onPress={chooseMedia}><Text style={{color:accent,fontWeight:'700'}}>{asset?`✓ ${asset.fileName||asset.type}`:'＋ Add photo or video'}</Text></Pressable>{asset&&<Pressable onPress={()=>setAsset(null)}><Text style={{color:muted}}>Remove</Text></Pressable>}</View>
      <Pressable accessibilityRole="button" disabled={busy||(!body.trim()&&!asset)} onPress={publish} style={[s.button,{backgroundColor:accent,opacity:busy||(!body.trim()&&!asset)?.5:1}]}><Text style={{color:theme.ink,fontWeight:'800'}}>{busy?'Publishing…':'Publish post'}</Text></Pressable></View></>}
    {error?<Text accessibilityRole="alert" style={{color:'#F87171',marginBottom:12}}>{error}</Text>:null}
    {loading?<ActivityIndicator color={accent}/>:shown.length===0?<Text style={{color:muted,textAlign:'center',margin:24}}>No posts yet. Share the first update.</Text>:shown.map(post=>{
      const stats=engagement[post.id];return <View key={post.id} style={[s.card,{backgroundColor:surface,borderColor:theme.border}]}>
        <View style={s.row}><Pressable accessibilityRole="button" onPress={()=>void openProfile(post.author_id)} style={{flex:1}}><Text style={[s.h,{color:ink,marginBottom:2}]}>{profiles[post.author_id]?.display_name|| (post.author_id===identity.userId?identity.displayName:'PQ FIT member')}</Text><Text style={{color:muted,fontSize:12}}>View profile · {formatDate(post.created_at)}</Text></Pressable><Text style={{color:accent,textTransform:'capitalize'}}>{post.category}</Text></View>
        {post.body?<Text style={{color:ink,fontSize:15,lineHeight:23,marginBottom:10}}>{post.body}</Text>:null}
        {post.media_type==='image'&&media[post.id]?<Image source={{uri:media[post.id]}} style={s.image} resizeMode="cover"/>:null}{post.media_type==='video'&&media[post.id]?<PostVideo uri={media[post.id]}/>:null}
        <View style={[s.row,{marginTop:14,marginBottom:0}]}>{REACTIONS.map(([kind,icon,label])=><Pressable key={kind} accessibilityRole="button" accessibilityLabel={`${label} post`} onPress={()=>react(post.id,kind)} style={[s.action,{borderColor:stats?.my_reaction===kind?accent:theme.border,backgroundColor:stats?.my_reaction===kind?accent+'22':'transparent'}]}><Text style={{color:stats?.my_reaction===kind?accent:muted,fontWeight:'700'}}>{icon} {stats?.[kind==='like'?'likes':kind==='celebrate'?'celebrates':'supports']||0}</Text></Pressable>)}<Pressable accessibilityRole="button" accessibilityLabel="View comments" onPress={()=>showComments(post.id)} style={[s.action,{borderColor:theme.border}]}><Text style={{color:muted,fontWeight:'700'}}>◌ {stats?.comments||0}</Text></Pressable></View>
        {openComments===post.id?<View style={{borderTopWidth:1,borderColor:theme.border,marginTop:14,paddingTop:12}}>{(comments[post.id]||[]).map(c=><View key={c.id} style={{marginBottom:10}}><Pressable accessibilityRole="button" onPress={()=>void openProfile(c.author_id)}><Text style={{color:accent,fontWeight:'700'}}>{profiles[c.author_id]?.display_name||'Member'}</Text></Pressable><Text style={{color:ink,lineHeight:20}}>{c.body}</Text></View>)}<TextInput value={commentDraft} onChangeText={setCommentDraft} maxLength={500} placeholder="Write a comment…" placeholderTextColor={muted} style={[s.commentInput,{color:ink,borderColor:theme.border}]}/><Pressable accessibilityRole="button" disabled={!commentDraft.trim()||busy} onPress={()=>addComment(post.id)}><Text style={{color:accent,fontWeight:'800',textAlign:'right'}}>Post comment</Text></Pressable></View>:null}
      </View>;})}
  </ScrollView>;
}
const s=StyleSheet.create({page:{padding:18,paddingBottom:90},title:{fontSize:29,fontWeight:'800',marginBottom:4},card:{borderWidth:1,borderRadius:22,padding:18,marginBottom:14},h:{fontSize:16,fontWeight:'800',marginBottom:10},row:{flexDirection:'row',alignItems:'center',gap:9,flexWrap:'wrap',marginBottom:10},chip:{borderWidth:1,borderRadius:20,paddingHorizontal:11,paddingVertical:7},input:{borderWidth:1,borderRadius:14,minHeight:80,padding:12,textAlignVertical:'top',marginBottom:12},commentInput:{borderWidth:1,borderRadius:12,padding:10,marginVertical:10},button:{borderRadius:14,padding:13,alignItems:'center'},action:{borderWidth:1,borderRadius:16,paddingHorizontal:10,paddingVertical:7},image:{width:'100%',height:240,borderRadius:12},avatar:{width:68,height:68,borderRadius:34,marginBottom:12}});
