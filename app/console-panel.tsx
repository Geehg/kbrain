import { actions, allowedAction, consoleProfile, consoleSignal } from './console-profile';
import './console.css';

export function ConsoleBinding({index,bindings,onSet,only}:{only:boolean;index:number;bindings:string[];onSet:(index:number,id:string)=>void}){
  const a=bindings[index];
  const name=index===24?'휠 반시계':index===25?'휠 시계':index<3?'휠 옆 버튼 0'+(index+1):'키 '+(index+1);
  return <div className="console-binding">
    <label htmlFor={'console-'+index}>{name} · {consoleSignal(index)}</label>
    <select id={'console-'+index} value={a} onChange={e=>onSet(index,e.target.value)}>
      {Object.entries(actions).filter(([id])=>allowedAction(id,only)).map(([id,[label,c,d]])=><option key={id} value={id}>{label} · {c}{!only && c!==d?' / '+d:''}</option>)}
    </select>
    {index<24&&<dl><dt>Codex</dt><dd>{actions[a][1]}</dd>{!only&&<><dt>Claude Code</dt><dd>{actions[a][2]}</dd></>}</dl>}
  </div>
}

export function ConsolePanel({bindings,onSet,only}:{only:boolean;bindings:string[];onSet:(index:number,id:string)=>void}){
  const download=()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(consoleProfile(bindings,only),null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download=only?'nova-console-codex.json':'nova-console.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
  };
  return <section className="console-panel" aria-label="Windows 미니앱">
    <span>WINDOWS x64 · NOVA CONSOLE 1.2</span>
    {only ? <>
      <h2>Codex 창 하나에 고정</h2>
      <p>미니앱에서 ‘Codex 창 지정’을 누르고 3초 안에 Codex 창을 클릭하세요. SLOT 1–6으로 최근 대화를 열고 휠로 이전·다음 대화나 탭을 오갈 수 있습니다.</p>
    </> : <>
      <h2>Codex와 Claude Code를 한 키패드로</h2>
      <p>미니앱에 이 설정 파일을 넣은 후 Codex 창과 Claude Code 전용 Windows Terminal을 지정하세요.</p>
    </>}
    <div className="console-links"><a href="/nova-console-win-x64.zip" download>Windows 미니앱 받기</a><button type="button" onClick={download}>미니앱 설정 받기</button><a href="/guide#miniapp">처음 연결하기</a></div>
    <ol><li>압축을 풀고 <b>NovaConsole.exe</b>를 실행하세요. 서명되지 않은 휴대용 앱입니다.</li><li>처음 사용한다면 USB로 연결해 <b>프리셋을 기기에 적용</b>하세요. 독립 4키가 BT1–3과 HOME/FN인 최신 AI CONSOLE에서 전환할 때는 기존 신호를 그대로 씁니다.</li><li>{only?'새 미니앱은 Codex 전용으로 시작합니다. 이전에 다른 설정을 넣었거나 키를 변경했다면 ':'두 도구를 함께 사용하려면 '}<b>미니앱 설정 받기</b>로 저장한 JSON을 앱 창에 놓으세요.</li></ol>
    <details><summary>휠 동작 편집 · {actions[bindings[24]][0]} / {actions[bindings[25]][0]}</summary>
      {[24,25].map(i=><ConsoleBinding key={i} only={only} index={i} bindings={bindings} onSet={onSet}/>)}
    </details>
    <small>키와 휠의 변경 사항은 브라우저에 자동 저장됩니다. 실행 중인 미니앱에만 동작이 연결됩니다. 작업 알림과 실물 LED는 미니앱에서 별도로 켭니다.</small>
  </section>
}
