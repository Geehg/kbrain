'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import KineScene from './kine-scene';
import { KeyGuideDialog } from './gpt-key-guide';
import ContextBasket from './context-basket';
import { useKeySound } from './use-key-sound';
import ActionEditor from './action-editor';
import { consoleKeys, consoleSignal, defaultBindings, soloBindings, normalizeBindings } from './console-profile';
import { ConsoleBinding, ConsolePanel } from './console-panel';
import { ActionRunner, type ActionRunnerHandle } from './action-runner';
import { actionIssue, assignmentIssue, deviceKeycode, parseShortcut, sanitizeActionSettings, type ActionType, type ActionSettings } from './deck-actions';
import { CODEX_COMMANDS_URL, createCodexKeys, createPadKey, PAD_SLOTS, type PadMode, normalizeWheelMode, WHEEL_MODES, type WheelMode } from './codex-preset';
import { applyDevicePreset } from './apply-device-preset';
import { ProductBrand, ProductLink } from './product-brand';
import {
  isLkKine,
  LK_KINE_BLUETOOTH_STRIP,
  physicalSlots,
  protectedKineAssignments,
  legacyButtonCleanup,
  LK_KINE_PROFILE,
  LK_KINE_WIRELESS_LAYER,
  transformLkKineLayout,
  type MatrixAddress,
  type PlateId,
  type Rotation,
} from './lk-kine-profile';
import {
  qmkKeycodeMatchesDomEvent,
  ViaWebHidClient,
  type LkKineHidApi,
  type LkKineHidDevice,
} from './via-webhid';

type KeyConfig = {
  id: string;
  label: string;
  glyph: string;
  kind: ActionType;
  action: string;
  prompt: string;
  confirm: boolean;
  hud: boolean;
  tone?: 'dark' | 'lime';
  settings?: ActionSettings;
};
type Layer = { id: string; name: string; short: string; keys: KeyConfig[]; bindings?:string[]; useEncoder?:boolean; padMode?:PadMode; wheel?: WheelMode };
type Macro = { id: string; name: string; steps: string[] };
type ConnectionMode = 'usb' | '2.4g' | 'bluetooth';
type HardwareConfig = { plate: PlateId; mirrored: boolean; rotation: Rotation; connectionMode: ConnectionMode };
type ViaProfileRef = { name:string; vendorId:string; productId:string; matrix:{rows:number;cols:number}; auxiliaryKeys:string[]; encoder:string };
type DeckConfig = { version: 1; profile: string; activeLayerId?: string; layers: Layer[]; macros: Macro[]; hardware?: HardwareConfig; via?:ViaProfileRef; updatedAt: string };

const defaultHardware: HardwareConfig = { plate: 'A', mirrored: false, rotation: 90, connectionMode: 'usb' };
const viaProfile:ViaProfileRef = { name:LK_KINE_PROFILE.name, vendorId:LK_KINE_PROFILE.vendorIdHex, productId:LK_KINE_PROFILE.productIdHex, matrix:{...LK_KINE_PROFILE.matrix}, auxiliaryKeys:[...LK_KINE_PROFILE.auxiliaryKeys], encoder:LK_KINE_PROFILE.encoder };

const key = (id: string, label: string, kind: ActionType, action: string, prompt = '', tone?: KeyConfig['tone']): KeyConfig => ({
  id, label, glyph: label.slice(0, 2).toUpperCase(), kind, action, prompt, confirm: ['APPROVE', 'STOP', 'DEPLOY', 'MERGE'].includes(label), hud: kind === 'ai' || kind === 'agent', tone,
});

const protectedBluetoothKeys = (layerId: string) => LK_KINE_BLUETOOTH_STRIP.map((control) =>
  key(`${layerId}-${control.action.toLowerCase()}`, control.label, 'system', control.action, '무선 연결 보호 키'),
);

const enforceProtectedBluetoothKeys = (layer: Layer): Layer => {
  const protectedKeys = protectedBluetoothKeys(layer.id);
  return { ...layer, keys: layer.keys.map((item, index) => index===3 ? homeFnKey : index >= 24 && index <= 26 ? protectedKeys[index - 24] : item) };
};

const homeFnKey = key('protected-home-fn', 'HOME/FN', 'system', 'LT(2,KC_HOME)', 'Bluetooth 및 무선 조합키 보호');
const protectedActions = new Set(['LT(2,KC_HOME)', ...LK_KINE_BLUETOOTH_STRIP.map((control) => control.action)]);
const makeConsoleLayer = (bindings:string[],useEncoder=true,only=false):Layer => ({
  id:only?'solo':'console', name:only?'CODEX ONLY':'AI CONSOLE', short:only?'CX':'WIN', bindings, useEncoder,
  keys:[...consoleKeys(bindings,only).map((item,i)=>i===3?homeFnKey:item),...protectedBluetoothKeys(only?'solo':'console')],
});

