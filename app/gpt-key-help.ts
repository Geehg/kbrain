import { CODEX_BINDINGS, WHEEL_MODES, createPadKey, normalizeWheelMode, type PadMode, type WheelMode } from './codex-preset';
import { actions, consoleSignal, soloBindings } from './console-profile';
import { shortcutFor, type DeckAction } from './deck-actions';
import { physicalSlots, transformLkKineLayout, type PlateId, type Rotation } from './lk-kine-profile';

export const guideModes = { hybrid:'GPT + NUM', codex:'GPT 전체', solo:'Codex 미니앱' };
export type GuideMode = keyof typeof guideModes;
export type GuideLayer = {
  id:string; keys:DeckAction[]; bindings?:string[]; wheel?:WheelMode; useEncoder?:boolean; padMode?:PadMode;
};
export type GuideHardware = {plate:PlateId; rotation:Rotation; mirrored:boolean};
export type GuideEntry = { index:number; label:string; position:string; signal:string; title:string; example:string; caution?:string; group:string };
type Help = [title:string,example:string,caution?:string];

const tips:Record<string,Help> = {
  NEW:['새 대화 시작','작업 주제가 바뀌면 새 대화를 열고 원하는 결과와 제약을 적으세요. 예를 들어 “결제 오류를 재현할 테스트만 작성해 줘”라고 시작합니다.','입력창에 초안이 남아 있다면 먼저 복사해 두세요.'],
  COMMAND:['명령 메뉴 열기','실행할 기능의 위치가 기억나지 않을 때 누르세요. 메뉴에 검색어를 입력하고 결과를 확인한 뒤 원하는 명령을 고릅니다.','메뉴만 열립니다. 터미널 명령은 실행되지 않습니다.'],
  ATTENTION:['내 응답을 기다리는 작업 찾기','여러 작업을 맡겼을 때 누르면 응답이 필요한 다음 대화로 이동합니다. 권한 요청이 있다면 대상과 변경 범위를 읽고 직접 결정하세요.','대기 중인 작업이 없으면 이동하지 않을 수 있습니다. 이 키로 승인되지는 않습니다.'],
  PROJECT:['프로젝트 바꾸기','프로젝트 선택기를 열어 작업할 폴더를 고릅니다. 예를 들어 웹사이트 작업에서 Windows 앱 작업으로 넘어갈 때 쓰세요.','새 요청을 보내기 전에 선택한 프로젝트 이름을 확인하세요.'],
  'SIDE CHAT':['보조 대화 열기','주 작업을 보면서 짧은 질문을 할 때 씁니다. 예를 들어 수정 작업 중 “이 오류 코드가 뜻하는 게 뭐야?”라고 따로 물어보세요.'],
  COPY:['선택한 내용 복사','오류 메시지에서 필요한 줄을 먼저 선택하고 누르세요. 다른 창으로 옮겨 붙여넣을 수 있습니다.','터미널에 초점이 있으면 Ctrl+C가 실행 중인 작업을 중단할 수 있습니다.'],
  PASTE:['클립보드 붙여넣기','Codex 입력창을 클릭하고 복사해 둔 로그나 문장을 넣으세요. 비밀값을 지우고 질문을 덧붙인 뒤 직접 전송하세요.','현재 커서 위치에 들어갑니다. 터미널에 여러 줄을 붙여넣으면 명령이 실행될 수 있습니다.'],
  FIND:['현재 대화에서 찾기','긴 대화에서 예전에 정한 파일명이나 오류 코드를 다시 찾을 때 누르세요. 검색창에 해당 문구를 입력합니다.','프로젝트 파일은 GPT 전체의 FILES로 검색할 수 있습니다.'],
  DICTATE:['음성 받아쓰기 확인','입력창에 커서를 두고 누르세요. 받아쓰기 표시가 뜨면 말한 뒤 인식된 문장을 검토합니다.','Ctrl+Shift+D는 현재 공식 기본 목록에 없습니다. 앱 단축키 설정에서 배정을 확인하세요. Windows 음성 입력을 쓰려면 이 키를 Win+H로 바꿔 USB로 적용할 수 있습니다.'],
  MODEL:['최근 모델 목록 열기','작업에 따라 다른 모델을 선택하고 싶을 때 목록에서 사용할 수 있는 모델을 확인한 뒤 직접 고르세요.','키를 누르는 것만으로 모델이나 추론 수준이 바뀌지 않습니다.'],
  REVIEW:['변경 사항 검토','코드 수정이 끝나면 검토 탭을 열어 변경된 파일과 추가·삭제된 줄을 확인합니다. 수정 요청이 필요하면 해당 부분을 대화에 인용하세요.','검토 화면만 엽니다. AI 리뷰 요청, 커밋, 배포는 실행되지 않습니다.'],
  SIDEBAR:['작업 목록 열기·닫기','이전 대화를 목록에서 찾거나, 코드를 넓게 보고 싶을 때 사이드바를 접으세요. 다시 누르면 원래대로 전환됩니다.'],
  TERMINAL:['터미널 열기·닫기','빌드 결과나 테스트 로그를 확인할 때 프로젝트의 터미널 패널을 여세요. 실행할 명령은 직접 입력합니다.','터미널을 닫아도 실행 중인 프로세스가 끝났다고 볼 수 없습니다.'],
  FILES:['프로젝트 파일 검색','수정하고 싶은 파일 이름의 일부를 입력해 해당 파일을 엽니다. 예를 들어 로그인 화면을 찾을 때 login을 검색하세요.'],
  'FILE TREE':['파일 트리 열기·닫기','파일 이름이 기억나지 않을 때 폴더를 펼쳐 소스와 관련 테스트 파일의 위치를 확인하세요.'],
  PANEL:['하단 패널 열기·닫기','작업 영역 아래 패널을 잠시 숨겨 더 많은 코드를 보고, 다시 눌러 복원하세요.'],
  HELP:['단축키 설정 확인','앱에서 실제로 어떤 키 조합을 사용하는지 확인하세요. 이 가이드의 키 조합과 다르면 앱 또는 키패드 설정을 맞추세요.'],
  CODEX:['지정한 창으로 복귀','미니앱에서 Codex 창을 지정해 두면 브라우저나 메모장을 보다가 이 키로 돌아올 수 있습니다.','처음에는 3초 안에 대상 창을 클릭해야 합니다. 프로그램을 새로 실행하지는 않습니다.'],
  VOICE:['Windows 음성 입력','지정한 Codex 창의 입력란에 커서를 두고 누르세요. Windows 음성 입력 창이 열리면 말하고 결과를 확인합니다.','Windows 마이크 사용 권한을 확인하세요.'],
  COLLECT:['복사한 자료 담기','필요한 내용을 복사한 다음 한 번 누르세요. 자료마다 복사와 담기를 반복하면 미니앱 바구니에 쌓입니다.','미니앱 바구니와 웹 바구니는 서로 독립적입니다.'],
  BUNDLE:['모은 자료를 한 번에 복사','미니앱 바구니의 내용을 텍스트로 묶어 클립보드에 복사합니다. Codex 입력창에서 Ctrl+V로 붙여넣고 검토하세요.','파일은 경로만 포함됩니다. 이미지와 파일은 따로 첨부하세요.'],
  UNDO:['마지막 자료 빼기','잘못 담은 자료 한 건을 미니앱 바구니에서 제거합니다.','코드 변경이나 대화 내용을 되돌리는 키가 아닙니다.'],
  EFFORT:['추론 수준 선택','추론 수준 메뉴를 열고 현재 모델에서 제공하는 설정을 확인한 뒤 직접 선택합니다.'],
  WIDGET:['미니앱 최소화·복원','작업 중 미니앱을 숨겨 두고 필요할 때 다시 불러옵니다. 최소화해도 미니앱은 실행 중입니다.'],
  PREV:['이전 대화·탭으로 이동','직전에 살펴보던 작업과 옆 탭을 오가며 결과를 비교하세요. 앱의 탭 순서를 따릅니다.'],
  NEXT:['다음 대화·탭으로 이동','다음 탭으로 이동해 다른 작업의 진행 상황을 확인하세요. 앱의 탭 순서를 따릅니다.'],
  OFF:['동작 끄기','미니앱이 이 신호에 동작을 배정하지 않습니다. 키 설정에서 다른 동작을 고를 수 있습니다.'],
};

