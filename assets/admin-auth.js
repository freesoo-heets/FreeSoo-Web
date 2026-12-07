import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const response=await fetch('/api/config',{cache:'no-store'});
if(!response.ok)throw new Error('관리자 인증 설정을 불러오지 못했습니다.');
const {url,anonKey}=await response.json();
export const authClient=createClient(url,anonKey);
