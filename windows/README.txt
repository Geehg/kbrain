NOVA KINE   /   AI Console 1.0   ·   Windows x64
https://kbrain-ai-command-deck.kuriworks.chatgpt.site/guide#miniapp

01   압축을 개인 전용 폴더에 풀고 NovaConsole.exe를 일반 권한으로 실행하세요.
     Windows 10 최신판 및 11용입니다. 코드 서명은 없습니다.
02   Codex 창 지정을 누르고 3초 안에 Codex 데스크톱을 클릭하세요.
     Claude는 전용 Windows Terminal 창에 실행한 뒤 같은 방식으로 지정하세요.
     전용 창의 모든 탭에서 Claude를 실행하세요. 창을 다시 열면 재지정하세요.
03   사이트에서 AI CONSOLE을 선택하고 USB로 프리셋을 적용하세요.
     미니앱 설정의 신호 테스트를 켜서 키와 휠을 확인하고 다시 끄세요.
     휠 기록 미지원 시 해당 옵션을 끄고 키만 적용하세요.
04   CODEX / CLAUDE는 한 창으로 고정하고 AUTO는 최근 연결 창을 따릅니다.
     SLOT 1–6은 최근 대화 / 터미널 탭 순서입니다. 휠은 이전 / 다음입니다.
     NEW로 터미널 탭을 추가하면 Claude는 직접 실행하세요.
05   동작을 변경했다면 사이트에서 받은 nova-console.json을 앱에 놓으세요.
     %LOCALAPPDATA%\NovaKineConsole\console.json에 저장됩니다.
     기본값 복원은 미니앱 설정에서 할 수 있습니다. 웹 설정과 독립적입니다.

앱은 활성 창을 전환해 기본 단축키를 보냅니다. 장치 구분 없이 모든 키보드의
Ctrl+Alt(+Shift)+F13–24와 Ctrl+Shift+F13–14 조합에 반응합니다.
충돌 시 다른 단축키 유틸리티를 확인하세요. 자동 승인과 자동 전송은 없습니다.
COLLECT는 복사한 자료를 담고 BUNDLE은 검토용 텍스트 묶음을 복사합니다.
파일은 경로만 포함되며 가장 최근 이미지는 이미지 복사로 별도 첨부하세요.
바구니와 상태는 메모리에만 남지만 Windows 클립보드는 따로 관리하세요.

선택 사항   설정 → 작업 알림에서 기기와 같은 PC의 로컬 훅을 연결합니다.
해당 도구의 기존 사용자 설정은 같은 폴더에 .nova-날짜번호.bak으로 백업됩니다.
연결하면 도구가 세션 이벤트마다 이 실행 파일을 호출합니다. 세션 재시작 후
/hooks에서 확인하세요. 미니앱에는 세션 식별값 일부와 상태만 표시합니다.
모든 세션의 최근 이벤트 순서이며 SLOT 순서와는 다릅니다. 앱을 옮기거나
삭제하기 전에 반드시 설정에서 작업 알림을 해제하세요. WSL은 지원하지 않습니다.

개발자용   windows 폴더에서 Go로 빌드합니다.
go test ./...
go build -buildvcs=false -trimpath -ldflags="-H windowsgui -s -w" -o NovaConsole.exe .
NovaConsole.exe --smoke-test
