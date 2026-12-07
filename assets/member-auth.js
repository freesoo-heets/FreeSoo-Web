import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const response=await fetch('/api/config',{cache:'no-store'});
if(!response.ok)throw new Error('도감 설정을 불러오지 못했습니다.');
const config=await response.json();
// The public client uses only the published/anonymous Supabase key.
// It does not create accounts, request personal details or require sign-in.
export const authClient=createClient(config.url,config.anonKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
export function initPublicPage(){
 document.documentElement.classList.add('member-ready');
 const slot=document.getElementById('memberActions');
 if(slot)slot.remove();
 return true;
}
export async function fetchPublicContent(section){
 if(!['notices','guides','skills'].includes(section))throw new Error('잘못된 콘텐츠입니다.');
 const response=await fetch('/api/content?section='+encodeURIComponent(section),{cache:'no-store'});
 if(!response.ok)throw new Error('콘텐츠를 불러오지 못했습니다.');
 return response.json();
}