const createDefaultConfig = (): DeckConfig => ({
  version: 1,
  profile: 'Codex Only', activeLayerId:'solo',
  hardware: defaultHardware,
  via: viaProfile,
  updatedAt: new Date().toISOString(),
  layers: [
    makeConsoleLayer(soloBindings,true,true),
    { id: 'ai', name: 'AI AGENTS', short: 'AI', keys: [
      key('ai-01','RFP','agent','RFP Analyst','선택한 프로젝트의 RFP를 분석하고 요구사항, 산출물, 위험요소를 정리해줘.'),
      key('ai-02','SCRIPT','agent','Script Analyst','원고의 구조, 메시지, 러닝타임과 개선점을 분석해줘.'),
      key('ai-03','VISUAL','agent','Visual Strategy','콘텐츠에 적합한 비주얼 콘셉트와 레퍼런스 방향을 제안해줘.'),
      homeFnKey,
      key('ai-05','PLAN','agent','Instructional Designer'), key('ai-06','FORMAT','agent','Format Proposal'),
      key('ai-07','QA','agent','Production QA'), key('ai-08','PRODUCER','agent','AI Producer'),
      key('ai-09','ASK','ai','Ask current agent'), key('ai-10','FIX','ai','Fix selected output'),
      key('ai-11','REVIEW','ai','Review current work'), key('ai-12','APPROVE','system','Approve current task','', 'dark'),
      key('ai-13','RUN','system','Run selected workflow'), key('ai-14','STOP','system','Stop active workflow','', 'dark'),
      key('ai-15','RETRY','system','Retry failed step'), key('ai-16','EXPORT','system','Export deliverable'),
      key('ai-17','CODEX','application','Open Codex'), key('ai-18','CLAUDE','application','Open Claude Code'),
      key('ai-19','FIGMA','application','Open Figma'), key('ai-20','ADOBE','application','Open Adobe CC'),
      key('ai-21','VOICE','system','Push to talk'), key('ai-22','FILES','system','Attach files'),
      key('ai-23','CONTEXT','ai','Summarize context'), key('ai-24','SUMMARY','ai','Create handoff summary'),
      ...protectedBluetoothKeys('ai'),
    ]},
    { id: 'codex', name: 'GPT CODEX', short: 'GPT', wheel: 'chats', keys: [...createCodexKeys().map((item,i)=>i===3?homeFnKey:item), ...protectedBluetoothKeys('codex')] },
    { id:'hybrid', name:'GPT + NUM', short:'NUM', wheel:'chats', padMode:'numpad', keys:[...createCodexKeys().map((item,i)=>i===3?homeFnKey:{...item,id:'hybrid-'+i}),...protectedBluetoothKeys('hybrid')] },
    { id: 'dev', name: 'DEVELOP', short: 'DEV', keys: [
      key('dev-01','CODEX','application','Open Codex'), key('dev-02','CLAUDE','application','Open Claude Code'), key('dev-03','GITHUB','application','Open GitHub'), homeFnKey,
      key('dev-05','DEV','macro','Start dev server'), key('dev-06','BUILD','macro','Production build'), key('dev-07','TEST','macro','Run test suite'), key('dev-08','DEPLOY','macro','Deploy site','', 'dark'),
      key('dev-09','ERROR','ai','Analyze error'), key('dev-10','DEBUG','ai','Debug issue'), key('dev-11','REVIEW','ai','Review changes'), key('dev-12','REFACTOR','ai','Refactor selection'),
      key('dev-13','COMMIT','macro','Git commit'), key('dev-14','PUSH','macro','Git push'), key('dev-15','PR','macro','Create pull request'), key('dev-16','MERGE','macro','Merge pull request','', 'dark'),
      key('dev-17','SERVER','system','Server status'), key('dev-18','DOCKER','application','Open Docker'), key('dev-19','NAS','application','Open NAS'), key('dev-20','LOGS','system','Tail logs'),
      key('dev-21','UNDO','keyboard','⌘Z'), key('dev-22','COPY','keyboard','⌘C'), key('dev-23','PASTE','keyboard','⌘V'), key('dev-24','SAVE','keyboard','⌘S'),
      ...protectedBluetoothKeys('dev'),
    ]},
    { id: 'design', name: 'DESIGN', short: 'DES', keys: [
      key('des-01','FIGMA','application','Open Figma'), key('des-02','PS','application','Open Photoshop'), key('des-03','ILLUST','application','Open Illustrator'), homeFnKey,
      key('des-05','IMAGE','ai','Generate image'), key('des-06','VIDEO','ai','Generate video'), key('des-07','UPSCALE','ai','Upscale asset'), key('des-08','CUTOUT','ai','Remove background'),
      key('des-09','PNG','macro','Export PNG'), key('des-10','JPG','macro','Export JPG'), key('des-11','PDF','macro','Export PDF'), key('des-12','MP4','macro','Export MP4'),
      key('des-13','PROJECT','system','Open project'), key('des-14','NAS','application','Open NAS'), key('des-15','REF','system','Open references'), key('des-16','PROMPTS','system','Open prompt library'),
      key('des-17','UNDO','keyboard','⌘Z'), key('des-18','REDO','keyboard','⇧⌘Z'), key('des-19','COPY','keyboard','⌘C'), key('des-20','PASTE','keyboard','⌘V'),
      key('des-21','ZOOM+','keyboard','⌘+'), key('des-22','ZOOM−','keyboard','⌘-'), key('des-23','FIT','keyboard','⇧1'), key('des-24','SAVE','keyboard','⌘S'),
      ...protectedBluetoothKeys('design'),
    ]},
    { id: 'system', name: 'SYSTEM', short: 'SYS', keys: [
      key('sys-01','FINDER','application','Open Finder'), key('sys-02','BROWSER','application','Open Browser'), key('sys-03','CHATGPT','application','Open ChatGPT'), homeFnKey,
      key('sys-05','NAS','application','Open NAS'), key('sys-06','DOWNLOAD','system','Open Downloads'), key('sys-07','CAPTURE','keyboard','⇧⌘4'), key('sys-08','CLIP','system','Clipboard history'),
      key('sys-09','MUSIC','application','Open Music'), key('sys-10','VOL+','keyboard','Volume Up'), key('sys-11','VOL−','keyboard','Volume Down'), key('sys-12','MUTE','keyboard','Mute'),
      key('sys-13','CAL','application','Open Calendar'), key('sys-14','MAIL','application','Open Mail'), key('sys-15','NOTES','application','Open Notes'), key('sys-16','SEARCH','keyboard','⌘Space'),
      key('sys-17','DESKTOP','keyboard','F11'), key('sys-18','LOCK','keyboard','⌃⌘Q'), key('sys-19','MIC','system','Toggle microphone'), key('sys-20','FOCUS','system','Toggle Focus'),
      key('sys-21','AI','system','Switch to AI layer'), key('sys-22','DEV','system','Switch to Develop layer'), key('sys-23','DESIGN','system','Switch to Design layer'), key('sys-24','SLEEP','system','Sleep display','', 'dark'),
      ...protectedBluetoothKeys('system'),
    ]},
    makeConsoleLayer(defaultBindings),
  ],
  macros: [
    { id:'macro-dev', name:'Start dev server', steps:['프로젝트 폴더 열기','Terminal 실행','npm run dev','HUD 알림 표시'] },
    { id:'macro-build', name:'Production build', steps:['변경사항 저장','npm run build','결과 요약','HUD 알림 표시'] },
    { id:'macro-export', name:'Export deliverable', steps:['현재 산출물 검사','내보내기 실행','NAS 폴더 열기'] },
  ],
});

const normalizeConfig = (candidate: DeckConfig): DeckConfig => {
  const defaults = createDefaultConfig();
  const plate = candidate.hardware?.plate && Object.hasOwn(PAD_SLOTS,candidate.hardware.plate) ? candidate.hardware.plate : defaultHardware.plate;
  return {
    ...candidate,
    profile: typeof candidate.profile==='string'?candidate.profile:defaults.profile,
    hardware: {
      plate,
      mirrored:typeof candidate.hardware?.mirrored==='boolean'?candidate.hardware.mirrored:false,
      rotation:[0,90,180,270].includes(candidate.hardware?.rotation??-1)?candidate.hardware!.rotation:defaultHardware.rotation,
      connectionMode:['usb','2.4g','bluetooth'].includes(candidate.hardware?.connectionMode??'')?candidate.hardware!.connectionMode:'usb',
    },
    via: viaProfile,
    layers: defaults.layers.map((defaultLayer) => {
      const saved = candidate.layers.find((layer) => layer.id === defaultLayer.id);
      if (!saved) return defaultLayer;
      if (defaultLayer.id==='solo') return makeConsoleLayer(normalizeBindings(saved.bindings,true),saved.useEncoder!==false,true);
      if (defaultLayer.id==='console') return makeConsoleLayer(normalizeBindings(saved.bindings),saved.useEncoder!==false);
      return enforceProtectedBluetoothKeys({ ...defaultLayer, padMode:saved.padMode==='digits'?'digits':defaultLayer.padMode, wheel: normalizeWheelMode(saved.wheel, defaultLayer.wheel ?? 'keep'), keys: defaultLayer.keys.map((fallback, index) => {
        const item=saved.keys?.[index];
        if (defaultLayer.id==='hybrid' && PAD_SLOTS[plate].includes(index)) return fallback;
        if(!item||typeof item!=='object') return fallback;
        return {...fallback,id:fallback.id,
          label:typeof item.label==='string'?item.label.slice(0,10):fallback.label,
          glyph:typeof item.glyph==='string'?item.glyph.slice(0,3):fallback.glyph,
          kind:['keyboard','website','application','ai','agent','macro','system'].includes(item.kind)?item.kind:fallback.kind,
          action:typeof item.action==='string'?item.action:fallback.action,
          prompt:typeof item.prompt==='string'?item.prompt:'',
          confirm:typeof item.confirm==='boolean'?item.confirm:true,
          hud:typeof item.hud==='boolean'?item.hud:false,
          tone:item.tone==='dark'||item.tone==='lime'?item.tone:undefined,
          settings:sanitizeActionSettings(item.settings),
        };
      }) });
    }),
  };
};

const profilePresets = [
  { name: 'Codex Only', layerId: 'solo', description: 'Windows 미니앱 · Codex 창 고정' },
  { name: 'Content Studio', layerId: 'ai', description: 'AI 제작·검토 워크플로' },
  { name: 'GPT Codex', layerId: 'codex', description: 'Windows 공식 단축키 · 최근 작업 6개 · 휠' },
  { name: 'GPT + Num', layerId: 'hybrid', description: 'GPT 단축키와 숫자패드 11키' },
  { name: 'AI Console', layerId: 'console', description: 'Windows 미니앱 · Codex와 Claude Code' },
  { name: 'Development Hub', layerId: 'dev', description: 'Codex·Claude·Git 작업' },
  { name: 'Design Lab', layerId: 'design', description: 'Figma·Adobe·에셋 작업' },
] as const;

