// Legacy filename retained to avoid breaking cached page imports.
// Public visitors never initialize Supabase Auth or create login sessions.
export function initPublicPage(){
 document.documentElement.classList.add('member-ready');
 document.getElementById('memberActions')?.remove();
 return true;
}
export async function fetchPublicContent(section){
 if(!['notices','guides','skills'].includes(section))throw Error('잘못된 콘텐츠입니다.');
 const response=await fetch('/api/content?section='+encodeURIComponent(section),{cache:'no-store'});
 if(!response.ok)throw Error('콘텐츠를 불러오지 못했습니다.');
 return response.json();
}
export async function fetchPublicCodex(){
 const response=await fetch('/api/codex',{cache:'no-store'});
 if(!response.ok)throw Error('도감을 불러오지 못했습니다.');
 return response.json();
}
