import type { Metadata } from 'next';
import Link from 'next/link';
import { HardwareMap, HeroDevice, PairingCoach, PlateExplorer } from './guide-experience';
import { LK_KINE_PROFILE } from '../lk-kine-profile';
import { CODEX_COMMANDS_URL } from '../codex-preset';
import { KeyGuide } from '../gpt-key-guide';
import { ProductBrand, ProductLink } from '../product-brand';
import './guide.css';

export const metadata: Metadata = {
  title: 'NOVA KINE 한국어 사용 가이드 | LUMINKEY',
  description: 'NOVA KINE 연결, VIA 설정, 조합키, 표시등과 펌웨어 업데이트 한국어 가이드',
  openGraph: {
    title: 'NOVA KINE 한국어 사용 가이드',
    description: '연결부터 VIA 키맵 설정과 펌웨어 업데이트까지',
  },
};

const manualUrl = 'https://cdn.shopify.com/s/files/1/0815/1800/2452/files/Nova_Kine_user_guide_77b098bd-6f5b-4df1-812a-a262a244c5c3.pdf?v=1781226519';

const contents = [
  ['device','장치 도면'], ['start','빠른 시작'], ['connect','연결 방법'], ['keys','조합키'],
  ['actions','앱·웹·AI 실행'], ['context','컨텍스트 바구니'], ['miniapp','Windows 미니앱'], ['gpt-keys','GPT 키 활용 가이드'], ['codex','GPT 프리셋 적용'], ['led-notifications','LED·작업 알림'], ['via','VIA 설정'], ['layout','플레이트 배열'], ['firmware','펌웨어'], ['package','구성품'],
];

function Combo({ keys, title, copy }: { keys:string[]; title:string; copy:string }) {
  return <article className="combo-card"><div className="key-combo">{keys.map((item,index)=><span key={item}>{index>0&&<i>+</i>}<kbd>{item}</kbd></span>)}</div><div><strong>{title}</strong><p>{copy}</p></div></article>;
}