const typeLabels: Record<ActionType,string> = { keyboard:'키보드', website:'웹사이트', application:'앱', ai:'AI', agent:'에이전트', macro:'매크로', system:'시스템' };
const actionOptions: Record<ActionType,string[]> = {
  keyboard:['Ctrl+C','Ctrl+V','Ctrl+Z','Ctrl+Shift+Z','Ctrl+S','Win+Shift+S','Win+S','사용자 지정 단축키'],
  website:['Open website'],
  application:['Open Codex','Open Claude Code','Open ChatGPT','Open Figma','Open Photoshop','Open Illustrator','Open Premiere','Open Finder','Open Browser','Open NAS'],
  ai:['Ask current agent','Analyze error','Debug issue','Review current work','Fix selected output','Refactor selection','Generate image','Generate video','Summarize context','Create handoff summary'],
  agent:['AI Producer','RFP Analyst','Instructional Designer','Script Analyst','Format Proposal','Visual Strategy','Storyboard Planner','Production QA'],
  macro:['Start dev server','Production build','Run test suite','Deploy site','Export deliverable','Custom workflow'],
  system:['Copy text','Open website','Clipboard history','Show desktop'],
};

const defaultInputMatrix: Record<string, MatrixAddress> = {
  PrintScreen:'0,0', ScrollLock:'1,0', Pause:'2,0', Home:'3,0',
  NumLock:'0,1', NumpadDivide:'1,1', NumpadMultiply:'2,1', NumpadSubtract:'3,1',
  Numpad7:'0,2', Numpad8:'1,3', Numpad9:'2,3', NumpadAdd:'3,3',
  Numpad4:'0,4', Numpad5:'1,4', Numpad6:'2,4',
  Numpad1:'0,6', Numpad2:'1,6', Numpad3:'2,6', NumpadEnter:'3,7',
  Numpad0:'1,8', NumpadDecimal:'2,7',
};