function describe(name:string):Help {
  if (/^(SLOT|RECENT) [1-6]$/.test(name)) {
    const n=name.slice(-1);
    return ['최근 대화 '+n+' 열기','최근 대화 순서에서 '+n+'번째 대화로 바로 이동합니다. 최근에 열었던 작업을 빠르게 다시 볼 때 사용하세요.','순서는 사용하면서 바뀝니다. 특정 프로젝트나 에이전트에 고정된 번호가 아닙니다.'];
  }
  return tips[name==='CHECK'?'ATTENTION':name] ?? ['직접 설정한 동작','키 세부 설정에서 저장한 동작과 실행 조건을 확인하세요.'];
}

// The miniapp's PANEL opens the terminal. The Plate D direct key toggles the bottom panel.
function miniHelp(name:string):Help {
  return describe(name==='PANEL'?'TERMINAL':name);
}

function directHelp(key:DeckAction | undefined,index:number):Help {
  const entry=CODEX_BINDINGS[index];
  if (!key) return describe(entry[0]);
  const chord=shortcutFor(key);
  const known=CODEX_BINDINGS.find(([,shortcut])=>shortcut.toLowerCase()===chord.toLowerCase());
  if(known) return describe(known[0]);
  return ['사용자 지정 동작',chord?'현재 활성 창으로 '+chord+' 입력을 보냅니다. 대상 앱의 단축키 설정을 확인하세요.':'저장한 동작을 사용하려면 키 세부 설정에서 실행 조건을 확인하세요.'];
}

