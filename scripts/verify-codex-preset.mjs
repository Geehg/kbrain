import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const cache = new Map();
async function moduleUrl(name) {
  if (cache.has(name)) return cache.get(name);
  let code = ts.transpileModule(await readFile(new URL(`../app/${name}.ts`, import.meta.url), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText;
  for (const [, spec] of [...code.matchAll(/from ['"]([^'"]+)['"]/g)]) {
    const url = ['../windows/solo.json','../windows/default.json'].includes(spec)
      ? 'data:text/javascript;base64,'+Buffer.from('export default '+await readFile(new URL(spec,import.meta.url),'utf8')).toString('base64')
      : await moduleUrl(spec.slice(2));
    code = code.replace(`from '${spec}'`, `from '${url}'`).replace(`from "${spec}"`, `from "${url}"`);
  }
  const url = `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
  cache.set(name, url); return url;
}
const { createCodexKeys, WHEEL_MODES, normalizeWheelMode, createPadKey, PAD_SLOTS } = await import(await moduleUrl('codex-preset'));
const { parseShortcut, deviceKeycode } = await import(await moduleUrl('deck-actions'));
const { transformLkKineLayout, physicalSlots, protectedKineAssignments, legacyButtonCleanup } = await import(await moduleUrl('lk-kine-profile'));
const { applyDevicePreset } = await import(await moduleUrl('apply-device-preset'));
const { ViaWebHidClient, qmkKeycodeMatchesDomEvent } = await import(await moduleUrl('via-webhid'));
const keys = createCodexKeys();
const {guideEntries} = await import(await moduleUrl('gpt-key-help'));
const hw={plate:'A',rotation:90,mirrored:false};
const mixedGuide=guideEntries('hybrid',hw);
assert.deepEqual(mixedGuide.filter(x=>['메인 키','휠 옆 버튼'].includes(x.group)).map(x=>x.label),
  ['NEW','COMMAND','ATTENTION','DICTATE','COPY','PASTE','FIND','PROJECT','SIDE CHAT']);
assert.equal(mixedGuide.find(x=>x.label==='ENTER').position,'4행 3열');
assert.match(guideEntries('solo',hw).find(x=>x.label==='PANEL').title,/터미널/);
assert.match(guideEntries('codex',{...hw,plate:'D'}).find(x=>x.label==='PANEL').title,/하단 패널/);
const remapped=guideEntries('codex',hw,{id:'codex',keys:[{...keys[0],settings:{shortcut:'Ctrl+V'}}]});
assert.match(remapped[0].title,/붙여넣기/);
const {consoleKeys,defaultBindings,actions,normalizeBindings,consoleSignal} = await import(await moduleUrl('console-profile'));
const consoleMap = consoleKeys(defaultBindings);
const {soloBindings,consoleProfile} = await import(await moduleUrl('console-profile'));
const single=consoleKeys(soloBindings,true);
assert.deepEqual(consoleProfile(soloBindings,true), {version:2,target:'codex',actions:soloBindings});
assert.deepEqual(normalizeBindings(['auto','claude'],true),soloBindings);
assert.deepEqual(normalizeBindings(['project','effort']),defaultBindings);
assert.deepEqual(soloBindings.slice(0,4),['codex','attention','new','home']);
assert.deepEqual(soloBindings.slice(-2),['prev','next']);
assert.deepEqual(single.map(k=>k.action),consoleMap.map(k=>k.action));
assert.ok(!soloBindings.some(k=>['auto','claude'].includes(k)));
assert.equal(defaultBindings.length,26);
assert.deepEqual(normalizeBindings(['__proto__','constructor','bad','undo']),defaultBindings);
const signals = new Set();
defaultBindings.forEach((a,i)=>{
  if(i===3) return assert.equal(a,'home');
  assert.ok(Object.hasOwn(actions,a));
  const code = parseShortcut(consoleSignal(i));
  assert.equal(code, ((i>=24?3:i>=12?7:5)<<8) + 104 + i%12);
  signals.add(code);
});
assert.equal(signals.size,25);
assert.equal(keys.length, 24);
assert.equal(normalizeWheelMode('__proto__'), 'keep');
for (const plate of ['A','B','C','D']) for (const mirror of [false,true]) for (const rotation of [0,90,180,270]) {
  const layout = transformLkKineLayout(plate, mirror, rotation);
  for(const mode of ['codex','hybrid','solo']){
    const entries=guideEntries(mode,{plate,mirrored:mirror,rotation});
    assert.equal(entries.length,layout.cells.length+1);
    assert.ok(entries.every(x=>x.signal && x.example && !x.title.includes('직접 설정한') && !x.position.includes('0행') && !x.position.includes('0열')));
  }
  assert.equal(layout.cells[3].matrix, '3,0');
  const slots=physicalSlots(layout.cells);
  assert.deepEqual(slots.filter(s=>s.protected).map(s=>s.matrix),['0,0','1,0','2,0','3,0']);
  assert.equal(slots.length,new Set(slots.map(s=>s.index)).size);
  assert.deepEqual(slots.slice(-3).map(s=>[s.matrix,defaultBindings[s.index]]),[['4,11','codex'],['4,10','claude'],['4,9','auto']]);
  assert.deepEqual(slots.slice(-3).map(s=>[s.matrix,soloBindings[s.index]]),[['4,11','codex'],['4,10','attention'],['4,9','new']]);
  if(rotation===90) assert.deepEqual(layout.cells.slice(0,4).map(s=>[s.col,s.row]),[[7,1],[7,2],[7,3],[7,4]]);
  assert.equal(slots.filter(s=>!s.protected).length,plate==='D'?23:20);
  assert.equal(layout.cells.length, plate === 'D' ? 24 : 21);
  const pad=PAD_SLOTS[plate];
  assert.equal(new Set(pad).size,11);
  assert.ok(pad.every(i=>layout.cells[i]?.section==='plate'));
  const labels=['7','8','9','4','5','6','1','2','3','ENTER','0'];
  const codes=[0x5f,0x60,0x61,0x5c,0x5d,0x5e,0x59,0x5a,0x5b,0x58,0x62];
  for(const [i,label] of labels.entries()){
    const index=pad[i], key=createPadKey(plate,index,'numpad');
    assert.equal(key.label,label);
    assert.equal(deviceKeycode(key,index),codes[i]);
    assert.ok(qmkKeycodeMatchesDomEvent(codes[i],{code:'Numpad'+(i===9?'Enter':label),ctrlKey:false,altKey:false,shiftKey:false,metaKey:false}));
    assert.equal(deviceKeycode(createPadKey(plate,index,'digits'),index),[36,37,38,33,34,35,30,31,32,40,39][i]);
  }
  for(const i of [0,1,2,3,24,25,26]) assert.equal(createPadKey(plate,i,'numpad'),undefined);
  if(plate==='A'&&!mirror&&rotation===90){
    const numeric=pad.map(i=>layout.cells[i]);
    assert.deepEqual(numeric.map(c=>c.matrix),['0,4','0,2','0,1','1,4','1,3','1,1','2,4','2,3','2,1','3,3','3,1']);
    assert.deepEqual(numeric.map(c=>[c.col,c.row,c.width]),[[3,1,1],[4,1,1],[5,1,1],[3,2,1],[4,2,1],[5,2,1],[3,3,1],[4,3,1],[5,3,1],[3,4,2],[5,4,1]]);
    assert.deepEqual(pad.map(i=>keys[i].label),['SIDEBAR','RECENT 4','RECENT 1','TERMINAL','RECENT 5','RECENT 2','FILES','RECENT 6','RECENT 3','REVIEW','MODEL']);
  }
  layout.cells.forEach((cell, index) => assert.notEqual(deviceKeycode(keys[index], index), null));
  layout.cells.forEach((cell,i)=>{if(i!==3) assert.equal(deviceKeycode(consoleMap[i],i),parseShortcut(consoleSignal(i)))});
}
for (const mode of Object.values(WHEEL_MODES)) if (mode.cw) {
  assert.notEqual(parseShortcut(mode.cw), null); assert.notEqual(parseShortcut(mode.ccw), null);
}
// Upgrade an existing preset, preserving unrelated upper-layer assignments.
const memory=new Map();
for(let layer=0;layer<4;layer++)for(let i=0;i<3;i++)memory.set(layer+'/4,'+(9+i),0x7e01+i);
memory.set('1/4,10',0x2c);
const read=(layer,address)=>memory.get(layer+'/'+address)??0;
const writesTo=[];
const sim={getKeycode:read,setKeycode:(layer,address,code)=>{writesTo.push(layer+'/'+address);memory.set(layer+'/'+address,code)}};
const special=physicalSlots(transformLkKineLayout('A',false,90).cells).slice(-3).map(({index,matrix})=>({
  layer:0,address:matrix,keycode:deviceKeycode(consoleMap[index],index),label:defaultBindings[index],
}));
const plan=[...protectedKineAssignments(),...special,...legacyButtonCleanup(4,[])];
assert.equal(new Set(plan.map(k=>k.layer+'/'+k.address)).size,plan.length);
const before=new Map(memory);
await applyDevicePreset(sim,plan,[],()=>{});
for(let i=0;i<3;i++){
  assert.equal(read(0,i+',0'),0x7e01+i);
  assert.equal(read(2,i+',6'),0x7e01+i);
  assert.equal(read(0,'4,'+(11-i)),0x0568+i);
  assert.equal(read(2,'4,'+(9+i)),1);
  assert.ok(writesTo.indexOf('0/'+i+',0')<writesTo.indexOf('0/4,11'));
}
assert.equal(read(0,'3,0'),0x424a);
assert.equal(read(2,'0,4'),0x7e00);
assert.equal(read(2,'1,4'),0x7e04);
assert.equal(read(1,'4,10'),0x2c);
memory.clear();before.forEach((v,k)=>memory.set(k,v));
await assert.rejects(applyDevicePreset({...sim,setKeycode:(l,a,v)=>{
  sim.setKeycode(l,a,v);
  if(l===2&&a==='4,9'&&v===1)throw Error('write failure');
}},plan,[],()=>{}),/복원했습니다/);
for(const {layer,address} of plan)assert.equal(read(layer,address),before.get(layer+'/'+address)??0);
await applyDevicePreset(sim,legacyButtonCleanup(4,['4,10']),[],()=>{});
assert.equal(read(0,'4,10'),0);
assert.equal(read(0,'4,11'),0x7e03);
console.log('PASS: BT strip, protected Fn, wheel buttons, migration and rollback');
const full=physicalSlots(transformLkKineLayout('A',false,90).cells).filter(s=>!s.protected);
const mapFor=hybrid=>full.map(({index,matrix})=>{
  const key=(hybrid && createPadKey('A',index,'numpad'))||keys[index];
  return {layer:0,address:matrix,keycode:deviceKeycode(key,index),label:key.label};
});
const applyMap=hybrid=>applyDevicePreset(sim,[...protectedKineAssignments(),...mapFor(hybrid)],[],()=>{});
await applyMap(false);
const savedFull=new Map(memory);
await applyMap(true);
assert.equal([...memory].filter(([k,v])=>savedFull.get(k)!==v).length,11);
assert.equal(read(0,'3,3'),0x58);
assert.equal(read(0,'3,1'),0x62);
await applyMap(false);
assert.deepEqual(memory,savedFull);
console.log('PASS: GPT + NUM physical positions, keypad and digit modes, full preset round trip');
const assignments = [{ layer:0, address:'0,0', keycode:123, label:'test' }];
const encoder = [{ layer:0, clockwise:false, keycode:456 }];
let keyValue = 10, wheelValue = 20, writes = 0, failRead = true, failVerify = false;
const client = {
  getKeycode: async () => keyValue,
  getEncoderKeycode: async () => { if (failRead) throw Error('unsupported'); return wheelValue; },
  setKeycode: async (layer, address, value) => { writes++; keyValue = value; },
  setEncoderKeycode: async (layer, clockwise, value) => { writes++; wheelValue = value; if (failVerify) { failVerify = false; throw Error('readback failed'); } },
};
await assert.rejects(applyDevicePreset(client, assignments, encoder, () => {}), /변경하지 않았습니다/);
assert.equal(writes, 0);
failRead = false; failVerify = true;
await assert.rejects(applyDevicePreset(client, assignments, encoder, () => {}), /복원했습니다/);
assert.equal(keyValue, 10); assert.equal(wheelValue, 20);
await applyDevicePreset(client, assignments, encoder, () => {});
assert.equal(keyValue, 123); assert.equal(wheelValue, 456);
globalThis.window = globalThis;
const listeners = new Set(), packets = [], values = new Map();
const device = {
  addEventListener: (_, listener) => listeners.add(listener),
  removeEventListener: (_, listener) => listeners.delete(listener),
  sendReport: async (_, data) => {
    const packet = new Uint8Array(data); packets.push([...packet]);
    const address = `${packet[1]}:${packet[3]}`;
    if (packet[0] === 0x15) values.set(address, (packet[4] << 8) | packet[5]);
    if (packet[0] === 0x14) { const value = values.get(address) ?? 42; packet[4] = value >> 8; packet[5] = value & 255; }
    for (const listener of listeners) listener({ data: new DataView(packet.buffer), reportId:0 });
  },
};
const via = new ViaWebHidClient(device);
await via.setEncoderKeycode(0, false, 0x032b);
await via.setEncoderKeycode(0, true, 0x012b);
assert.deepEqual(packets[0].slice(0,6), [0x15,0,0,0,3,0x2b]);
assert.deepEqual(packets[2].slice(0,6), [0x15,0,0,1,1,0x2b]);
assert.equal(await via.getEncoderKeycode(0, false), 0x032b);
assert.equal(await via.getEncoderKeycode(0, true), 0x012b);
console.log('PASS: 32 layouts, Codex keys, wheel modes, unsupported preflight, readback-failure rollback, encoder packet direction and verification. No physical device writes.');