export default function Home() {
  const keySound = useKeySound();
  const [config, setConfig] = useState<DeckConfig>(createDefaultConfig);
  const [activeLayerId, setActiveLayerId] = useState('solo');
  const [selectedKeyId, setSelectedKeyId] = useState('solo-0');
  const [draft, setDraft] = useState<KeyConfig>(() => createDefaultConfig().layers[0].keys[0]);
  const [toast, setToast] = useState('');
  const [showProfiles, setShowProfiles] = useState(false);
  const [guideIndex,setGuideIndex] = useState<number|null>(null);
  const [showDevice, setShowDevice] = useState(false);
  const [deviceState, setDeviceState] = useState<'idle'|'requesting'|'connected'|'unsupported'|'error'>('idle');
  const [deviceInfo, setDeviceInfo] = useState<{name:string;vid:string;pid:string;protocol:string}|null>(null);
  const [keyTestEnabled, setKeyTestEnabled] = useState(false);
  const [matrixPressed, setMatrixPressed] = useState<Set<MatrixAddress>>(() => new Set());
  const [domPressed, setDomPressed] = useState<Set<MatrixAddress>>(() => new Set());
  const [testedKeys, setTestedKeys] = useState<Set<MatrixAddress>>(() => new Set());
  const [testSource, setTestSource] = useState<'matrix'|'keyboard'|'waiting'>('waiting');
  const [applyState, setApplyState] = useState<{status:'idle'|'applying'|'success'|'error';done:number;total:number;message:string}>({status:'idle',done:0,total:0,message:''});
  const actionRunnerRef = useRef<ActionRunnerHandle|null>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const deviceRef = useRef<LkKineHidDevice|null>(null);
  const viaClientRef = useRef<ViaWebHidClient|null>(null);

  useEffect(() => {
    const hid = (navigator as Navigator & { hid?: LkKineHidApi }).hid;
    const disconnect = (event: Event & { device: LkKineHidDevice }) => {
      if (event.device !== deviceRef.current) return;
      deviceRef.current = null; viaClientRef.current = null;
      setDeviceState('idle'); setDeviceInfo(null); setKeyTestEnabled(false);
      setMatrixPressed(new Set()); setDomPressed(new Set());
      setApplyState({ status:'idle', done:0, total:0, message:'USB 연결이 해제되었습니다' });
    };
    hid?.addEventListener?.('disconnect', disconnect);
    return () => hid?.removeEventListener?.('disconnect', disconnect);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const saved = localStorage.getItem('kbrain-command-deck-v1');
      const route = new URLSearchParams(window.location.search).get('preset');
      const requested = route==='gpt-num'?'hybrid':route==='codex-only'?'solo':null;
      if (!saved && !requested) return;
      try {
        const next = saved ? normalizeConfig(JSON.parse(saved) as DeckConfig) : createDefaultConfig();
        const presetLayerId = requested ?? next.activeLayerId ?? profilePresets.find((preset) => preset.name === next.profile)?.layerId ?? next.layers[0]?.id;
        const restoredLayer = next.layers.find((layer) => layer.id === presetLayerId) ?? next.layers[0];
        const first = restoredLayer?.keys[0];
        const loaded = requested ? {...next,activeLayerId:restoredLayer.id,profile:profilePresets.find(p=>p.layerId===requested)!.name} : next;
        setConfig(loaded);
        if (first) { setActiveLayerId(restoredLayer.id); setSelectedKeyId(first.id); setDraft(first); }
      } catch { /* keep safe defaults */ }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const hardware = config.hardware ?? defaultHardware;
  const hybrid = activeLayerId==='hybrid';
  const activeLayer = useMemo(() => {
    const layer = config.layers.find(layer => layer.id === activeLayerId) ?? config.layers[0];
    if (!hybrid) return layer;
    // Preserve the editable shortcuts underneath when the user changes plates.
    return {...layer,keys:layer.keys.map((item,i)=>{
      const numeric=createPadKey(hardware.plate,i,layer.padMode??'numpad');
      return numeric ? {...item,...numeric} : item;
    })};
  }, [config,activeLayerId,hybrid,hardware.plate]);
  const layerNumber = String(config.layers.findIndex(layer=>layer.id===activeLayer.id)+1).padStart(2,'0');
  const selectedIndex = activeLayer.keys.findIndex(item => item.id === selectedKeyId);
  const only = activeLayer.id==='solo';
  const consoleMode = only || activeLayer.id==='console';
  const guideMode = only?'solo':hybrid?'hybrid':activeLayer.id==='codex'?'codex':null;
  const bindings = activeLayer.bindings ?? defaultBindings;
  const protectedSelected = selectedIndex===3 || selectedIndex>=24;
  const padKey = hybrid && PAD_SLOTS[hardware.plate].includes(selectedIndex) ? activeLayer.keys[selectedIndex] : undefined;
  const physicalLayout = useMemo(() => transformLkKineLayout(hardware.plate, hardware.mirrored, hardware.rotation), [hardware]);
  const slots = useMemo(()=>physicalSlots(physicalLayout.cells),[physicalLayout.cells]);
  const actionAssignments = useMemo(() => slots.filter(slot=>!slot.protected)
    .map(({matrix,index})=>({key:activeLayer.keys[index],index,matrix})), [slots,activeLayer]);
  const pressedKeys = useMemo(() => new Set<MatrixAddress>([...matrixPressed, ...domPressed]), [matrixPressed, domPressed]);
  const modelKeys = useMemo(() => slots.map(({matrix,index,protected:isProtected})=>{
    const {id,label,glyph}=activeLayer.keys[index];
    return {id,label,glyph,matrix,protected:isProtected};
  }),[slots,activeLayer]);

  useEffect(() => {
    if (!keyTestEnabled || deviceState !== 'connected' || applyState.status === 'applying') return;
    let stopped = false;
    let busy = false;
    let failures = 0;
    const poll = async () => {
      const client = viaClientRef.current;
      if (!client || stopped || busy) return;
      busy = true;
      try {
        const next = await client.getMatrixState();
        if (stopped) return;
        failures = 0;
        setMatrixPressed(next);
        if (next.size) {
          setTestSource('matrix');
          setTestedKeys((current) => new Set([...current, ...next]));
        }
      } catch {
        failures += 1;
        if (failures >= 2 && !stopped) setTestSource('keyboard');
      } finally {
        busy = false;
      }
    };
    void poll();
    const timer = window.setInterval(poll, 90);
    return () => { stopped = true; window.clearInterval(timer); setMatrixPressed(new Set()); };
  }, [keyTestEnabled, deviceState, applyState.status]);

  useEffect(() => {
    if (!keyTestEnabled || guideIndex!==null) return;
    const addressForEvent = (event: KeyboardEvent) => {
      const presetMatch = actionAssignments.find(({key,index}) => {
        const code=deviceKeycode(key,index);
        return code!==null&&qmkKeycodeMatchesDomEvent(code,event);
      });
      return presetMatch?.matrix ?? defaultInputMatrix[event.code];
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code==='NumpadEnter' || (event.code==='Enter' && hybrid && activeLayer.padMode==='digits')) {
        if (!(event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable=true]'))) event.preventDefault();
      }
      const address = addressForEvent(event);
      if (!address) return;
      setTestSource((source) => source === 'matrix' ? source : 'keyboard');
      setDomPressed((current) => new Set([...current, address]));
      setTestedKeys((current) => new Set([...current, address]));
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const address = addressForEvent(event);
      if (!address) return;
      setDomPressed((current) => { const next = new Set(current); next.delete(address); return next; });
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => { window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); };
  }, [keyTestEnabled, actionAssignments, hybrid, guideIndex, activeLayer.padMode]);

  const flash = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 2200); };
  const switchLayer = (id: string) => {
    if (applyState.status==='applying') return;
    const url=new URL(window.location.href);
    if (url.searchParams.has('preset')) {
      url.searchParams.delete('preset');
      window.history.replaceState(window.history.state,'',url);
    }
    setTestedKeys(new Set()); setDomPressed(new Set());
    setApplyState({status:'idle',done:0,total:0,message:''});
    const next = config.layers.find(layer => layer.id === id) ?? config.layers[0];
    setActiveLayerId(next.id); setSelectedKeyId(next.keys[0].id); setDraft(next.keys[0]);
    setConfig(current => {
      const updated = { ...current, profile:profilePresets.find(p=>p.layerId===next.id)?.name??next.name, activeLayerId: next.id };
      localStorage.setItem('kbrain-command-deck-v1', JSON.stringify(updated));
      return updated;
    });
  };
  const saveConsole = (values:string[], encoder=activeLayer.useEncoder) => {
    const layer = makeConsoleLayer(normalizeBindings(values,only),encoder,only);
    const next = {...config, layers:config.layers.map(item=>item.id===layer.id?layer:item),updatedAt:new Date().toISOString()};
    setConfig(next);
    localStorage.setItem('kbrain-command-deck-v1', JSON.stringify(next));
    if (selectedIndex>=0) setDraft(layer.keys[selectedIndex]);
  };
  const updateConsole = (index:number, action:string) => saveConsole(bindings.map((value,i)=>i===index?action:value));
  const updatePadMode = (padMode:PadMode) => {
    const next = {...config, layers:config.layers.map(layer=>layer.id==='hybrid'?{...layer,padMode}:layer),updatedAt:new Date().toISOString()};
    setConfig(next);
    localStorage.setItem('kbrain-command-deck-v1',JSON.stringify(next));
    setApplyState({status:'idle',done:0,total:0,message:'숫자 입력 변경 · USB로 다시 적용하세요'});
    setTestedKeys(new Set()); setDomPressed(new Set());
  };
  const updateWheel = (wheel: WheelMode) => {
    setConfig(current => {
      const next = { ...current, layers: current.layers.map(layer => layer.id === activeLayerId ? { ...layer, wheel } : layer), updatedAt: new Date().toISOString() };
      localStorage.setItem('kbrain-command-deck-v1', JSON.stringify(next));
      return next;
    });
  };
  const selectKey = (item: KeyConfig) => { setSelectedKeyId(item.id); setDraft(item); };
  const stepKey = (delta:number) => {
    const current = slots.findIndex(slot=>slot.index===selectedIndex);
    selectKey(activeLayer.keys[slots[(current+delta+slots.length)%slots.length].index]);
  };
  const clickKey = (item: KeyConfig) => { keySound.play(); selectKey(item); if(window.innerWidth<=1050) document.getElementById('key-inspector')?.scrollIntoView({block:'start',behavior:'smooth'}); };
  const saveDraft = () => {
    if (padKey) return;
    if (protectedSelected || protectedActions.has(draft.action)) { flash('무선 연결 보호 키는 프리셋에서 변경할 수 없습니다'); return; }
    const issue=actionIssue(draft); if(issue) { flash(issue); return; }
    const next: DeckConfig = { ...config, updatedAt:new Date().toISOString(), layers:config.layers.map(layer => layer.id === activeLayerId ? { ...layer, keys:layer.keys.map(item => item.id === draft.id ? draft : item) } : layer) };
    setConfig(next); localStorage.setItem('kbrain-command-deck-v1', JSON.stringify(next)); flash(`${draft.label} 키를 저장했습니다`);
  };
  const resetLayer = () => {
    if (applyState.status==='applying') return;
    const original = createDefaultConfig().layers.find(layer => layer.id === activeLayerId)!;
    const next = { ...config, layers:config.layers.map(layer => layer.id === activeLayerId ? original : layer) };
    setConfig(next); localStorage.setItem('kbrain-command-deck-v1', JSON.stringify(next)); setSelectedKeyId(original.keys[0].id); setDraft(original.keys[0]); flash('현재 레이어를 기본값으로 복원했습니다');
  };
  const exportConfig = () => {
    const layers = config.layers.map(layer=>layer.id!=='hybrid'?layer:{
      ...layer, keys:layer.keys.map((item,index)=>({...item,...createPadKey(hardware.plate,index,layer.padMode??'numpad')})),
    });
    const blob = new Blob([JSON.stringify({ ...config,layers,via:viaProfile,updatedAt:new Date().toISOString() }, null, 2)], { type:'application/json' });
    const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href=url; anchor.download='nova-kine-config.json'; anchor.click(); URL.revokeObjectURL(url); flash('JSON 설정을 내보냈습니다');
  };
  const importConfig = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; if (!file) return;
    if(file.size>1024*1024) { flash('설정 파일은 1MB 이하만 가져올 수 있습니다'); event.target.value=''; return; }
    const reader = new FileReader();
    reader.onload = () => { try { const imported = JSON.parse(String(reader.result)) as DeckConfig; if (imported.version !== 1 || !Array.isArray(imported.layers) || !imported.layers[0]?.keys[0]) throw new Error(); const next=normalizeConfig(imported); const layer=next.layers.find(item=>item.id===next.activeLayerId)??next.layers[0]; const first=layer.keys[0]; setConfig(next); setActiveLayerId(layer.id); setSelectedKeyId(first.id); setDraft(first); localStorage.setItem('kbrain-command-deck-v1', JSON.stringify(next)); flash('설정을 가져왔습니다'); } catch { flash('올바른 Command Deck JSON이 아닙니다'); } };
    reader.readAsText(file); event.target.value='';
  };
  const selectProfile = (name: string, layerId: string) => {
    if (applyState.status==='applying') return;
    switchLayer(layerId);
    setShowProfiles(false);
    flash(`${name} 프리셋을 화면에 불러왔습니다`);
  };
  const updateHardware = (patch: Partial<HardwareConfig>) => {
    if (applyState.status==='applying') return;
    setConfig(prev => {
      const next = { ...prev, hardware:{ ...(prev.hardware??defaultHardware), ...patch }, updatedAt:new Date().toISOString() };
      localStorage.setItem('kbrain-command-deck-v1', JSON.stringify(next));
      return next;
    });
    setSelectedKeyId(activeLayer.keys[0].id); setDraft(activeLayer.keys[0]);
    setTestedKeys(new Set());
  };
  const finishConnection = async (device: LkKineHidDevice) => {
    if (!device.opened) await device.open();
    const client = new ViaWebHidClient(device);
    const protocol = await client.getProtocolVersion();
    if (!isLkKine(device.vendorId,device.productId)) throw new Error('LK-KINE VID/PID와 일치하지 않습니다.');
    deviceRef.current = device;
    viaClientRef.current = client;
    setDeviceInfo({
      name:device.productName||'LK-KINE',
      vid:`0x${device.vendorId.toString(16).padStart(4,'0')}`,
      pid:`0x${device.productId.toString(16).padStart(4,'0')}`,
      protocol:`v${protocol}`,
    });
    setDeviceState('connected');
    setKeyTestEnabled(true);
    setTestSource('waiting');
    flash(`LK-KINE 연결 완료 · VIA protocol ${protocol}`);
  };
  const connectHid = async () => {
    const hid = (navigator as Navigator & { hid?: LkKineHidApi }).hid;
    if (!hid) { setDeviceState('unsupported'); return; }
    setDeviceState('requesting');
    try {
      const [device] = await hid.requestDevice({ filters:[{
        vendorId:LK_KINE_PROFILE.vendorId,
        productId:LK_KINE_PROFILE.productId,
        usagePage:LK_KINE_PROFILE.rawHid.usagePage,
        usage:LK_KINE_PROFILE.rawHid.usage,
      }] });
      if (!device) { setDeviceState('idle'); return; }
      await finishConnection(device);
    } catch (error) {
      const name = error instanceof DOMException ? error.name : '';
      setDeviceState(name==='NotFoundError' ? 'idle' : 'error');
      if (name !== 'NotFoundError') flash(error instanceof Error ? error.message : 'LK-KINE 연결에 실패했습니다');
    }
  };
  const applyPresetToDevice = async () => {
    const conflict = assignmentIssue(actionAssignments);
    if (conflict) { flash(conflict); return; }
    const client = viaClientRef.current;
    if (!client || deviceState !== 'connected') { setShowDevice(true); flash('먼저 USB-C로 LK-KINE을 연결하세요'); return; }
    let layerCount = 0;
    try {
      layerCount = await client.getLayerCount();
    } catch (error) {
      const message = error instanceof Error ? error.message : '장치 레이어 정보를 읽지 못했습니다.';
      setApplyState({status:'error',done:0,total:0,message});
      flash(message);
      return;
    }
    if (layerCount <= LK_KINE_WIRELESS_LAYER) {
      const message = `장치 펌웨어에 보호용 Layer ${LK_KINE_WIRELESS_LAYER}가 없습니다.`;
      setApplyState({status:'error',done:0,total:0,message});
      flash(message);
      return;
    }
    const targetLayer = 0;
    const presetAssignments = actionAssignments.flatMap(({key,index,matrix}) => {
      const keycode=deviceKeycode(key,index);
      return keycode===null?[]:[{layer:targetLayer,address:matrix as MatrixAddress,keycode,label:key.label}];
    });
    const skipped=actionAssignments.filter(({key})=>actionIssue(key));
    // Verify direct pairing and the Fn fallback before releasing the old BT buttons.
    const assignments = [
      ...protectedKineAssignments(),
      ...presetAssignments,
      ...legacyButtonCleanup(layerCount,skipped.map(({matrix})=>matrix)),
    ];
    const wheel = consoleMode && activeLayer.useEncoder!==false ? {label:activeLayer.name,cw:consoleSignal(25),ccw:consoleSignal(24)} : WHEEL_MODES[normalizeWheelMode(activeLayer.wheel)];
    const encoder = wheel.cw ? [
      { layer: targetLayer, clockwise: false, keycode: parseShortcut(wheel.ccw)! },
      { layer: targetLayer, clockwise: true, keycode: parseShortcut(wheel.cw)! },
    ] : [];
    if (!window.confirm(`${config.profile} · ${activeLayer.name}: 설정 완료 ${presetAssignments.length}개를 Layer 0에 기록합니다.\n미설정 ${skipped.length}개는 기존 키코드를 유지합니다(옛 BT 배정 제외)${skipped.length?': '+skipped.map(({key})=>key.label).join(', '):''}.\n휠: ${wheel.label}${encoder.length ? ' · E0 양방향 백업 및 검증' : ''}\n\n${consoleMode?"Windows 미니앱이 실행 중일 때 지정한 창을 제어합니다. 다른 키보드의 동일한 단축키에도 반응합니다.":"단축키는 현재 활성 앱에 전달됩니다. 단축키 외의 액션은 사이트 실행 모드 또는 Windows 실행 파일이 있어야 작동합니다. 기록 성공은 프로그램 실행 성공이 아닙니다."}\n\n독립 4키는 BT1 · BT2 · BT3 · HOME/FN입니다. 휠 옆은 가까운 순서로 ${activeLayer.keys.slice(0,3).map((item)=>actionIssue(item)?"미설정":item.label).join(" · ")}입니다. 기존 휠 옆 BT 고정은 상위 레이어에서도 해제합니다. Fn 조합은 유지합니다. 계속할까요?`)) return;
    setKeyTestEnabled(false);
    setApplyState({status:'applying',done:0,total:assignments.length,message:'현재 키맵을 백업하고 있습니다'});
    try {
      await applyDevicePreset(client, assignments, encoder, (done, total, label) => setApplyState({status:'applying',done,total,message:`${label} 검증 완료`}));
      const total = assignments.length + encoder.length;
      setApplyState({status:'success',done:total,total,message:`키 ${presetAssignments.length}개 + 무선 보호 검증 완료 · ${encoder.length ? '휠 양방향 검증 완료' : '기기 휠 유지'} · 미설정 ${skipped.length}개 유지`});
      flash(consoleMode ? "기록 완료 · Windows 미니앱 설정에서 신호 테스트를 켜세요" : activeLayer.id === 'codex' ? '키코드 기록 완료 · Windows에서 Codex 창을 활성화하고 사용하세요' : '키코드 기록 완료 · 앱·웹 액션은 실행 모드 연결 필요');
    } catch (error) {
      const message = error instanceof Error ? error.message : '프리셋 적용 실패';
      setApplyState({status:'error',done:0,total:assignments.length,message});
      flash(message);
    } finally {
      setKeyTestEnabled(true);
    }
  };
  const checkSync = () => {
    if (!deviceInfo) { setShowDevice(true); flash('먼저 USB 또는 동글 HID 장치를 연결하세요'); return; }
    setKeyTestEnabled(true);
    flash('VIA 연결 확인 완료 · 키 테스트를 시작합니다');
  };

  return (
    <main className="app-shell">
      <ContextBasket testing={keyTestEnabled||guideIndex!==null}/>
      {guideIndex!==null && <KeyGuideDialog layers={config.layers} hardware={hardware} mode={guideMode??'hybrid'} selected={guideIndex} onClose={()=>setGuideIndex(null)}/>}
      {toast && <div className="toast" role="status">✓ {toast}</div>}
      <input ref={importRef} type="file" accept="application/json" hidden onChange={importConfig} />
      <header className="topbar">
        <ProductBrand />
        <nav className="top-actions" aria-label="프로젝트 작업">
            <ProductLink />
            <button type="button" className="gkg-link" aria-haspopup="dialog" onClick={()=>setGuideIndex(guideMode?selectedIndex:0)}>GPT 키 활용 가이드</button>
            <a className="guide-link" href="/guide">사용 가이드</a>
          <button className={`connection-button ${deviceState==='connected'?'connected':''}`} onClick={() => setShowDevice(true)}><i /> {deviceInfo ? deviceInfo.name : '장치 연결'}</button>
          <button className="ghost-button" onClick={() => importRef.current?.click()}>불러오기</button>
          <button className="primary-button" onClick={exportConfig}>설정 내보내기</button>
        </nav>
      </header>

      <section className="workspace">
        <aside className="rail">
          <p className="eyebrow">PROFILE</p>
          <div className="profile-wrap">
            <button className="profile-card" onClick={() => setShowProfiles(value => !value)}>
              <span>NK</span><div><strong>{config.profile}</strong><small>Windows · NOVA KINE</small></div><b>⌄</b>
            </button>
            {showProfiles && <div className="profile-menu">
              {profilePresets.map(preset => <button key={preset.name} className={config.profile === preset.name ? 'active' : ''} onClick={() => selectProfile(preset.name,preset.layerId)}><span><b>{preset.name}</b><small>{preset.description}</small></span><em>{config.profile === preset.name ? '✓' : '→'}</em></button>)}
            </div>}
          </div>
          <p className="eyebrow layer-title">PRESET LAYERS</p>
          {config.layers.map((layer,index) => <button className={`layer-button ${activeLayer.id === layer.id ? 'active' : ''}`} key={layer.id} onClick={() => switchLayer(layer.id)}><span>0{index+1}</span>{layer.name}</button>)}
          <div className="rail-footer"><span>{config.layers.length}개 프리셋 · 적용 대상: 기기 Layer 0</span><button onClick={() => flash('설정은 이 브라우저에 자동 저장됩니다')}>⚙ 환경설정</button></div>
        </aside>

        <section className="canvas-panel">
          <label className="mobile-layer-picker">프리셋<select value={activeLayer.id} onChange={event => switchLayer(event.target.value)}>{config.layers.map(layer => <option key={layer.id} value={layer.id}>{layer.name}</option>)}</select></label>
          <div className="section-heading">
            <div><p className="eyebrow">KEYMAP / LAYER {layerNumber}</p><h1>{activeLayer.name}</h1></div>
            <div className="history-actions"><button aria-label="이전 키" onClick={() => stepKey(-1)}>←</button><button aria-label="다음 키" onClick={() => stepKey(1)}>→</button><button onClick={resetLayer}>초기화</button></div>
          </div>

          {(activeLayer.id==='codex'||hybrid||only) && <nav className="codex-variants" aria-label="GPT 프리셋">
            {([['codex','GPT 전체'],['hybrid','GPT + 숫자패드'],['solo','Codex 미니앱']] as const).map(([id,title])=>
              <button type="button" key={id} aria-pressed={activeLayer.id===id} disabled={applyState.status==='applying'} onClick={()=>switchLayer(id)}>{title}</button>)}
          </nav>}
          {hybrid && <section className="codex-preset-panel hybrid-panel" aria-label="GPT와 숫자패드">
            <div>
              <p className="eyebrow">GPT + NUM · WINDOWS</p>
              <h2>숫자 입력과 GPT 단축키</h2>
              <p>숫자와 Enter는 현재 창에 직접 입력됩니다. 나머지 키와 휠은 GPT CODEX 기본 배열을 따릅니다. 모드를 바꾸면 USB로 다시 적용하세요.</p>
              <label>숫자 입력 방식
                <select value={activeLayer.padMode} disabled={applyState.status==='applying'} onChange={e=>updatePadMode(e.target.value as PadMode)}>
                  <option value="numpad">숫자패드 · Num Lock 켜기</option>
                  <option value="digits">일반 숫자키 · Num Lock 무관</option>
                </select>
              </label>
              <p>{activeLayer.padMode==='digits'?'일반 숫자키와 Enter를 보냅니다.':'Num Lock이 꺼지면 방향키 등으로 동작합니다. 미니앱의 흰색 LED 알림은 꺼 두세요.'}</p>
              {(hardware.plate!=='A'||hardware.mirrored||hardware.rotation!==90)&&<p><b>사진 기준은 Plate A · LEFT · 90°입니다.</b> 현재 배열의 실제 위치는 3D 키 라벨을 확인하세요.</p>}
            </div>
            <div className="pad-block" aria-label="숫자키 선택">
              {PAD_SLOTS[hardware.plate].map(index=>{
                const item=activeLayer.keys[index], matrix=physicalLayout.cells[index].matrix;
                return <button type="button" key={item.id} title={item.action} aria-pressed={selectedIndex===index} className={pressedKeys.has(matrix)?'pressed':''} onClick={()=>clickKey(item)}>{item.label}</button>;
              })}
            </div>
          </section>}
          {activeLayer.id === 'codex' && <section className="codex-preset-panel" aria-label="GPT Codex 실사용 안내">
            <div><p className="eyebrow">WINDOWS DESKTOP · DIRECT KEYS</p><h2>작업 여섯 개. 손끝으로 전환.</h2><p>최근 작업 1–6, 응답 대기 작업, 모델 메뉴와 개발 도구를 실제 단축키로 연결합니다. 기본 구성은 별도 실행 파일·API 키가 필요 없습니다.</p></div>
            <div className="codex-chips"><span>RECENT 1–6</span><span>ATTENTION</span><span>MODEL</span><span>REVIEW / TERMINAL</span><span>BT SAFE ×3</span></div>
            <details><summary>적용 순서와 가능한 범위 확인</summary><ol><li>USB-C 연결 → 이 프리셋의 키·휠 확인 → 「프리셋을 기기에 적용」.</li><li>Windows의 Codex 데스크톱 창을 활성화하고 NEW·COMMAND부터 테스트하세요. 단축키를 바꾼 경우 오른쪽 키 설정도 맞춰야 합니다.</li><li>BT1/2/3으로 Windows에 연결하면 저장한 키 입력을 무선으로 사용합니다. 사이트를 열어둘 필요가 없습니다.</li></ol><p>현재 앱의 Codex 모드용입니다. ChatGPT 웹·Codex CLI·다른 앱의 단축키와는 다릅니다. RECENT는 고정 에이전트가 아닌 최근 작업 순서이며, 휠은 현재 화면에 따라 작업 또는 탭을 전환합니다.</p><p>자동 승인·강제 중단·모델 자동 변경을 기본 키에 넣지 않았습니다. 작업 알림에는 Windows 미니앱이 필요합니다. 버튼 클릭은 설정 선택이며 Codex를 원격 조작하지 않습니다.</p><p>이는 사이트의 추가 프리셋입니다. 적용하면 기기 Layer 0를 교체하며, 화면 프리셋 선택만으로 실제 장치가 전환되지는 않습니다. Home/Fn과 무선용 Layer 2는 보존합니다.</p><a href={CODEX_COMMANDS_URL} target="_blank" rel="noreferrer">공식 Windows 단축키 ↗</a> · <a href="/guide#codex">Codex 활용 가이드 →</a></details>
          </section>}

          {consoleMode ? <>
            <ConsolePanel only={only} bindings={bindings} onSet={updateConsole}/>
            <div className="wheel-settings"><label><input type="checkbox" checked={activeLayer.useEncoder!==false} disabled={applyState.status==='applying'} onChange={e=>saveConsole(bindings,e.target.checked)}/> E0 휠도 기기에 기록</label><small>휠을 지원하지 않는 펌웨어라면 해제하고 다시 적용하세요. 해제하면 기존 휠 신호가 유지됩니다.</small></div>
          </> : <div className="wheel-settings"><label htmlFor="wheel-mode">E0 휠 동작</label><select id="wheel-mode" value={normalizeWheelMode(activeLayer.wheel)} disabled={applyState.status==='applying'} onChange={event => updateWheel(normalizeWheelMode(event.target.value))}>{Object.entries(WHEEL_MODES).map(([id, mode]) => <option key={id} value={id}>{mode.label}</option>)}</select><small>{WHEEL_MODES[normalizeWheelMode(activeLayer.wheel)].cw ? `반시계: ${WHEEL_MODES[normalizeWheelMode(activeLayer.wheel)].ccw} / 시계: ${WHEEL_MODES[normalizeWheelMode(activeLayer.wheel)].cw} · USB 적용 시 지원 확인·읽기 검증` : '휠에는 기록하지 않습니다. 다른 프리셋에서 저장한 휠 동작도 그대로 유지됩니다.'}</small></div>}

          <section className="wheel-buttons" aria-label="휠 옆 버튼 설정">
            <div className="wheel-buttons-head"><b>휠 옆 버튼</b><span>휠에서 가까운 순서 · 버튼을 눌러 편집</span></div>
            <div className="wheel-buttons-row">
              <i aria-hidden="true"/>
              {activeLayer.keys.slice(0,3).map((item,i)=><button key={item.id} type="button" aria-pressed={selectedIndex===i} onClick={()=>clickKey(item)}>
                <small>0{i+1}</small><strong>{item.label}</strong>
              </button>)}
            </div>
            {consoleMode && <div className="wheel-presets">
              {([only?['Codex 전용','codex','attention','new']:['AI 전환','codex','claude','auto'],['자료 수집','capture','undo','bundle'],['작업 확인','attention','review','find']] as const).map(([title,...set])=>
                <button key={title} type="button" aria-pressed={set.every((id,i)=>bindings[i]===id)} onClick={()=>{saveConsole([...set,...bindings.slice(3)]); flash('미니앱 설정을 내려받아 앱 창에 놓으세요');}}>{title}</button>)}
            </div>}
            <p><b>독립 4키</b>　BT1 · BT2 · BT3 · HOME/FN　<span>가로 90° 기준 오른쪽 위부터</span></p>
            <p>BT 키만 짧게 누르면 전환, 3–5초 누르면 페어링됩니다. <b>HOME/FN + BT1 길게 누름은 공장 초기화 조합입니다.</b></p>
          </section>
          <div className="hardware-toolbar" aria-label="물리 배열 설정">
            <div className="hardware-options-scroll" aria-label="배열 및 키 테스트 옵션">
              <div className="hardware-group"><span>PLATE</span>{(['A','B','C','D'] as PlateId[]).map(plate => <button key={plate} className={hardware.plate===plate?'active':''} onClick={() => updateHardware({plate})}>{plate}</button>)}</div>
              <div className="hardware-group"><span>MIRROR</span><button className={!hardware.mirrored?'active':''} onClick={() => updateHardware({mirrored:false})}>LEFT</button><button className={hardware.mirrored?'active':''} onClick={() => updateHardware({mirrored:true})}>RIGHT</button></div>
              <div className="hardware-group"><span>ROTATE</span>{([0,90,180,270] as Rotation[]).map(rotation => <button key={rotation} className={hardware.rotation===rotation?'active':''} onClick={() => updateHardware({rotation})}>{rotation}°</button>)}</div>
            </div>
            <div className="hardware-actions">
              <div className="hardware-group test-group"><span>KEY TEST</span><button className={keyTestEnabled?'active':''} onClick={() => { setKeyTestEnabled(value=>!value); setTestedKeys(new Set()); }}>{keyTestEnabled?'ON':'OFF'}</button><b>{testedKeys.size}/{physicalLayout.cells.length+3}</b></div>
              <button className="apply-device-button" disabled={applyState.status==='applying'} onClick={applyPresetToDevice}>{applyState.status==='applying'?`${applyState.done}/${applyState.total} 적용 중`:'프리셋을 기기에 적용'}</button>
            </div>
          </div>

          <div className="device-view-switch" aria-label="키패드 표시 방식">
            <div className="key-sound-controls"><label title="화면의 키를 클릭할 때 합성 기계식 키음 재생"><input type="checkbox" checked={keySound.enabled} onChange={e => keySound.toggle(e.target.checked)} />키음</label><label className="key-sound-volume">음량<input type="range" aria-label="키음 음량" min="0" max="100" step="5" value={keySound.volume} disabled={!keySound.enabled} onChange={e => keySound.changeVolume(Number(e.target.value))} /><output>{keySound.volume}%</output></label>{keySound.unavailable && <small role="status">브라우저의 소리 재생 권한을 확인하세요</small>}</div>
            <button onClick={()=>document.getElementById('key-inspector')?.scrollIntoView({block:'start',behavior:'smooth'})}>키 세부 설정 ↓</button>{!consoleMode && <button onClick={()=>document.getElementById('action-runner')?.scrollIntoView({block:'center',behavior:'smooth'})}>실행 모드 ↓</button>}
          </div>
          <div className="device-stage"><div>
            <div className="device-label"><span>NOVA KINE · PLATE {hardware.plate}</span><small>{hardware.rotation===90||hardware.rotation===270?'LANDSCAPE':'PORTRAIT'} · {hardware.mirrored?'RIGHT MIRROR':'LEFT STANDARD'} · {physicalLayout.cells.length} KEYS + 3 AUX + E0</small></div>
            <KineScene plate={hardware.plate} mirrored={hardware.mirrored} rotation={hardware.rotation} keys={modelKeys} selectedId={selectedKeyId} pressed={pressedKeys} tested={testedKeys} connected={deviceState==='connected' && hardware.connectionMode==='usb'} onSelect={id => { const item=activeLayer.keys.find(key=>key.id===id); if(item) clickKey(item); }} />
            <div className={`test-readout ${keyTestEnabled?'active':''} ${applyState.status}`}><span><i/>{keyTestEnabled ? pressedKeys.size ? `입력 감지 · ${[...pressedKeys].map(value=>`M[${value}]`).join(' ')}` : testSource==='keyboard' ? '브라우저 키 입력 대기 · VIA Matrix 보안 모드' : '실제 키를 눌러 매트릭스를 확인하세요' : '키 테스트 꺼짐'}</span><b>{applyState.message || (deviceState==='connected' ? `VIA ${deviceInfo?.protocol}` : 'USB-C 연결 필요')}</b></div>
          </div></div>
          {!consoleMode && <ActionRunner key={`${activeLayer.id}-${hardware.plate}-${hardware.mirrored}`} ref={actionRunnerRef} assignments={actionAssignments} testing={guideIndex!==null||keyTestEnabled||applyState.status==='applying'} profile={`${config.profile} / ${activeLayer.name}`}/>}
          <footer className="status-strip"><span><i className={deviceState==='connected'?'live':''} /> {deviceState==='connected'?'LK-KINE VIA 연결됨':'오프라인 설계 모드'}</span><span>{physicalLayout.cells.length} KEYS · BT SAFE ×3 · E0</span><span>Matrix 5×12 · Plate {hardware.plate} · {hardware.rotation}°</span><button onClick={checkSync}>{deviceInfo?'키 테스트':'장치 연결'} ↗</button></footer>
        </section>

        <aside id="key-inspector" className="inspector">
          <p className="eyebrow">SELECTED KEY</p>
          <div className="selected-summary"><span>{draft.glyph}</span><div><strong>{draft.label}</strong><small>{protectedSelected?'WIRELESS SAFE · 변경 잠금':selectedIndex<3?'휠 옆 버튼 0'+(selectedIndex+1):`Key ${String(selectedIndex+1).padStart(2,'0')} · Layer ${layerNumber}`}</small></div></div>
          {guideMode && !protectedSelected && <button type="button" className="gkg-link" aria-haspopup="dialog" onClick={()=>setGuideIndex(selectedIndex)}>이 키 활용법 보기 ↗</button>}
          {padKey ? <div className="codex-key-note"><b>{padKey.action} · 직접 입력</b><p>{padKey.prompt}</p><small>이 11키는 숫자 입력용입니다. GPT 전체로 바꾸면 원래 단축키를 사용할 수 있습니다.</small></div> : protectedSelected ? <div className="protected-key-note"><b>무선 연결 보호 키</b><p>{(draft.action==='LT(2,KC_HOME)'||selectedIndex===3)?'짧게 누르면 Home, 길게 누르면 제조사 Layer 2가 열립니다. 이 키를 보존해야 기존 Home + 1/2/3 페어링 조합을 계속 사용할 수 있습니다.':`${draft.label}는 LK-KINE 펌웨어의 ${draft.action} 키코드를 직접 실행합니다. 짧게 눌러 채널을 전환하고 3-5초 길게 눌러 해당 슬롯을 페어링하세요.`}</p><span>모든 프리셋의 독립 4키에 적용됩니다. BT 전환은 단독으로 사용하세요. HOME/FN과 BT1을 함께 길게 누르면 공장 초기화될 수 있습니다.</span></div> : consoleMode ? <><ConsoleBinding only={only} index={selectedIndex} bindings={bindings} onSet={updateConsole}/><p className="console-tip">변경 사항은 이 브라우저에 자동 저장됩니다. 미니앱 설정 파일을 다시 받아 실행 중인 창에 놓으세요. 키 동작만 바꿀 때는 USB로 다시 기록할 필요가 없습니다.</p></> : <>
            {(activeLayer.id === 'codex'||hybrid) && <div className="codex-key-note"><b>Windows · 활성 창에 키 입력</b><p>{draft.kind === 'keyboard' ? `${draft.settings?.shortcut ?? draft.action} — ${draft.prompt}` : '기본 단축키가 아닌 사용자 지정 액션입니다. 실행 모드의 연결 조건을 확인하세요.'}</p><small>직접 키 입력에는 사이트의 실행 전 확인·HUD 옵션이 개입하지 않습니다. 다른 앱에 포커스가 있으면 그 앱이 입력을 받습니다.</small></div>}
            <div className="field-pair"><div><label htmlFor="label">키 라벨</label><input id="label" value={draft.label} onChange={e => setDraft({...draft,label:e.target.value.toUpperCase().slice(0,10)})} /></div><div><label htmlFor="glyph">아이콘</label><input id="glyph" value={draft.glyph} onChange={e => setDraft({...draft,glyph:e.target.value.slice(0,3)})} /></div></div>
            <label>액션 유형</label>
            <div className="type-grid">{(Object.keys(typeLabels) as ActionType[]).map(kind => <button key={kind} className={draft.kind===kind?'active':''} onClick={() => setDraft({...draft,kind,action:actionOptions[kind][0],settings:{}})}>{typeLabels[kind]}</button>)}</div>
            <label htmlFor="action">실행 액션</label>
            <select id="action" value={draft.action} onChange={e => setDraft({...draft,action:e.target.value,settings:{}})}>{Array.from(new Set([draft.action,...actionOptions[draft.kind]])).map(option => <option key={option}>{option}</option>)}</select>
            {(draft.kind==='ai'||draft.kind==='agent') && <><label htmlFor="prompt">지시문</label><textarea id="prompt" value={draft.prompt} placeholder="에이전트에게 전달할 지시문을 입력하세요" onChange={e => setDraft({...draft,prompt:e.target.value})} /></>}
            <ActionEditor value={draft} index={selectedIndex} onChange={setDraft} onTest={()=>{actionRunnerRef.current?.test(draft);document.getElementById('action-runner')?.scrollIntoView({block:'center',behavior:'smooth'});}}/>
            <div className="toggle-row"><div><strong>실행 전 확인</strong><small>사이트·Windows 파일 실행 시 확인 · 직접 단축키 제외</small></div><button aria-label="실행 전 확인" className={`toggle ${draft.confirm?'on':''}`} onClick={() => setDraft({...draft,confirm:!draft.confirm})}><span /></button></div>
            <div className="toggle-row"><div><strong>Windows 실행 알림</strong><small>실행 요청 전달 결과만 알림 · AI 작업 완료 감지 아님</small></div><button aria-label="Windows 실행 알림" className={`toggle ${draft.hud?'on':''}`} onClick={() => setDraft({...draft,hud:!draft.hud})}><span /></button></div>
            <button className="save-button" onClick={saveDraft}>브라우저에 키 설정 저장</button>
          </>}
        </aside>
      </section>

      {showDevice && <div className="modal-backdrop" role="presentation" onMouseDown={() => setShowDevice(false)}>
        <section className="device-modal" role="dialog" aria-modal="true" aria-labelledby="device-title" onMouseDown={event => event.stopPropagation()}>
          <header><div><p className="eyebrow">DEVICE & SYNC</p><h2 id="device-title">NOVA KINE 연결</h2></div><button aria-label="닫기" onClick={() => setShowDevice(false)}>×</button></header>
          <p className="modal-copy">타이핑용 페어링과 키맵 동기화는 별개입니다. 첨부된 VIA 정의에 따라 <b>LK-KINE · VID {LK_KINE_PROFILE.vendorIdHex} · PID {LK_KINE_PROFILE.productIdHex}</b> 장치만 찾으며, 첫 설정은 USB-C 유선 모드를 권장합니다.</p>
          <div className="via-device-profile"><span>VIA DEVICE</span><b>{LK_KINE_PROFILE.name}</b><code>{LK_KINE_PROFILE.vendorIdHex}:{LK_KINE_PROFILE.productIdHex}</code><em>{LK_KINE_PROFILE.matrix.rows}×{LK_KINE_PROFILE.matrix.cols} MATRIX</em></div>
          <div className="transport-grid">
            {([
              ['usb','USB-C','동기화 권장','케이블 연결 · Wired 모드'],
              ['2.4g','2.4 GHz','입력 + 진단','동글 연결 후 HID 확인'],
              ['bluetooth','Bluetooth','입력 중심','Windows에서 먼저 페어링'],
            ] as [ConnectionMode,string,string,string][]).map(([mode,title,badge,copy]) => <button key={mode} className={hardware.connectionMode===mode?'active':''} onClick={() => updateHardware({connectionMode:mode})}><b>{title}</b><em>{badge}</em><span>{copy}</span></button>)}
          </div>
          <div className={`device-state-card ${deviceState}`}>
            <span className="device-pulse" />
            <div>
              <strong>{deviceState==='connected' ? deviceInfo?.name : deviceState==='requesting' ? '장치를 선택하세요' : deviceState==='unsupported' ? 'WebHID 미지원 브라우저' : deviceState==='error' ? '장치를 열 수 없습니다' : '연결된 설정 장치 없음'}</strong>
              <small>{deviceInfo ? `VID ${deviceInfo.vid.toUpperCase()} · PID ${deviceInfo.pid.toUpperCase()} · VIA ${deviceInfo.protocol}` : 'Chrome 또는 Edge에서 USB-C 연결 후 장치 찾기를 누르세요.'}</small>
            </div>
            <button onClick={connectHid} disabled={deviceState==='requesting'}>{deviceState==='requesting'?'대기 중':'장치 찾기'}</button>
          </div>
          <ol className="sync-steps">
            <li className={deviceInfo?'done':'active'}><b>01</b><div><strong>OS 연결</strong><small>USB-C, 2.4G 동글 또는 Bluetooth 페어링</small></div></li>
            <li className={deviceInfo?'done':''}><b>02</b><div><strong>Raw HID 확인</strong><small>Usage 0xFF60 · 0x61 응답 검증</small></div></li>
            <li className={deviceInfo?'active':''}><b>03</b><div><strong>키 테스트</strong><small>실제 키를 눌러 화면의 M[row,col] 확인</small></div></li>
          </ol>
          <aside className="protocol-note"><strong>안전 적용 방식</strong><p>프리셋은 기본 Layer 0에만 기록합니다. 적용 전 현재 키맵을 백업하고, 독립 4키와 제조사 Layer 2 조합을 먼저 검증합니다. 휠 옆의 이전 BT 고정값만 상위 레이어에서 해제합니다. 기록 실패 시 기존 키맵 복원을 시도합니다.</p></aside>
          <footer><span>{deviceInfo?`VIA ${deviceInfo.protocol} · Key Test ready`:'Configuration stays local'}</span><button onClick={() => { setShowDevice(false); checkSync(); }} disabled={!deviceInfo}>키 테스트 시작</button></footer>
        </section>
      </div>}

    </main>
  );
}