export function guideEntries(mode:GuideMode,hw:GuideHardware,layer?:GuideLayer):GuideEntry[] {
  const current = layer?.id===mode?layer:undefined;
  const {cells}=transformLkKineLayout(hw.plate,hw.mirrored,hw.rotation);
  const bindings=current?.bindings??soloBindings;
  const entries:GuideEntry[]=[];
  function add(index:number,label:string,position:string,signal:string,group:string,[title,example,caution]:Help){
    entries.push({index,label,position,signal,group,title,example,caution});
  }
  for(const {index,protected:locked} of physicalSlots(cells)){
    const key=current?.keys[index];
    if(locked) continue;
    const cell=cells[index];
    const pos=index<3?'휠 옆 '+(index+1)+'번':(cell.row-(hw.rotation===0?2:0))+'행 '+(cell.col-(hw.rotation===270?2:0))+'열';
    const pad=mode==='hybrid'?createPadKey(hw.plate,index,current?.padMode??'numpad'):undefined;
    if(pad){
      add(index,pad.label,pos,pad.action,'숫자패드',[pad.label==='ENTER'?'Enter 입력':'숫자 '+pad.label+' 입력',pad.prompt,'USB로 배열을 적용한 후 메모장에서 먼저 확인하세요.']);
      continue;
    }
    const label=mode==='solo'?actions[bindings[index]][0]:key?.label||CODEX_BINDINGS[index][0];
    const signal=mode==='solo'?consoleSignal(index):key?shortcutFor(key)||key.kind:CODEX_BINDINGS[index][1];
    add(index,label,pos,signal,index<3?'휠 옆 버튼':'메인 키',mode==='solo'?miniHelp(label):directHelp(key,index));
  }
  const wheel=WHEEL_MODES[normalizeWheelMode(current?.wheel,'chats')];
  for(const i of [24,25]){
    const ccw=i===24;
    const pos=ccw?'반시계':'시계';
    if(mode==='solo' && current?.useEncoder!==false){
      const name=actions[bindings[i]][0];
      add(i,'휠 '+pos,'E0 · '+name,consoleSignal(i),'휠',miniHelp(name));
    }else{
      const signal=mode==='solo'?'':ccw?wheel.ccw:wheel.cw;
      const help:Help=!signal?['기기 휠 설정 유지','이 프리셋을 적용해도 기존 휠 설정을 덮어쓰지 않습니다.']:wheel===WHEEL_MODES.chats?describe(ccw?'PREV':'NEXT'):wheel===WHEEL_MODES.pages?[ccw?'이전 페이지':'다음 페이지','긴 문서를 한 화면씩 넘겨 읽을 때 사용하세요.']:[ccw?'글자 작게':'글자 크게','코드와 대화 글자 크기를 조절합니다.'];
      add(i,'휠 '+pos,'E0',signal||'기존 설정','휠',help);
    }
  }
  return entries.sort((a,b)=>a.index-b.index);
}
