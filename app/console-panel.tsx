import { actions, consoleSignal } from './console-profile';
import './console.css';

export function ConsoleBinding({index,bindings,onSet}:{index:number;bindings:string[];onSet:(index:number,id:string)=>void}){
  const a=bindings[index];
  const name=index===24?'휠 반시계':index===25?'휠 시계':index<3?'휠 옆 버튼 0'+(index+1):'키 '+(index+1);
  return <div className="console-binding">
    <label htmlFor={'console-'+index}>{name} · {consoleSignal(index)}</label>
    <select id={'console-'+index} value={a} onChange={e=>onSet(index,e.target.value)}>
      {Object.entries(actions).map(([id,[label,c,d]])=><option key={id} value={id}>{label} · {c}{c!==d?' / '+d:''}</option>)}
    </select>
    {index<24&&<dl><dt>Codex</dt><dd>{actions[a][1]}</dd><dt>Claude Code</dt><dd>{actions[a][2]}</dd></dl>}
  </div>
}

export function ConsolePanel({bindings,onSet}:{bindings:string[];onSet:(index:number,id:string)=>void}){
  const download=()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,actions:bindings},null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='nova-console.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
  };
  return <section className="console-panel" aria-label="Windows 미니앱">
    <span>WINDOWS x64 · NOVA KINE</span>
    <h2>Codex와 Claude Code를 한 키패드로</h2>
    <p>앱을 열고 두 창을 지정하세요. SLOT 1–6은 Codex의 최근 대화 또는 Windows Terminal 탭으로 이동합니다.</p>
    <div className="console-links"><a href="/nova-console-win-x64.zip" download>Windows 미니앱 받기</a><button type="button" onClick={download}>미니앱 설정 받기</button><a href="/guide#miniapp">처음 연결하기</a></div>
    <ol><li>압축을 풀고 <b>NovaConsole.exe</b>를 실행하세요. 서명되지 않은 휴대용 앱입니다.</li><li>구버전 사용자도 USB 연결 후 아래 <b>프리셋을 기기에 적용</b>하세요. 이후 Bluetooth로도 사용할 수 있습니다.</li><li>키를 바꾸면 <b>미니앱 설정 받기</b>로 저장한 JSON을 앱 창에 놓으세요. 기본값은 이미 들어 있습니다.</li></ol>
    <details><summary>휠 동작 편집 · {actions[bindings[24]][0]} / {actions[bindings[25]][0]}</summary>
      {[24,25].map(i=><ConsoleBinding key={i} index={i} bindings={bindings} onSet={onSet}/>)}
    </details>
    <small>키와 휠의 변경 사항은 브라우저에 자동 저장됩니다. 실행 중인 미니앱에만 동작이 연결됩니다. 기기 LED는 변경하지 않습니다.</small>
  </section>
}
