'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { basketIssue, contextBrief, contextBytes, contextUrl, contextZip, createContextFile, createContextText, loadContextDraft, safeContextFilename, saveContextDraft, type ContextItem } from './context-basket-model';
import './context-basket.css';

const kinds = { text: '텍스트', link: '웹주소', image: '이미지', file: '파일' };
const targets = { chatgpt: ['ChatGPT', 'https://chatgpt.com/'], claude: ['Claude', 'https://claude.ai/'], manual: ['다른 AI · 직접 전달', ''] } as const;
function Preview({ item, large = false }: { item: ContextItem; large?: boolean }) {
  const imageRef = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const element = imageRef.current;
    if (item.kind !== 'image' || !item.blob || !element) return;
    const url = URL.createObjectURL(item.blob); element.src = url;
    return () => { element.removeAttribute('src'); URL.revokeObjectURL(url); };
  }, [item.kind, item.blob]);
  // Local Blob URLs stay in the browser; they must not use a server image optimizer.
  // eslint-disable-next-line @next/next/no-img-element
  if (item.kind === 'image' && item.blob) return <img ref={imageRef} className={large ? 'context-image-large' : ''} alt={item.title} />;
  return <div className={`context-preview context-${item.kind}`}><span>{item.kind === 'link' ? '↗' : item.kind === 'file' ? (item.filename?.split('.').at(-1)?.slice(0, 6).toUpperCase() || 'FILE') : 'Aa'}</span><p>{item.text || item.url || '원본 파일 보관 · 내용은 직접 첨부'}</p></div>;
}
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ContextBasket({ testing }: { testing: boolean }) {
  const [items, setItems] = useState<ContextItem[]>([]), [open, setOpen] = useState(false), [peek, setPeek] = useState(false);
  const [selected, setSelected] = useState(''), [notice, setNotice] = useState(''), [error, setError] = useState('');
  const [draft, setDraft] = useState(''), [instruction, setInstruction] = useState(''), [tab, setTab] = useState<'collect' | 'review'>('collect');
  const [keep, setKeep] = useState(false), [loaded, setLoaded] = useState(false), [storageStatus, setStorageStatus] = useState('');
  const [busy, setBusy] = useState(false), [wheel, setWheel] = useState(false), [target, setTarget] = useState<keyof typeof targets>('chatgpt');
  const [undo, setUndo] = useState<{ item: ContextItem; index: number } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null), picker = useRef<HTMLInputElement>(null);
  const current = useRef(items), busyRef = useRef(false), peekTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedItem = items.find(item => item.id === selected) ?? items[0];
  const included = items.filter(item => item.included), brief = contextBrief(items, instruction);
  const total = items.reduce((n, item) => n + contextBytes(item), 0);
  const updateItems = useCallback((next: ContextItem[]) => { current.current = next; setItems(next); setStorageStatus('보관 중…'); }, []);
  const message = useCallback((text: string) => { setNotice(text); setError(''); }, []);

  useEffect(() => {
    let active = true;
    void loadContextDraft().then(saved => {
      if (!active || !saved) return;
      if (!Array.isArray(saved.items) || basketIssue(saved.items)) throw Error('보관된 자료를 읽지 못했습니다.');
      updateItems(saved.items); setInstruction(saved.instruction); setKeep(true); setStorageStatus('이 브라우저에 보관됨');
    }).catch(() => { if (active) setStorageStatus('브라우저 보관 불가 · 현재 탭에서만 사용'); }).finally(() => { if (active) setLoaded(true); });
    return () => { active = false; if (peekTimer.current) clearTimeout(peekTimer.current); };
  }, [updateItems]);
  useEffect(() => {
    if (!loaded || !keep) return;
    let active = true;
    const timer = setTimeout(() => { void saveContextDraft({ items, instruction }).then(() => { if (active) setStorageStatus('이 브라우저에 보관됨'); }).catch(() => { if (active) setStorageStatus('보관 실패 · 자료 묶음을 내려받아 주세요'); }); }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [items, instruction, keep, loaded]);
  useEffect(() => {
    const el = dialog.current;
    if (open && el && !el.open) el.showModal(); else if (!open && el?.open) el.close();
  }, [open]);
  useEffect(() => {
    if (open) dialog.current?.querySelector('.context-card.selected')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [selected, open]);
  useEffect(() => {
    if (!items.length || (keep && storageStatus === '이 브라우저에 보관됨')) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn);
  }, [items.length, keep, storageStatus]);

  const add = useCallback((added: ContextItem[]) => {
    const next = [...current.current, ...added], issue = basketIssue(next);
    if (issue) throw Error(issue);
    if (!added.length) return;
    updateItems(next); setSelected(added.at(-1)!.id); setTab('collect'); message(`${added.length}개 담았습니다 · 총 ${next.length}개`);
    setPeek(true); if (peekTimer.current) clearTimeout(peekTimer.current);
    peekTimer.current = setTimeout(() => setPeek(false), 4500);
  }, [message, updateItems]);
  const perform = useCallback(async (operation: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError('');
    try { await operation(); } catch (reason) { setError(reason instanceof Error ? reason.message : '담지 못했습니다. 직접 붙여넣기를 이용해 주세요.'); }
    finally { busyRef.current = false; setBusy(false); }
  }, []);
  const addFiles = useCallback((files: File[]) => perform(async () => {
    if (files.length + current.current.length > 30) throw Error('자료는 최대 30개까지 담을 수 있습니다.');
    const converted = await Promise.all(files.map(createContextFile)); add(converted);
  }), [perform, add]);
  const clipboard = useCallback(() => perform(async () => {
    const added: ContextItem[] = [];
    try {
      if (navigator.clipboard?.read) {
        const clips = await navigator.clipboard.read();
        for (const clip of clips) {
          if (clip.types.includes('image/png')) added.push(await createContextFile(new File([await clip.getType('image/png')], `붙여넣기-${Date.now()}.png`, { type: 'image/png' })));
          else if (clip.types.includes('text/plain')) added.push(createContextText(await (await clip.getType('text/plain')).text()));
        }
      } else if (navigator.clipboard?.readText) added.push(createContextText(await navigator.clipboard.readText()));
    } catch { throw Error('클립보드 접근이 허용되지 않았습니다. 바구니의 붙여넣기 영역에서 Ctrl+V를 눌러 주세요.'); }
    if (!added.length) throw Error('클립보드에 텍스트나 PNG 이미지가 없습니다. 직접 붙여넣기 또는 파일 선택을 사용하세요.');
    add(added);
  }), [perform, add]);
  const capture = () => perform(async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) throw Error('화면 캡처를 지원하지 않는 브라우저입니다. OS에서 캡처한 뒤 붙여넣어 주세요.');
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const video = document.createElement('video'); video.srcObject = stream; video.muted = true;
      await video.play();
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 2560 / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.round(video.videoWidth * scale); canvas.height = Math.round(video.videoHeight * scale);
      if (!canvas.width || !canvas.height) throw Error('화면 이미지를 가져오지 못했습니다.');
      canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(Error('이미지를 만들지 못했습니다.')), 'image/png'));
      add([await createContextFile(new File([blob], `화면캡처-${Date.now()}.png`, { type: 'image/png' }))]);
    } catch (reason) { if (reason instanceof DOMException && reason.name === 'NotAllowedError') throw Error('캡처가 취소되었거나 권한이 거부되었습니다. 아무 자료도 담지 않았습니다.'); throw reason; }
    finally { stream?.getTracks().forEach(track => track.stop()); }
  });
  const navigate = useCallback((direction: number) => {
    const list = current.current; if (!list.length) return;
    setSelected(id => list[(Math.max(0, list.findIndex(item => item.id === id)) + direction + list.length) % list.length].id);
  }, []);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (!loaded || testing || event.repeat || event.isComposing || document.hidden) return;
      if (event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable="true"]')) return;
      const chord = event.ctrlKey && event.altKey && event.shiftKey && !event.metaKey;
      if (chord && ['KeyB', 'KeyC'].includes(event.code)) {
        event.preventDefault(); event.stopImmediatePropagation();
        if (event.code === 'KeyB') setOpen(value => !value); else void clipboard();
      } else if (open && wheel && !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey && ['PageUp', 'PageDown'].includes(event.code)) {
        event.preventDefault(); event.stopImmediatePropagation(); navigate(event.code === 'PageUp' ? -1 : 1);
      }
    };
    window.addEventListener('keydown', key, true); return () => window.removeEventListener('keydown', key, true);
  }, [clipboard, loaded, navigate, open, testing, wheel]);

  const patch = (id: string, value: Partial<ContextItem>) => {
    const next = current.current.map(item => item.id === id ? { ...item, ...value } : item), issue = basketIssue(next);
    if (issue) { setError(issue); return; }
    updateItems(next);
  };
  const move = (direction: number) => {
    const next = [...current.current], index = next.findIndex(item => item.id === selectedItem?.id), target = index + direction;
    if (index < 0 || target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]]; updateItems(next); message('자료 순서를 변경했습니다.');
  };
  const exportBundle = () => perform(async () => {
    const selected = current.current.filter(item => item.included);
    if (!selected.length) throw Error('전달할 자료를 하나 이상 선택하세요.');
    const entries = [{ name: '작업요청.txt', bytes: new TextEncoder().encode(contextBrief(selected, instruction)) }];
    for (let i = 0; i < selected.length; i++) if (selected[i].blob) entries.push({ name: `${i + 1}-${safeContextFilename(selected[i].filename || 'attachment')}`, bytes: new Uint8Array(await selected[i].blob!.arrayBuffer()) });
    download(contextZip(entries), 'NOVA-KINE-context.zip'); message('지시문과 포함된 원본을 내려받았습니다. AI 전송은 하지 않았습니다.');
  });
  const persist = async (enabled: boolean) => {
    setKeep(enabled);
    if (enabled) setStorageStatus('보관 중…');
    if (!enabled) {
      try { await saveContextDraft(null); setStorageStatus('브라우저 보관본 삭제 · 현재 탭의 초안은 유지'); }
      catch { setStorageStatus('보관본 삭제 실패 · 브라우저의 사이트 데이터 설정에서 삭제해 주세요.'); }
    }
  };

  return <>
    <div className="context-dock" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); if (event.dataTransfer.files.length) void addFiles(Array.from(event.dataTransfer.files)); }}>
      {peek && !open && <div className="context-peek"><span>바구니에 담겼어요</span><div>{items.slice(-3).map(item => <button key={item.id} onClick={() => { setSelected(item.id); setOpen(true); }}><Preview item={item}/><b>{item.title}</b></button>)}</div></div>}
      {!open && (error || notice) && <p className={error ? 'context-dock-error' : ''} role="status">{error || (peek ? notice : '')}</p>}
      <button className="context-dock-open" aria-label={`컨텍스트 바구니 열기 · ${items.length}개`} disabled={!loaded} onClick={() => setOpen(true)}><span className="context-dock-stack">▤</span><span>컨텍스트 바구니<small>{items.length ? `${included.length}개 선택 · 전송 전 검토` : '자료를 모아 AI에 전달하기'}</small></span><b>{items.length}</b></button>
    </div>
    <dialog ref={dialog} className="context-dialog" role="dialog" aria-modal="true" aria-labelledby="context-title" onCancel={() => setOpen(false)} onClose={() => setOpen(false)}>
      <div className="context-shell">
        <header className="context-header"><div><span>COLLECT → REVIEW → HAND OFF</span><h2 id="context-title">컨텍스트 바구니 <b>{items.length}</b></h2></div><button aria-label="컨텍스트 바구니 닫기" onClick={() => setOpen(false)}>×</button></header>
        <div className="context-privacy"><span>자동 전송 없음</span><label><input type="checkbox" checked={keep} disabled={!loaded} onChange={event => void persist(event.target.checked)}/>이 브라우저에 보관</label><small>{keep ? storageStatus : storageStatus.includes('실패') ? storageStatus : '임시 초안 · 새로고침하거나 탭을 닫으면 사라집니다'}</small></div>
        <nav className="context-tabs" aria-label="바구니 단계"><button aria-current={tab === 'collect' ? 'step' : undefined} onClick={() => setTab('collect')}>01 자료 모으기</button><button aria-current={tab === 'review' ? 'step' : undefined} disabled={!included.length} onClick={() => setTab('review')}>02 전달 준비 <span>{included.length}</span></button></nav>
        <div className="context-status" role="status">{error ? <span className="context-error">{error}</span> : busy ? '자료를 준비하고 있습니다…' : notice || '텍스트·이미지·파일·웹주소를 한곳에 담아 보세요.'}</div>
        <div className="context-body">
          {tab === 'collect' ? <>
            <section className="context-add" aria-label="자료 담기" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); if (event.dataTransfer.files.length) void addFiles(Array.from(event.dataTransfer.files)); else { try { add([createContextText(event.dataTransfer.getData('text/plain'))]); } catch (reason) { setError((reason as Error).message); } } }}>
              <div className="context-add-buttons"><button disabled={busy} onClick={() => void clipboard()}>클립보드 담기</button><button disabled={busy} onClick={() => picker.current?.click()}>이미지·파일 선택</button><button disabled={busy} onClick={capture}>화면 캡처</button></div>
              <input ref={picker} type="file" multiple hidden aria-label="바구니 파일 선택" onChange={event => { void addFiles(Array.from(event.target.files ?? [])); event.target.value = ''; }}/>
              <textarea aria-label="담을 텍스트 또는 웹주소" maxLength={20000} placeholder="텍스트나 웹주소를 붙여넣으세요. 파일을 이곳에 끌어놓아도 됩니다." value={draft} onChange={event => setDraft(event.target.value)} onPaste={event => { const files = Array.from(event.clipboardData.files); if (files.length) { event.preventDefault(); void addFiles(files); } }}/>
              <div className="context-add-footer"><small>웹주소는 링크만 보관하며 본문을 자동 수집하지 않습니다.</small><button className="context-accent" disabled={!draft.trim() || busy} onClick={() => { try { add([createContextText(draft)]); setDraft(''); } catch (reason) { setError((reason as Error).message); } }}>바구니에 담기 ＋</button></div>
            </section>
            {!items.length ? <div className="context-empty"><span>▤</span><h3>좋은 질문은, 모아 둔 자료에서.</h3><p>참고 이미지와 문장, 파일을 담으면<br/>이곳에 썸네일 카드로 쌓입니다.</p></div> : <>
              <div className="context-list-heading"><b>담긴 자료 {items.length}개</b><span>{(total / 1024 / 1024).toFixed(1)} / 50 MB</span>{undo && <button onClick={() => { const next = [...current.current]; next.splice(Math.min(undo.index, next.length), 0, undo.item); const issue = basketIssue(next); if (issue) { setError(issue); return; } updateItems(next); setSelected(undo.item.id); setUndo(null); message('자료를 복원했습니다.'); }}>삭제 취소</button>}</div>
              <div className="context-cards" aria-label="담긴 자료 카드">{items.map((item, index) => <article key={item.id} className={`context-card ${selectedItem?.id === item.id ? 'selected' : ''} ${!item.included ? 'excluded' : ''}`}><button className="context-card-select" aria-label={`자료 ${index + 1} 보기: ${item.title}`} aria-pressed={selectedItem?.id === item.id} onClick={() => setSelected(item.id)}><div className="context-card-visual"><Preview item={item}/></div><small>{String(index + 1).padStart(2, '0')} · {kinds[item.kind]}</small><b>{item.title}</b></button><label><input type="checkbox" checked={item.included} onChange={event => patch(item.id, { included: event.target.checked })}/>전달에 포함</label></article>)}</div>
              {selectedItem && <section className="context-detail" aria-label="선택 자료 상세"><header><b>{kinds[selectedItem.kind]} 상세</b><div><button aria-label="이전 자료 보기" onClick={() => navigate(-1)}>←</button><button aria-label="다음 자료 보기" onClick={() => navigate(1)}>→</button></div></header>
                {selectedItem.kind === 'image' && <Preview item={selectedItem} large/>}
                <label>자료 제목<input value={selectedItem.title} maxLength={120} onChange={event => patch(selectedItem.id, { title: event.target.value })}/></label>
                {selectedItem.kind === 'link' && <><label>출처 주소<input value={selectedItem.url} readOnly/></label><a href={contextUrl(selectedItem.url) ?? undefined} target="_blank" rel="noreferrer">원문을 새 탭에서 열기 ↗</a></>}
                {(selectedItem.kind === 'text' || !!selectedItem.text) && <label>{selectedItem.blob ? '텍스트 미리보기' : '담긴 내용'}<textarea value={selectedItem.text} maxLength={20000} readOnly={!!selectedItem.blob} onChange={event => patch(selectedItem.id, { text: event.target.value })}/></label>}
                {selectedItem.truncated && <small>미리보기는 앞부분만 표시합니다. 내려받는 원본은 그대로 유지됩니다.</small>}
                {selectedItem.blob && !selectedItem.text && selectedItem.kind !== 'image' && <p>파일 원본을 보관했습니다. PDF·문서 본문을 추출하거나 실행하지 않습니다.</p>}
                <label>사용할 범위<input placeholder="예: PDF 2~5쪽, 이미지 오른쪽 영역" value={selectedItem.scope} maxLength={300} onChange={event => patch(selectedItem.id, { scope: event.target.value })}/><small>AI에 전달할 범위 메모입니다. 원본을 자르거나 추출하지 않습니다.</small></label>
                <label>이 자료에 대한 메모<textarea placeholder="AI가 특히 살펴볼 내용을 적어 주세요." value={selectedItem.note} maxLength={2000} onChange={event => patch(selectedItem.id, { note: event.target.value })}/></label>
                <footer><button disabled={items[0]?.id === selectedItem.id} onClick={() => move(-1)}>순서 앞으로</button><button disabled={items.at(-1)?.id === selectedItem.id} onClick={() => move(1)}>순서 뒤로</button>{selectedItem.blob && <button onClick={() => download(selectedItem.blob!, safeContextFilename(selectedItem.filename || selectedItem.title))}>원본 내려받기</button>}<button className="context-delete" onClick={() => { const index = current.current.findIndex(item => item.id === selectedItem.id); setUndo({ item: selectedItem, index }); updateItems(current.current.filter(item => item.id !== selectedItem.id)); message('바구니에서 삭제했습니다. 원본 파일은 변경하지 않았습니다.'); }}>바구니에서 삭제</button></footer>
              </section>}
            </>}
            {!items.length && undo && <button onClick={() => { updateItems([undo.item]); setSelected(undo.item.id); setUndo(null); }}>마지막 삭제 취소</button>}
            <details className="context-help"><summary>키패드로 담기·카드 탐색</summary><p>이 사이트가 활성화된 상태에서만 동작합니다. 키 테스트 중에는 바구니 단축키를 받지 않습니다.</p><p>일반 키 두 개에 <b>Ctrl+Alt+Shift+B</b> (바구니 열기), <b>Ctrl+Alt+Shift+C</b> (클립보드 담기)를 설정할 수 있습니다. HOME/FN·BT 보호 키는 변경하지 마세요.</p><label><input type="checkbox" checked={wheel} onChange={event => setWheel(event.target.checked)}/>바구니가 열린 동안 PageUp / PageDown으로 카드 탐색</label><p>E0 휠을 기존 「문서 · 이전 / 다음 페이지」로 설정해 기기에 적용하면 사용할 수 있습니다. 입력창 편집 중에는 가로채지 않습니다. 다른 앱의 선택 영역을 직접 수집하는 Windows 연동은 아직 포함되지 않습니다.</p><p>파일당 10MB, 전체 50MB, 최대 30개. 브라우저 보관은 이 기기·이 주소에서만 유지되며 사이트 데이터 삭제 시 사라집니다. 중요한 자료는 묶음으로 내려받으세요.</p></details>
          </> : <section className="context-review"><div className="context-review-heading"><span>전송 전에 한 번 더</span><h3>자료 {included.length}개로 무엇을 할까요?</h3><p>복사·내려받기는 전송이 아닙니다. AI 페이지에서 붙여넣고 원본을 첨부한 뒤 직접 보내세요.</p></div><label>AI에게 요청할 작업<textarea placeholder="예: 자료를 비교해 차이점과 개선안을 정리해 줘." value={instruction} maxLength={5000} onChange={event => { setInstruction(event.target.value); setStorageStatus('보관 중…'); }}/></label><div className="context-manifest">{included.map((item, index) => <p key={item.id}><span>{index + 1}. {item.title}</span><small>{item.blob ? '원본 별도 첨부 필요' : item.url ? '링크만 포함' : '텍스트 포함'}</small></p>)}</div><label>전달할 AI<select value={target} onChange={event => setTarget(event.target.value as keyof typeof targets)}>{Object.entries(targets).map(([id, [label]]) => <option key={id} value={id}>{label}</option>)}</select></label><details open><summary>복사될 지시문 · 자료 확인</summary><textarea aria-label="전달할 지시문 미리보기" readOnly value={brief}/></details><div className="context-handoff"><button className="context-accent" disabled={!included.length} onClick={() => void perform(async () => { if (!navigator.clipboard?.writeText) throw Error('복사를 지원하지 않습니다. 위 지시문을 직접 선택해 복사하세요.'); await navigator.clipboard.writeText(brief); message('지시문을 복사했습니다. 이미지·파일은 별도로 첨부하세요.'); })}>① 지시문 복사</button><button disabled={!included.length || busy} onClick={exportBundle}>② 자료 묶음 내려받기 (.zip)</button>{targets[target][1] && <a href={targets[target][1]} target="_blank" rel="noreferrer">③ {targets[target][0]} 열기 ↗</a>}</div><p className="context-attachment-note">묶음에는 지시문과 ‘전달에 포함’한 원본만 들어갑니다. ZIP을 지원하지 않는 AI에서는 압축을 풀어 파일을 첨부하세요. 웹 본문 수집·파일 본문 분석·AI 자동 전송은 하지 않습니다.</p></section>}
        </div>
        <footer className="context-bottom"><span>{included.length}개 선택 / {items.length}개 보관</span><button className="context-accent" disabled={!included.length} onClick={() => setTab(tab === 'collect' ? 'review' : 'collect')}>{tab === 'collect' ? '전달 준비 →' : '← 자료 다시 보기'}</button></footer>
      </div>
    </dialog>
  </>;
}
