import defaults from '../windows/default.json';
import solo from '../windows/solo.json';

export const actions: Record<string, [string,string,string]> = {
  codex:['CODEX','Codex 창 고정','Codex 창 고정'],
  claude:['CLAUDE','Claude 터미널 고정','Claude 터미널 고정'],
  auto:['AUTO','최근에 활성화한 연결 창 따라가기','최근에 활성화한 연결 창 따라가기'],
  project:['PROJECT','프로젝트 선택',''],
  files:['FILES','파일 검색',''],
  side:['SIDE CHAT','보조 대화',''],
  effort:['EFFORT','추론 수준 선택',''],
  ...Object.fromEntries(Array.from({length:6}, (_,i)=>['slot'+(i+1),['SLOT '+(i+1),'최근 대화 '+(i+1),'터미널 탭 '+(i+1)]])),
  model:['MODEL','최근 모델','모델 메뉴'],
  attention:['CHECK','응답 대기 작업','할 일 목록'],
  review:['REVIEW','변경 검토','상세 기록'],
  command:['COMMAND','명령 메뉴','터미널 명령 팔레트'],
  find:['FIND','대화 검색','입력 기록 검색'],
  new:['NEW','새 대화','터미널 새 탭 (Claude 직접 실행)'],
  prev:['PREV','이전 대화·탭','이전 터미널 탭'],
  next:['NEXT','다음 대화·탭','다음 터미널 탭'],
  voice:['VOICE','Windows 음성 입력','Windows 음성 입력'],
  capture:['COLLECT','클립보드 담기','클립보드 담기'],
  bundle:['BUNDLE','바구니 묶음 복사','바구니 묶음 복사'],
  undo:['UNDO','마지막 자료 제거','마지막 자료 제거'],
  panel:['PANEL','터미널 패널','터미널 다시 그리기'],
  toggle:['WIDGET','미니앱 최소화·복원','미니앱 최소화·복원'],
  off:['OFF','미니앱 동작 없음','미니앱 동작 없음'],
};
export const defaultBindings = defaults.actions;
export const soloBindings = solo.actions;
export function allowedAction(id:string,only:boolean){
  return Object.hasOwn(actions,id) && (only ? id!=='auto' && id!=='claude' : !!actions[id][2]);
}
export function consoleProfile(saved:string[],only:boolean){
  return {...(only?solo:defaults),actions:normalizeBindings(saved,only)};
}
export function normalizeBindings(saved?:unknown,only=false) {
  return (only?soloBindings:defaultBindings).map((fallback,i)=>{
    const value = Array.isArray(saved)?saved[i]:null;
    return i!==3 && typeof value==='string' && allowedAction(value,only)?value:fallback;
  });
}
export function consoleSignal(i:number) {
  if(i===3)return 'Home';
  if(i>=24)return 'Ctrl+Shift+F'+(i-11);
  return (i<12?'Ctrl+Alt+':'Ctrl+Alt+Shift+')+'F'+(13+i%12);
}
export function consoleKeys(bindings:string[],only=false){
  return normalizeBindings(bindings,only).slice(0,24).map((a,i)=>{
    const label=i===3?'HOME/FN':actions[a][0];
    return {id:(only?'solo-':'console-')+i, label, glyph:a.startsWith('slot')?a.slice(-1):label.slice(0,2), kind:'keyboard' as const, action:consoleSignal(i), prompt:'', confirm:false,hud:false};
  });
}
