'use client';

import { useRef, useState } from 'react';
import { CODEX_COMMANDS_URL } from './codex-preset';
import { guideEntries, guideModes, type GuideMode, type GuideHardware, type GuideLayer } from './gpt-key-help';
import './gpt-key-guide.css';

type Props = { layers?: GuideLayer[]; hardware?: GuideHardware; mode?: GuideMode; selected?:number };

const sequences = [
  {title:'숫자가 들어간 요청 작성',steps:['NEW','1','0'],hint:'NEW로 새 대화를 열고 입력칸을 클릭하세요. “후보를 ” 다음에 1과 0을 차례로 눌러 “후보를 10개 제안해 줘”를 완성하세요. Enter를 누르면 바로 전송될 수 있습니다.'},
  {title:'새 프로젝트에서 시작', steps:['PROJECT','NEW'], hint:'프로젝트를 고르고 새 대화를 연 뒤 “먼저 관련 파일을 찾고 수정 계획을 알려줘”라고 요청해 보세요.'},
  {title:'오류 메시지로 질문', steps:['COPY','NEW','PASTE'], hint:'로그에서 오류 문장을 선택해 복사하고, 새 대화의 입력창에 붙여넣으세요. 재현 순서와 기대한 결과도 적어 주세요.'},
  {title:'긴 작업 중 따로 질문', steps:['SIDE CHAT','FIND'], hint:'보조 대화에 짧은 질문을 남기고 주 대화로 돌아오세요. FIND로 원래 작업에서 언급한 파일명을 찾으세요.'},
  {title:'승인 요청과 변경점 확인', steps:['ATTENTION','REVIEW'], hint:'대기 중인 요청을 읽고 직접 결정하세요. 수정이 끝난 뒤 REVIEW로 변경된 줄을 확인하세요.'},
  {title:'미니앱에서 응답 대기 확인', steps:['CHECK','REVIEW'], hint:'CHECK로 응답이 필요한 작업을 찾으세요. 요청을 검토한 뒤 수정이 끝나면 REVIEW로 바뀐 파일을 확인하세요.'},
  {title:'여러 자료로 질문', steps:['COLLECT','BUNDLE','CODEX'], hint:'자료를 하나씩 복사하고 매번 COLLECT를 누르세요. BUNDLE로 묶어 복사한 뒤 CODEX로 복귀해 입력창에 Ctrl+V로 붙여넣으세요.'},
];

export function KeyGuide({layers,hardware={plate:'A',mirrored:false,rotation:90},mode='hybrid',selected=0}:Props){
  const [view,setView]=useState(mode);
  const [index,setIndex]=useState(selected);
  const [query,setQuery]=useState('');
  const layer=layers?.find(l=>l.id===view);
  const items=guideEntries(view,hardware,layer);
  const matches=items.filter(item=>[item.label,item.title,item.signal,item.group,item.example,item.position,item.caution].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const current=matches.find(i=>i.index===index)??matches[0];
  const defaults=guideEntries(view,hardware);
  const flows=sequences.filter(flow=>flow.steps.every(step=>items.some(item=>item.label===step&&defaults.some(d=>d.label===step&&d.title===item.title))));
  const solo=view==='solo';
  const detail=useRef<HTMLDivElement>(null);
  function pick(id:number,scroll=false){
    setIndex(id);
    if(scroll) detail.current?.scrollIntoView({block:'nearest'});
  }
  return <div className="gkg">
    <div className="gkg-tabs" role="group" aria-label="가이드에서 볼 프리셋">
      {(Object.keys(guideModes) as GuideMode[]).map(id=><button type="button" key={id} aria-pressed={id===view} onClick={()=>{setView(id);setIndex(0);setQuery('');}}>{guideModes[id]}</button>)}
    </div>
    <p className="gkg-intro">{solo?'Windows 미니앱을 실행하고 ‘Codex 창 지정’을 눌러 3초 안에 대상 창을 선택하세요. 아래 조합은 미니앱이 받는 신호입니다.':'Windows 데스크톱의 Codex 모드를 열고 해당 창을 선택하세요. 직접 입력은 현재 활성 창에 전달됩니다.'} {view==='hybrid'?'숫자와 Enter는 숫자패드 항목에서 확인하세요.':''}</p>
    <div className="gkg-tools">
      <input type="search" placeholder="키 이름이나 용도 검색" aria-label="키 이름이나 용도 검색" value={query} onChange={e=>setQuery(e.target.value)}/>
      <span>{layer?'저장된 설정':'기본 배열'} · Plate {hardware.plate} · {hardware.mirrored?'RIGHT':'LEFT'} · {hardware.rotation}°</span>
    </div>
    {current ? <>
      <div className="gkg-body">
        <div className="gkg-picks">
          {['휠 옆 버튼','메인 키','휠','숫자패드'].map(group=>{
            const groupItems=matches.filter(item=>item.group===group);
            if(!groupItems.length)return null;
            return <div key={group} className="gkg-group"><strong>{group}{group==='휠 옆 버튼'?' · 가까운 순서':''}</strong><div>
              {groupItems.map(item=><button key={item.index} type="button" title={item.title} aria-pressed={current.index===item.index} onClick={()=>pick(item.index)}>{item.label}</button>)}
            </div></div>;
          })}
        </div>
        <div className="gkg-detail" ref={detail} aria-live="polite" aria-atomic="true">
          <div className="gkg-meta"><b>{current.label}</b><span>{current.position}</span></div>
          <h4>{current.title}</h4>
          <p>{current.example}</p>
          <div className="gkg-chord">{solo?'미니앱 신호':'키 입력'} <kbd>{current.signal}</kbd></div>
          {current.caution&&<p className="gkg-caution">{current.caution}</p>}
        </div>
      </div>
      {!query&&flows.length>0&&<div className="gkg-flows">
        <strong>이렇게 써보세요</strong>
        {flows.map(flow=><details key={flow.title}><summary>{flow.title}</summary>
          <div>{flow.steps.map((label,n)=><span key={label}>{n>0&&' → '}<button type="button" onClick={()=>pick(items.find(item=>item.label===label)!.index,true)}>{label}</button></span>)}</div>
          <p>{flow.hint}</p>
        </details>)}
      </div>}
    </>:<div className="gkg-empty">이 배열에서 찾지 못했습니다. 다른 모드도 확인해 보세요. <button type="button" onClick={()=>setQuery('')}>검색 지우기</button></div>}
    <p className="gkg-foot">위치는 무선 4키를 제외한 메인 키 영역의 왼쪽 위부터 셉니다. 가이드에서 키를 눌러도 명령이 실행되거나 기기 설정이 바뀌지 않습니다. <a href={CODEX_COMMANDS_URL} target="_blank" rel="noreferrer">공식 단축키 확인 ↗</a></p>
  </div>;
}

export function KeyGuideDialog({onClose,...props}:Props & {onClose:()=>void}) {
  const dialog=useRef<HTMLDialogElement>(null);
  return <dialog ref={node=>{dialog.current=node;if(node&&!node.open)node.showModal();}} className="gkg-dialog" aria-labelledby="gkg-title" onClose={onClose} onClick={e=>{if(e.target===dialog.current)dialog.current.close();}}>
    <div>
      <header><div><span>NOVA KINE　/　WINDOWS</span><h2 id="gkg-title">GPT 키 활용 가이드</h2></div>
      <button type="button" aria-label="활용 가이드 닫기" onClick={()=>dialog.current?.close()}>닫기　×</button></header>
      <KeyGuide {...props}/>
    </div>
  </dialog>;
}