export default function GuidePage() {
  return (
    <main className="guide-shell">
      <header className="guide-topbar">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="guide-brand" href="/" aria-label="NOVA KINE 설정 화면"><ProductBrand /></a>
        <nav>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/">Configurator</a>
          <ProductLink />
          <a href="#gpt-keys">GPT 키 활용 가이드</a>
          <a className="active" href="/guide">사용 가이드</a>
        </nav>
        <div className="language-switch" aria-label="언어"><button className="active">KO</button><button disabled title="추후 제공 예정">EN · SOON</button></div>
      </header>

      <section className="guide-hero">
        <div className="hero-copy"><p className="guide-eyebrow">NOVA KINE / USER GUIDE 01</p><h1>처음 연결부터<br/>키맵 설정까지.</h1><p>공식 설명서의 도면과 절차를 기준으로 키 위치, 표시등, 연결 모드를 한국어로 풀어냈습니다. 먼저 USB-C로 설정을 완료한 뒤 Bluetooth 또는 2.4GHz로 전환하세요.</p><div className="hero-actions"><a href="#device">장치 도면 보기</a><a href={manualUrl} target="_blank" rel="noreferrer">공식 PDF ↗</a></div></div>
        <HeroDevice />
      </section>

      <div className="guide-layout">
        <aside className="toc"><p>CONTENTS</p>{contents.map(([id,label],index)=><a key={id} href={`#${id}`}><span>{String(index+1).padStart(2,'0')}</span>{label}</a>)}<div className="toc-note"><b>안전한 설정 순서</b><p>USB-C 연결 → VIA JSON 로드 → 키 테스트 → 키맵 저장 → 무선 전환</p></div></aside>

        <article className="guide-content">
          <section id="device" className="guide-section">
            <div className="section-number">01</div><div className="section-copy"><p className="guide-eyebrow">HARDWARE MAP</p><h2>장치를 한눈에 보기</h2><p>설명서의 기본 숫자패드 도면을 그대로 읽을 수 있게 재구성했습니다. 핵심은 오른쪽 위 <kbd>Home</kbd> 키입니다. 짧게 누르면 Home, 길게 누른 상태에서는 Fn으로 동작합니다.</p><HardwareMap/><aside className="diagram-note"><b>VIA JSON에서 확인한 입력 구조</b><p>메인 플레이트 외에 오른쪽 RF/ST 영역의 보조키 3개는 matrix <code>4,9</code> · <code>4,10</code> · <code>4,11</code>, 롤러는 encoder <code>e0</code>입니다. 가로 90°에서 휠 쪽부터 <code>4,11</code> · <code>4,10</code> · <code>4,9</code> 순서입니다. 프리셋마다 세 버튼의 동작을 편집할 수 있습니다.</p></aside></div>
          </section>

          <section id="start" className="guide-section">
            <div className="section-number">02</div><div className="section-copy"><p className="guide-eyebrow">QUICK START</p><h2>5분 빠른 시작</h2><div className="step-list">
              <div><b>1</b><span><strong>USB-C 케이블 연결</strong><small>원본 데이터 케이블로 컴퓨터와 연결하면 유선 모드로 자동 전환되고 표시등이 빨간색으로 켜집니다.</small></span></div>
              <div><b>2</b><span><strong>NOVA KINE JSON 준비</strong><small>LUMINKEY 자료실에서 기기에 맞는 VIA JSON 파일을 내려받습니다.</small></span></div>
              <div><b>3</b><span><strong>VIA에서 장치 승인</strong><small>Chrome 또는 Edge에서 usevia.app을 열고 장치 연결 권한을 승인합니다.</small></span></div>
              <div><b>4</b><span><strong>Design 탭에서 JSON 로드</strong><small>Settings의 Show Design tab을 켜고 Design에서 기존 정의를 지운 뒤 JSON을 불러옵니다.</small></span></div>
              <div><b>5</b><span><strong>키 테스트 후 설정</strong><small>Key Tester의 Test Matrix를 켜고 모든 키와 롤러가 반응하는지 확인한 뒤 키맵을 수정합니다.</small></span></div>
            </div></div>
          </section>

          <section id="connect" className="guide-section">
            <div className="section-number">03</div><div className="section-copy"><p className="guide-eyebrow">CONNECTION</p><h2>화면을 따라 연결하기</h2><p>연결 방식을 선택하면 눌러야 할 키와 확인해야 할 표시등이 순서대로 강조됩니다. 단계 목록을 직접 눌러 원하는 부분만 다시 볼 수도 있습니다.</p><PairingCoach/><div className="connection-cards">
              <article><span className="mode-dot red"/><b>USB-C 유선</b><em>설정 권장</em><p>케이블을 연결하면 자동으로 유선 모드가 됩니다. 표시등은 빨간색입니다. VIA 설정과 펌웨어 업데이트는 유선 모드에서 진행합니다.</p></article>
              <article><span className="mode-dot blue"/><b>Bluetooth</b><em>보호 슬롯 3개</em><p>케이블을 분리하고 후면 전원을 켭니다. 새 프리셋 적용 후 독립 4키의 <kbd>BT1/2/3</kbd>을 3-5초 눌러 빠른 점멸을 확인하세요. 반응이 없으면 보호된 기본 조합 <kbd>Home(Fn)</kbd> + <kbd>1/2/3</kbd>을 사용합니다.</p></article>
              <article><span className="mode-dot green"/><b>2.4GHz</b><em>동글</em><p>짧게 <kbd>Home(Fn)</kbd> + <kbd>4</kbd>를 눌러 전환하고 동글을 꽂습니다. 재페어링은 3-5초 길게 누른 뒤 빠른 점멸이 시작된 다음 동글을 연결합니다.</p></article>
            </div><aside className="callout"><b>프리셋 적용 후에도 두 경로를 보존합니다</b><p>가로 90°의 오른쪽 열은 위부터, 세로 0°의 위쪽 줄은 왼쪽부터 BT1·BT2·BT3·HOME/FN입니다. BT 키는 제조사 커스텀 키코드 <code>MD_BLE1/2/3</code>를 직접 실행합니다. Home 키의 <code>LT(2,KC_HOME)</code>과 Layer 2의 번호키 조합을 복구하므로, 기본 설명서 방식도 사라지지 않습니다.</p><code>BT1 / BT2 / BT3 · Home(Fn) + 1 / 2 / 3</code><p>채널 전환은 짧게, 새 페어링은 3–5초 누르세요. <b>BT 키를 누를 때 HOME/FN을 함께 누르지 마세요.</b> HOME/FN과 BT1 위치(출고 시 Print)를 함께 길게 누르면 공장 초기화가 될 수 있습니다. 기존 사용자는 USB로 새 프리셋을 다시 적용해야 위치가 바뀝니다.</p></aside></div>
          </section>

          <section id="keys" className="guide-section">
            <div className="section-number">04</div><div className="section-copy"><p className="guide-eyebrow">KEY COMBINATIONS</p><h2>꼭 기억할 조합키</h2><div className="combo-grid">
              <Combo keys={['Home','1 / 2 / 3']} title="Bluetooth 1/2/3" copy="3-5초 길게 눌러 각 Bluetooth 슬롯을 페어링합니다."/>
              <Combo keys={['Home','4']} title="2.4GHz" copy="짧게 누르면 모드 전환, 길게 누르면 동글 재페어링입니다."/>
              <Combo keys={['Home','5']} title="USB 모드" copy="길게 눌러 USB 유선 모드로 전환합니다."/>
              <Combo keys={['Home','Scroll']} title="수동 절전" copy="즉시 수동 절전 모드로 전환합니다."/>
              <Combo keys={['Home','Pause']} title="배터리 확인" copy="2 녹색: 50% 초과 · 1 녹색: 30-49% · 노란색: 30% 미만 · 빨간 점멸: 저전압"/>
              <Combo keys={['Home','Print']} title="공장 초기화" copy="길게 눌러 출고 설정으로 복원합니다. 사용자 키맵은 먼저 백업하세요."/>
            </div><div className="warning"><b>DFU 진입</b><p><kbd>Print</kbd>를 누른 상태에서 USB-C 케이블을 꽂으면 펌웨어 업데이트용 이동식 드라이브가 나타납니다. 일반 사용 중에는 실행하지 마세요.</p></div></div>
          </section>

          <section id="actions" className="guide-section">
            <div className="section-number">05</div><div className="section-copy"><p className="guide-eyebrow">ACTIONS · WINDOWS FIRST</p><h2>이제 실제 액션을 연결하세요</h2>
              <h3>설치 없이 사이트 안에서</h3><p>키를 선택하고 액션 유형을 지정하세요. 「웹사이트」에는 전체 웹주소, 「키보드」에는 Ctrl+Shift+S 같은 Windows 단축키를 입력합니다. 「AI·에이전트」는 사용할 AI 페이지와 지시문, 「시스템 → Copy text」는 복사할 텍스트를 설정합니다. 「저장 전 사이트에서 실행 테스트」로 먼저 확인한 뒤 「브라우저에 키 설정 저장」을 누르세요.</p>
              <p>USB-C로 기기에 적용한 뒤 키 테스트를 OFF, 사이트 실행 모드를 ON으로 전환하세요. 이 탭을 선택한 상태에서 실제 키를 누르면 저장한 액션을 처리합니다. 입력창 편집 중, 키 테스트 중, 다른 탭이나 프로그램에서는 실행하지 않습니다. 다른 키보드에서 같은 F13~F24 조합을 눌러도 반응할 수 있습니다.</p>
              <h3>Photoshop 등 Windows 프로그램 실행</h3><p>앱 유형을 선택하면 기본 실행 파일 이름이 준비됩니다. 「자동 검색」은 Windows 앱 등록 정보와 Program Files·LocalAppData를 먼저 확인합니다. 포터블 앱은 「.exe 파일 선택」으로 이름을 가져올 수 있습니다. 그래도 찾지 못하면 C,D처럼 드라이브를 지정해 전체 검색을 켜세요. 첫 검색은 오래 걸릴 수 있습니다.</p><p>브라우저 보안상 파일 선택 창은 전체 경로를 사이트에 공개하지 않습니다. 정확한 경로를 아는 경우에는 「직접 경로」를 선택하고 탐색기에서 경로를 복사해 붙여넣으세요. 실제 검색은 내려받은 Windows 연동 파일에서만 실행됩니다.</p>
              <div className="step-list"><div><b>1</b><span><strong>세부 설정 저장 → 기기에 적용</strong><small>프로그램 키에는 전용 F13~F24 조합이 기록됩니다. HOME/FN과 BT 보호 키는 유지합니다.</small></span></div><div><b>2</b><span><strong>AutoHotkey v2 한 번 설치</strong><small>사용할 Windows PC마다 공식 배포본을 설치하세요. 생성되는 설정 파일은 관리자 권한이나 자동 시작을 요청하지 않습니다. 회사 PC에서는 설치 정책을 확인하세요.</small></span></div><div><b>3</b><span><strong>Windows 실행 파일 받기 → 검토 → 실행</strong><small>사이트에서 저장한 설정으로 .ahk 파일을 만듭니다. 사이트 실행 모드는 OFF로 두세요. PC에서 이 파일이 실행 중이면 USB·Bluetooth 모두 사용할 수 있습니다.</small></span></div></div>
              <p>단축키는 키패드 자체가 보내므로 AutoHotkey가 필요 없습니다. 앱·웹·지시문·매크로는 .ahk 파일이 처리합니다. 프리셋이나 배열을 바꾸면 기기에 다시 적용하고 파일도 다시 받으세요. 여러 파일을 동시에 실행하지 마세요. 종료는 작업 표시줄의 AutoHotkey 아이콘 → Exit입니다.</p>
              <h3>AI와 매크로의 범위</h3><p>AI 액션은 지시문 복사와 AI 페이지 열기까지입니다. AI 서비스에서 직접 붙여넣고 전송하며, 응답이나 작업 완료 상태를 수집하지 않습니다. API 키나 비밀번호를 설정에 넣지 마세요. 매크로는 텍스트·웹주소·대기 1~16단계를 저장합니다. 사이트에서는 팝업·클립보드 권한 때문에 단계별 버튼으로 실행하고, Windows 파일에서는 순차 자동 실행합니다. Windows의 텍스트 단계는 현재 선택된 앱에 입력되므로 대상 창과 대기 시간을 먼저 확인하세요.</p>
              <aside className="callout"><b>‘기기 적용’과 ‘실행’은 다릅니다</b><p>기기 적용은 키코드 기록·읽기 검증입니다. 미설정 키는 기존 값을 유지하고 제외 개수를 표시합니다. 프로그램 존재 여부와 Windows 파일의 실제 동작은 대상 PC에서 확인해야 합니다. 자동 AI 작업, 임의 터미널 명령, 외부 에이전트 승인·중지 연동은 포함하지 않습니다.</p></aside>
              <div className="resource-row"><a href="https://www.autohotkey.com/" target="_blank" rel="noreferrer">AutoHotkey 공식 사이트 ↗</a><a href="https://developer.mozilla.org/en-US/docs/Web/API/Window/open" target="_blank" rel="noreferrer">브라우저 팝업 제한 ↗</a></div>
            </div>
          </section>

          <section id="context" className="guide-section">
            <div className="section-number">CTX</div><div className="section-copy"><p className="guide-eyebrow">CONTEXT BASKET</p><h2>자료를 눈으로 모으고, 확인한 뒤 전달하기</h2><p>설정 화면 오른쪽 아래의 「컨텍스트 바구니」를 여세요. 텍스트·웹주소를 붙여넣거나 이미지·파일을 끌어놓으면 썸네일 카드가 생깁니다. 화면 캡처는 브라우저가 요청하는 창·탭 공유를 승인한 순간만 촬영하며, 촬영 후 공유를 종료합니다.</p>
            <div className="step-list"><div><b>1</b><span><strong>담고 살펴보기</strong><small>카드를 선택해 이미지 확대, 제목·메모 편집, 순서 변경, 삭제를 할 수 있습니다. ‘전달에 포함’을 끄면 자료는 남기되 전달 묶음에서 제외됩니다.</small></span></div><div><b>2</b><span><strong>필요한 부분을 지정하기</strong><small>‘PDF 2~5쪽’처럼 사용할 범위를 메모하세요. 범위는 안내 문구이며 원본을 자르거나 PDF 본문을 추출하지는 않습니다. 웹주소 역시 링크만 보관합니다.</small></span></div><div><b>3</b><span><strong>전달 전에 검토하기</strong><small>‘전달 준비’에서 요청할 작업과 포함 자료를 확인한 뒤 지시문을 복사하고 자료 묶음을 내려받으세요. 원하는 AI에서 직접 붙여넣고 파일을 첨부하여 보냅니다. 자동 전송은 하지 않습니다.</small></span></div></div>
            <aside className="diagram-note"><b>임시 초안과 브라우저 보관</b><p>기본은 현재 탭의 임시 초안입니다. 새로고침하거나 닫으면 사라집니다. 「이 브라우저에 보관」을 켠 경우에만 이 기기·이 사이트 주소에 저장하며, 끄면 보관본은 삭제되고 현재 초안만 남습니다. 서버 업로드·기기 간 동기화는 하지 않습니다. 파일당 10MB, 전체 50MB, 최대 30개입니다.</p></aside>
            <p>키패드의 일반 키에 <kbd>Ctrl+Alt+Shift+B</kbd>를 지정하면 바구니를 열고, <kbd>Ctrl+Alt+Shift+C</kbd>로 클립보드를 담을 수 있습니다. 이 사이트가 활성화되어 있어야 하며 키 테스트·입력창 편집 중에는 가로채지 않습니다. 바구니 안의 휠 탐색 옵션을 켜고 E0를 「문서 · 이전 / 다음 페이지」로 설정하면 PageUp/Down으로 카드를 선택합니다. HOME/FN·BT 보호 키는 그대로 유지하세요. 다른 앱의 선택 영역을 자동 수집하는 기능은 포함되지 않습니다.</p></div>
          </section>
          <section id="led-notifications" className="guide-section">
            <div className="section-number">LED</div><div className="section-copy"><p className="guide-eyebrow">LIGHTING · EVENT NOTIFICATIONS</p><h2>LED로 작업 상태를 알려줄 수 있나요?</h2>
              <h3>촬영 영상에 맞춘 유선 표시</h3><p>2026년 9월 12일 영상에서는 키 쪽 표시등이 흰색으로 유지되고, 바깥쪽 표시등은 청록 → 초록 → 노랑 → 분홍 → 보라 계열로 순환합니다. 3D의 기본 유선 표현은 이 모습을 재현합니다. 약 2초의 순환과 색·광량은 영상 기준 근사치이며, 기기의 실시간 측정값이 아닙니다. 설명서의 USB 기본 빨강은 별도 예시로 남겨 두었습니다.</p>
              <h3>먼저 화면에서 알림 패턴 시험하기</h3><p>설정 화면의 3D 보기 아래 LED 패널에서 「완료」, 「사용량·오류 중단」, 「질문·승인 대기」를 선택하세요. 「알림 해제」는 USB 연결 상태 표시로 돌아갑니다. 이 버튼은 실제 작업이 완료됐다는 뜻이 아니며 기기 설정을 바꾸지 않습니다.</p>
              <div className="step-list"><div><b>G</b><span><strong>완료 · 초록</strong><small>2.4초마다 부드럽게 점멸합니다.</small></span></div><div><b>R</b><span><strong>사용량·오류 중단 · 빨강</strong><small>초당 2.5회 점멸합니다. 일시적인 요청 제한과 사용량 소진은 서로 다른 원인으로 구분해야 합니다.</small></span></div><div><b>B</b><span><strong>질문·승인 대기 · 파랑</strong><small>초당 2.5회 점멸합니다. 모션 줄이기 또는 점멸 정지에서는 지속 점등합니다.</small></span></div></div>
              <h3>Windows 미니앱에서 Codex 알림 받기</h3>
              <p>설정에서 Codex 작업 알림을 연결한 뒤 세션을 다시 열고 /hooks에서 확인하세요. 진행 중에는 보라색, 권한 요청에는 파란색, 응답이 끝나면 초록색, 중단되면 주황색으로 표시됩니다. 마지막 상태는 15분간 남습니다. 응답 종료만으로 작업 성공 여부를 알 수는 없으며 모든 질문이나 사용량 소진을 감지하지는 않습니다.</p>
              <p>상단 LED 메뉴에서 실물 출력을 선택하세요. 두 옵션 모두 실행할 때마다 꺼져 있습니다. CODEX ONLY는 두 출력을 모두 Codex에 연결합니다. AI CONSOLE에서는 흰색은 Codex, USB RGB는 Claude Code에 연결합니다.</p>
              <aside className="callout"><b>흰색 시험 · 숫자 입력에 주의하세요</b><p>첫 번째 등의 흰색 반응을 확인했습니다. Windows에서는 Num Lock을 1.6초간 반전해 PC 전체 숫자패드와 다른 키보드에도 영향을 줍니다. 숫자를 입력할 때는 끄세요. 비정상 종료 후에는 Num Lock을 확인하세요.</p></aside>
              <p><b>USB RGB 시험 · 실험 기능</b>　설정 사이트와 VIA를 닫고 한 대만 유선 연결하세요. 녹색과 파란색이 차례로 보이는지 확인하세요. 알림은 VIA logo 그룹을 3.2초 바꾼 뒤 원래 설정으로 복원합니다. 복원 중에는 케이블을 유지하세요. Bluetooth에서는 RGB를 쓸 수 없고, 두 번째 등만 독립 제어되는지는 확인되지 않았습니다.</p>
              <div className="resource-row"><a href="https://learn.chatgpt.com/docs/config-file/config-advanced#notifications" target="_blank" rel="noreferrer">OpenAI 공식 알림 문서 ↗</a><a href="https://code.claude.com/docs/en/hooks" target="_blank" rel="noreferrer">Claude Code 훅 ↗</a><a href="https://github.com/qmk/qmk_firmware/blob/master/quantum/via.c" target="_blank" rel="noreferrer">QMK/VIA 조명 통신 ↗</a></div>
            </div>
          </section>

          <section id="miniapp" className="guide-section">
            <div className="section-number">WIN</div>
            <div className="section-copy">
              <p className="guide-eyebrow">NOVA KINE · AI CONSOLE</p>
              <h2>Codex 전용으로 시작하기</h2>
              <p><Link href="/?preset=codex-only">CODEX ONLY 열기 →</Link>　지정한 Windows 창에만 단축키를 보냅니다. 일반 ChatGPT 채팅과 Codex 모드는 자동으로 구별할 수 없으므로 Codex 모드를 열어 두세요.</p>
              <p><a href="/nova-console-win-x64.zip" download>Windows x64 미니앱 받기 ↓</a> · Windows 10 최신판 및 11용 서명되지 않은 휴대용 앱입니다. 압축을 개인 전용 폴더에 풀고 일반 사용자로 NovaConsole.exe를 실행하세요. 사이트는 설정 후 닫아도 됩니다.</p>
              <div className="step-list">
                <div><b>1</b><span><strong>제어할 창 지정</strong><small>Codex 데스크톱에서 Codex 모드를 여세요. 미니앱에서 ‘Codex 창 지정’을 누른 뒤 3초 안에 해당 창을 클릭하세요. 창을 닫거나 미니앱을 재시작하면 다시 지정하세요.</small></span></div>
                <div><b>2</b><span><strong>사이트에서 CODEX ONLY 선택</strong><small>이미 최신 AI CONSOLE을 적용해 오른쪽 4키로 무선을 제어한다면 같은 신호를 쓰므로 이 단계는 건너뛰세요. 처음이라면 기존 설정을 내보내고 USB로 연결한 다음 배열을 확인하고 ‘프리셋을 기기에 적용’을 누르세요. Layer 0에 전용 신호를 기록합니다. HOME/FN과 BT 1–3은 보호됩니다. E0 읽기가 실패하면 휠 기록을 해제하고 다시 시도하세요.</small></span></div>
                <div><b>3</b><span><strong>설정 → 신호 테스트</strong><small>키를 누르고 휠을 돌려 미니앱 상단에 번호와 동작이 뜨는지 확인하세요. 테스트를 끄고 SLOT 1로 전환해 보세요. Bluetooth에서도 같은 신호를 사용합니다. 다른 PC에서는 그 PC에도 미니앱이 필요합니다.</small></span></div>
                <div><b>4</b><span><strong>자주 쓰는 동작 바꾸기</strong><small>사이트에서 키를 클릭하거나 휠 편집을 열어 동작을 고르세요. ‘미니앱 설정 받기’로 저장한 nova-console.json을 미니앱 창에 끌어 놓고 확인하세요. 처음 기본값을 쓸 때는 생략하세요. 설정은 이 PC에 저장되며 실시간 동기화되지 않습니다.</small></span></div>
              </div>
              <h3>휠 옆 세 버튼을 한 번에 바꾸기</h3>
              <p>휠에서 가까운 순서로 CODEX는 지정 창으로 복귀, CHECK는 응답이 필요한 다음 작업, NEW는 새 대화입니다. CHECK는 요청을 승인하지 않습니다. 키와 휠 동작을 바꾼 뒤에는 설정 JSON만 다시 넣으세요.</p>
              <p>기본값의 PROJECT는 프로젝트 선택, FILES는 파일 검색, SIDE CHAT은 보조 대화, MODEL은 최근 모델, REVIEW는 변경 검토, PANEL은 터미널을 엽니다. Plate D의 추가 키는 자료 취소, 추론 수준 선택, 미니앱 표시 전환입니다.</p>
              <h3>두 도구를 번갈아 쓰려면</h3>
              <p>AI CONSOLE의 설정 JSON을 미니앱에 넣고 Claude Code를 실행한 Windows Terminal 전용 창을 지정하세요. Codex 전용으로 돌아가려면 CODEX ONLY 설정을 다시 넣거나 미니앱 설정에서 기본값을 복원하세요.</p>
              <div className="combo-grid">
                <Combo keys={['AI 전환']} title="CODEX · CLAUDE · AUTO" copy="휠 옆부터 Codex 고정, Claude 터미널 고정, 최근 연결 창 따라가기입니다."/>
                <Combo keys={['자료 수집']} title="COLLECT · UNDO · BUNDLE" copy="클립보드 담기, 마지막 자료 제거, 묶음 복사 순서입니다."/>
                <Combo keys={['작업 확인']} title="CHECK · REVIEW · FIND" copy="응답 대기 확인, 변경 검토, 검색 순서입니다. Claude에서는 할 일, 상세 기록, 입력 기록을 엽니다."/>
              </div>
              <h3>기본 키와 휠</h3>
              <p>CODEX와 CLAUDE는 대상을 고정합니다. AUTO는 마지막으로 활성화한 연결 창을 따릅니다. 단축키를 보낼 때 해당 창이 앞으로 옵니다. SLOT 1–6은 Codex 최근 대화 순서 또는 터미널 탭 순서입니다. 휠은 이전·다음으로 이동하며 앱의 탭 전환 설정에 따라 순서가 달라집니다.</p>
              <p>MODEL은 최근 모델 또는 Claude 모델 메뉴, CHECK는 응답 대기 작업 또는 할 일 목록, REVIEW는 변경 검토 또는 상세 기록을 엽니다. NEW는 Claude에서 터미널 탭만 엽니다. 새 탭에서 직접 Claude를 실행하세요. 자동 승인과 자동 전송은 없습니다.</p>
              <p>COLLECT는 직접 복사한 텍스트·이미지·파일 경로를 메모리에 담습니다. BUNDLE로 텍스트 묶음을 복사한 뒤 검토하고 붙여넣으세요. 파일은 직접 첨부하고 가장 최근 이미지는 ‘이미지 복사’를 이용하세요. 웹 바구니와 별개이며 종료하면 비워집니다.</p>
              <h3>작업 알림 연결은 선택 사항입니다</h3>
              <p>미니앱의 ‘설정 → 작업 알림’에서 사용하는 도구만 연결하세요. 기존 사용자 설정 파일을 옆에 백업한 뒤 Codex의 hooks.json 또는 Claude의 settings.json에 실행 파일 경로를 등록합니다. 세션을 재시작한 뒤 /hooks에서 검토하세요. 앱 이동·삭제 전에 반드시 해제하세요.</p>
              <p>지원하는 로컬 환경에서 진행·입력 대기·응답 종료·중단 및 Claude 오류 등 마지막 이벤트를 최근 6개 세션까지 표시합니다. 대화 번호와 무관하며 <a href="#led-notifications">실물 LED 알림은 선택 사항입니다.</a> 앱이 꺼져 있을 때 발생한 이벤트는 복구되지 않습니다. WSL·원격 환경과 훅을 차단한 조직에서는 알림이 제한됩니다.</p>
              <h3>키가 반응하지 않을 때</h3>
              <p>관리자 권한 없이 두 앱을 실행하고, 입력 정지와 테스트 모드를 해제하세요. 창 전환이 막히면 대상 창을 직접 선택하세요. 전역 단축키는 모든 키보드에서 공유되며 F13–F24 조합이 충돌할 수 있습니다. 전용 터미널의 모든 탭에서 Claude가 실행 중인지, 앱의 기본 단축키를 바꾸지 않았는지 확인하세요.</p>
              <p><a href={CODEX_COMMANDS_URL} target="_blank" rel="noreferrer">Codex 단축키</a> · <a href="https://developers.openai.com/codex/hooks" target="_blank" rel="noreferrer">Codex 알림</a> · <a href="https://code.claude.com/docs/en/keybindings" target="_blank" rel="noreferrer">Claude Code 단축키</a> · <a href="https://code.claude.com/docs/en/hooks" target="_blank" rel="noreferrer">Claude Code 알림</a></p>
            </div>
          </section>
          <section id="gpt-keys" className="guide-section">
            <div className="section-number">GPT</div>
            <div className="section-copy">
              <p className="guide-eyebrow">KEY REFERENCE · WINDOWS</p>
              <h2>GPT 키 활용 가이드</h2>
              <p>가로형 Plate A의 기본 키 배정입니다. 키를 선택해 용도와 예시를 살펴보세요. 변경한 키와 다른 배열은 설정 화면의 ‘GPT 키 활용 가이드’에서 볼 수 있습니다.</p>
              <KeyGuide />
            </div>
          </section>
          <section id="codex" className="guide-section">
            <div className="section-number">GPT</div><div className="section-copy"><p className="guide-eyebrow">CODEX DESKTOP · WINDOWS</p><h2>GPT 프리셋 적용하기</h2>
              <p>「GPT CODEX」는 기존 AI AGENTS와 별도로 추가한 Windows 데스크톱용 프리셋입니다. 작업 전환과 편집 도구를 직접 키 입력으로 실행하며 기본 구성에는 별도 프로그램이나 API 키가 필요 없습니다. ChatGPT 웹이나 Codex CLI용 키맵은 아닙니다.</p>
              <h3>GPT 단축키와 숫자패드를 함께 쓰기</h3>
              <p><Link href="/?preset=gpt-num">GPT + NUM 열기 →</Link>　Plate A를 가로 90°로 두고 LEFT를 선택하면 오른쪽 무선 키 옆이 위부터 7·8·9, 4·5·6, 1·2·3입니다. 맨 아래 긴 키는 Enter, 오른쪽은 0입니다. 휠과 나머지 단축키는 그대로 쓸 수 있습니다. 회전은 화면 방향만 바꿉니다.</p>
              <p>숫자패드 방식은 Windows Num Lock을 켜고 미니앱의 흰색 LED 알림을 꺼 두세요. Num Lock이 자주 바뀌면 일반 숫자키를 선택하세요. Enter는 현재 앱에서 메시지를 보낼 수 있습니다. 메모장에서 먼저 테스트하세요.</p>
              <p>전체 GPT 배열은 ‘GPT 전체’에서 선택하세요. 두 프리셋은 따로 저장됩니다. 변경할 때마다 USB로 ‘프리셋을 기기에 적용’을 누른 뒤 Bluetooth로 사용할 수 있습니다.</p>
              <div className="step-list"><div><b>1</b><span><strong>GPT CODEX 선택 후 USB로 적용</strong><small>화면에서 키와 E0 휠을 확인하고 「프리셋을 기기에 적용」을 누르세요. 사이트의 프리셋 선택은 미리보기이며, 적용해야 기기 Layer 0가 교체됩니다.</small></span></div><div><b>2</b><span><strong>Windows Codex 창에서 확인</strong><small>NEW → COMMAND → 최근 작업 → REVIEW 순서로 확인하세요. 설치 버전의 설정 → Keyboard Shortcuts와 다르면 키의 Windows 단축키를 수정하고 다시 적용하세요.</small></span></div><div><b>3</b><span><strong>무선으로 사용</strong><small>BT1/2/3으로 Windows에 연결하면 저장된 단축키를 전달합니다. 사이트는 닫아도 됩니다. Fn과 BT 보호 키는 다른 프리셋과 동일하게 유지됩니다.</small></span></div></div>
              <h3>실물 키 위치 확인</h3><p>독립 4키에는 BT1·BT2·BT3·HOME/FN이 고정됩니다. Plate D에는 메인 키가 3개 더 있습니다. 실제 배정은 <a href="#gpt-keys">GPT 키 활용 가이드</a>에서 확인하세요.</p>
              <h3>휠 E0 · 양방향 설정</h3><p>기본은 이전 / 다음 작업·탭 전환입니다. 글자 크기 또는 PageUp/PageDown으로 바꿀 수 있습니다. 시계·반시계는 기기 기준이며 화면 회전으로 뒤집지 않습니다. VIA의 엔코더 읽기·쓰기 명령을 지원하는 펌웨어에서만 기록하고 다시 읽어 검증합니다. 지원 확인이 실패하면 키를 포함해 기록 전에 중단합니다. 이때 「기기 휠 설정 유지」로 바꾸고 키만 적용하세요.</p>
              <aside className="callout"><b>실제 입력과 자동화의 경계</b><p>RECENT 1–6은 최근 작업 순서이지 고정된 에이전트 여섯 개가 아닙니다. MODEL은 최근 모델 목록, REVIEW는 리뷰 화면, TERMINAL은 패널을 엽니다. 자동 승인·코드 실행·모델 변경·작업 완료 감지는 하지 않습니다. 휠 누름 입력은 별도 스위치가 확인되지 않아 할당하지 않았습니다. 연결 상태 LED와 AI 작업 알림 LED도 별개이며 작업 알림에는 Windows 미니앱이 필요합니다.</p></aside>
              <div className="warning"><b>활성 창과 입력 위치를 먼저 확인하세요</b><p>기기는 일반 키보드 입력을 보냅니다. 다른 앱을 선택하면 그 앱이 키를 받습니다. Ctrl+C는 터미널에서 명령 중단, Ctrl+V는 터미널 붙여넣기로 작동할 수 있습니다. 사이트의 「실행 전 확인」은 직접 키 입력을 막지 못합니다. 최근 작업의 순서는 사용하면서 바뀔 수 있고 음성 기능은 해당 앱 버전과 권한에 따라 달라집니다.</p></div>
              <h3>유사 사례에서 도입한 것과 제외한 것</h3><p><a href="https://github.com/dazer1234/codex-stream-deck" target="_blank" rel="noreferrer">codex-stream-deck</a>는 Stream Deck와 Codex Micro 연결을 다루는 비공식 프로젝트입니다. 작업 슬롯·상태 표시라는 사용 방식은 참고할 수 있지만, NOVA KINE을 꽂는 것만으로 호환되지 않으며 내부 연결 방식은 앱 업데이트에 따라 바뀔 수 있습니다. 이번 구현은 공식 단축키와 VIA 프로토콜을 사용하고 앱 패치·내부 통신 가로채기는 도입하지 않았습니다.</p>
              <p>공식 근거: <a href={CODEX_COMMANDS_URL} target="_blank" rel="noreferrer">데스크톱 Windows 단축키</a> · <a href="https://learn.chatgpt.com/docs/features/codex-micro" target="_blank" rel="noreferrer">Codex Micro</a> · <a href="https://github.com/qmk/qmk_firmware/blob/master/quantum/via.c" target="_blank" rel="noreferrer">QMK VIA 엔코더 프로토콜</a>. 확인: 2026-09-12. Windows 앱·실물 장치에서의 전체 동작 검증은 사용 환경에서 추가 확인이 필요합니다.</p>
            </div>
          </section>

          <section id="via" className="guide-section">
            <div className="section-number">06</div><div className="section-copy"><p className="guide-eyebrow">VIA CONFIGURATION</p><h2>VIA 키맵 설정</h2><div className="via-flow"><span>JSON 다운로드</span><i>→</i><span>Design에서 로드</span><i>→</i><span>Test Matrix</span><i>→</i><span>Configure</span></div>
              <div className="via-profile-panel"><div className="via-profile-head"><div><p>DEVICE DEFINITION</p><h3>{LK_KINE_PROFILE.name}</h3></div><div><span>VID <b>{LK_KINE_PROFILE.vendorIdHex}</b></span><span>PID <b>{LK_KINE_PROFILE.productIdHex}</b></span><span>MATRIX <b>{LK_KINE_PROFILE.matrix.rows}×{LK_KINE_PROFILE.matrix.cols}</b></span><span>ENCODER <b>{LK_KINE_PROFILE.encoder}</b></span></div></div><div className="via-keycodes">{LK_KINE_PROFILE.customKeycodes.slice(0,8).map(([code,label,copy])=><span key={code}><code>{code}</code><b>{label}</b><small>{copy}</small></span>)}</div></div>
              <h3>일반 키 변경</h3><p>VIA 왼쪽의 Configure에서 변경할 키를 선택하고 아래 키 목록에서 새 키값을 선택합니다. 설정 전 Key Tester에서 실제 스위치 위치가 화면 배열과 맞는지 먼저 확인하세요.</p>
              <h3>오른쪽 위 Home/Fn 키 변경</h3><p>이 키는 레이어 탭 기능이 포함된 <code>LT(2,KC_HOME)</code>입니다. 전체 코드를 일반 키로 바꾸면 Fn 조합이 사라집니다. 짧게 누르는 기능만 Enter로 바꾸려면 Any에서 두 번째 값만 바꿔 <code>LT(2,KC_ENT)</code>처럼 유지합니다.</p>
              <h3>로고 표시등 세부 설정</h3><p>유선 모드에서 Configure → Lighting → logo로 이동합니다. 밝기는 <code>0-200</code>, 효과 속도는 <code>0-4</code>이며, Effect는 <code>none</code> · <code>wave</code> · <code>fixed wave</code> · <code>spectrum</code> · <code>breathe</code> · <code>light</code> · <code>shutdown</code>을 지원합니다. 단색은 <code>light</code>를 선택한 뒤 Color에서 지정하세요.</p>
              <h3>무선·배터리·절전 키코드</h3><p>VIA의 Custom 항목에는 <code>MD_BLE1/2/3</code>, <code>MD_24G</code>, <code>MD_USB</code>, <code>QK_BAT</code>, <code>QMK_SLEEP</code>가 정의돼 있습니다. Fn 레이어에서 해당 코드를 교체할 때는 먼저 현재 키맵을 백업하세요.</p>
              <h3>AI PAD 프리셋의 무선 보호 규칙</h3><p><b>프리셋을 기기에 적용</b>하면 선택한 프리셋은 기본 Layer 0에 기록되고, 제조사 무선 Layer 2는 별도로 복구됩니다. 독립 4키의 Home/Fn, Fn+1/2/3 Bluetooth, Fn+4 2.4GHz, Fn+5 USB, 배터리·절전·초기화 조합과 독립 BT1/2/3 키를 함께 읽어 검증합니다. 적용 도중 오류가 나면 시작 전에 읽어 둔 키맵으로 되돌리기를 시도합니다.</p>
              <div className="resource-row"><a href="https://www.usevia.app/" target="_blank" rel="noreferrer">VIA 실행 ↗</a><a href="https://cloud.luminkey.cn/" target="_blank" rel="noreferrer">LUMINKEY 자료실 ↗</a><a href="https://docs.qmk.fm/keycodes" target="_blank" rel="noreferrer">QMK 키코드 ↗</a></div>
            </div>
          </section>

          <section id="layout" className="guide-section">
            <div className="section-number">07</div><div className="section-copy"><p className="guide-eyebrow">LAYOUT</p><h2>플레이트와 방향</h2><p>Plate A/B/C는 2U 키 위치가 다른 21키 배열이며 좌우 미러가 가능합니다. Plate D는 24개의 1U 키를 사용하는 직교 배열입니다. 버튼으로 실제 점유 칸과 가로 회전 결과를 비교하세요.</p><PlateExplorer/>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a className="config-cta" href="/">Configurator에서 배열·미러·회전 설정하기 →</a>
          </div>
          </section>

          <section id="firmware" className="guide-section">
            <div className="section-number">08</div><div className="section-copy"><p className="guide-eyebrow">FIRMWARE UPDATE</p><h2>BIN 펌웨어 업데이트</h2><ol className="firmware-list"><li>LUMINKEY 자료실에서 NOVA KINE용 BIN 파일을 내려받습니다.</li><li>왼쪽 위 <kbd>Print</kbd> 키를 누른 상태로 USB-C 케이블을 연결합니다.</li><li>컴퓨터에 나타난 이동식 USB 드라이브에 BIN 파일을 복사합니다.</li><li>진행이 완료되고 드라이브가 자동으로 사라질 때까지 기다립니다.</li><li>표시등이 다시 켜지면 케이블을 분리했다가 다시 연결합니다.</li></ol><div className="danger"><b>업데이트 중 케이블을 분리하지 마세요.</b><p>드라이브가 자동으로 사라지기 전에 케이블을 빼거나 창을 강제로 닫으면 업데이트에 실패할 수 있습니다. 제품에 맞는 제조사 BIN 파일만 사용하세요.</p></div></div>
          </section>

          <section id="package" className="guide-section">
            <div className="section-number">09</div><div className="section-copy"><p className="guide-eyebrow">IN THE BOX</p><h2>기본 구성품</h2><div className="package-grid">{[['NOVA KINE','1'],['데이터 케이블','1'],['교체 플레이트','3'],['2.4G 수신기','1'],['1U 여분 키캡','6'],['여분 스위치','3'],['T6 드라이버','1'],['여분 나사 세트','1'],['키캡·스위치 풀러','1'],['빠른 시작 안내서','1']].map(([name,count])=><span key={name}><b>{name}</b><em>× {count}</em></span>)}</div></div>
          </section>

          <footer className="guide-footer"><div><strong>NOVA KINE</strong><p>본 페이지는 LUMINKEY NOVA KINE 공식 사용자 설명서를 바탕으로 재구성한 한국어 요약 가이드입니다.</p></div><a href={manualUrl} target="_blank" rel="noreferrer">원본 설명서 확인 ↗</a></footer>
        </article>
      </div>
    </main>
  );
}
