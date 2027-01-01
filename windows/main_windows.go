package main

import (
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

const className = "NovaKineConsoleWindow1"

type wc struct {
	style                                   uint32
	proc                                    uintptr
	extra, windowExtra                      int32
	instance, icon, cursor, bg, menu, class uintptr
}
type message struct {
	hwnd    uintptr
	msg     uint32
	w, l    uintptr
	time    uint32
	x, y    int32
	private uint32
}
type rect struct{ x, y, r, b int32 }

var window uintptr
var profile Profile
var names = [2]string{"Codex", "Claude"}
var targets [2]target
var mode, active int
var paused, checking bool
var top = true
var recent []signal
var cards []card
var status = "창 지정을 누르고 3초 안에 해당 창을 선택하세요."
var bind = -1
var deadline time.Time
var help bool
var scale = 1.0
var fonts [3]uintptr
var buttons []button
var queued []request

type request struct {
	action string
	dest   int
	at     time.Time
}
type button struct {
	box rect
	act string
}

func note(s string) { status = s; refresh() }
func refresh() {
	if window != 0 {
		ui("InvalidateRect", window, 0, 0)
	}
}
func setProfile(next Profile) {
	cancelLights()
	whiteOn, rgbOn = false, false
	queued, recent = nil, nil
	lights = lamps{}
	bind, active, mode = -1, 0, 0
	profile = next
	if profile.solo() {
		mode = 1
		targets[1] = target{}
	}
	refresh()
}

func choose(i int) {
	bind = i
	deadline = time.Now().Add(3 * time.Second)
	note(names[i] + " 창을 지금 클릭하세요. 3초 후 연결합니다.")
}
func auto() {
	if profile.solo() || mode != 0 {
		return
	}
	h := foreground()
	for i, t := range targets {
		if h != 0 && h == t.handle && active != i && t.valid(i) {
			active = i
			refresh()
		}
	}
}
func queue(index int) {
	if index < 0 || index >= 26 || index == 3 || paused {
		return
	}
	a := profile.Actions[index]
	if a == "off" {
		return
	}
	if checking {
		note(fmt.Sprintf("입력 확인  %02d  /  %s", index+1, a))
		return
	}
	action(a)
}
func action(a string) {
	if closing {
		return
	}
	if profile.solo() && (a == "claude" || a == "auto" || a == "bind1" || a == "on1") {
		return
	}
	auto()
	switch a {
	case "bind0", "bind1":
		choose(int(a[4] - '0'))
	case "codex", "claude":
		i := 0
		if a == "claude" {
			i = 1
		}
		if !targets[i].valid(i) {
			choose(i)
			return
		}
		if activate(i) {
			active = i
			mode = i + 1
			note(names[i] + " 고정")
		}
	case "auto":
		mode = 0
		auto()
		note("자동 전환 · 마지막으로 선택한 연결 창 사용")
	case "capture":
		capture()
	case "bundle", "image":
		copyOut(a == "image")
	case "undo":
		if len(cards) > 0 {
			cards[len(cards)-1] = card{}
			cards = cards[:len(cards)-1]
			note("마지막 자료 제거")
		}
	case "clear":
		if len(cards) > 0 && alert("미니앱 바구니를 비울까요?", true) {
			cards = nil
			note("바구니 비움")
		}
	case "toggle":
		if ui("IsIconic", window) != 0 {
			ui("ShowWindow", window, 9)
		} else {
			ui("ShowWindow", window, 6)
		}
	case "pause":
		cancelLights()
		queued = nil
		note("단축키 설정 변경")
		register(paused)
	case "test":
		checking = !checking
		queued = nil
		if checking {
			note("입력 테스트 중 · 단축키 전달 안 함")
		} else {
			note("입력 테스트 종료")
		}
	case "pin":
		top = !top
		z := ^uintptr(0)
		if !top {
			z--
		}
		ui("SetWindowPos", window, z, 0, 0, 0, 0, 0x13)
	case "led", "steady", "white", "whitetest", "rgb", "rgbtest":
		ledAction(a)
	case "help":
		ledPage = false
		help = !help
	case "clearstatus":
		lights = lamps{}
		cancelLights()
		recent = nil
		note("상태 기록을 지웠습니다.")
	case "reset":
		if alert("Codex 전용 기본 배열을 복원할까요? 기기에 기록된 신호는 바뀌지 않습니다.", true) {
			if e := os.Remove(filepath.Join(appDir(), "console-v2.json")); e != nil && !os.IsNotExist(e) {
				note("설정 초기화 실패")
				return
			}
			p, _ := parseProfile(soloDefaults)
			setProfile(p)
			note("기본값 복원")
			register(!paused)
		}
	case "on0", "on1", "off0", "off1":
		agent := names[a[len(a)-1]-'0']
		on := strings.HasPrefix(a, "on")
		exe, e := os.Executable()
		if e != nil {
			note("실행 경로 확인 실패")
			return
		}
		verb := "해제"
		if on {
			verb = "등록"
		}
		if !alert(agent+" 상태 알림을 "+verb+"할까요?\n\n"+configPath(agent)+"\n\n기존 설정은 같은 폴더에 백업합니다. 로컬 작업 이벤트가 이 실행 파일로 전달됩니다. 대화 내용은 저장하지 않습니다.\n\n"+exe+"\n앱을 옮기거나 지우기 전에 해제하세요.", true) {
			return
		}
		if err := changeHooks(agent, exe, on); err != nil {
			alert(err.Error(), false)
			return
		}
		note(agent + " " + verb + " 완료 · 세션 재시작 후 /hooks 확인")
	default:
		if checking || paused {
			note("테스트 또는 일시 정지를 먼저 해제하세요.")
			return
		}
		if len(queued) < 12 {
			queued = append(queued, request{a, active, time.Now()})
		}
	}
	refresh()
}
func tick() {
	if bind >= 0 && time.Now().After(deadline) {
		i := bind
		bind = -1
		t, kind := identify(foreground())
		if kind != i {
			note("대상이 다릅니다. " + names[i] + " 창 지정을 다시 시도하세요.")
			return
		}
		targets[i] = t
		active = i
		mode = 0
		if profile.solo() {
			mode = 1
			note("Codex 연결 · 이 창에 고정")
		} else {
			note(names[i] + " 연결 · 자동 전환")
		}
	}
	if len(queued) == 0 {
		return
	}
	q := queued[0]
	if (profile.solo() && q.dest != 0) || time.Since(q.at) > time.Second || bind >= 0 {
		queued = nil
		note("입력 취소 · 다시 시도하세요.")
		return
	}
	if modsHeld() {
		return
	}
	queued = queued[1:]
	c := shortcut(q.action, q.dest == 1)
	if !activate(q.dest) {
		queued = nil
		return
	}
	if modsHeld() || !send(c.keys, targets[q.dest].handle) {
		note("입력 실패 · 권한과 포커스 확인")
		return
	}
	note(names[q.dest] + "  /  " + c.title + " 키 전송")
}
func px(n int) int32          { return int32(float64(n)*scale + .5) }
func box(x, y, w, h int) rect { return rect{px(x), px(y), px(x + w), px(y + h)} }
func rgb(hex int) uintptr     { return uintptr((hex&255)<<16 | hex&0xff00 | hex>>16) }
func fill(dc uintptr, b rect, col int) {
	brush := call(gdi, "CreateSolidBrush", rgb(col))
	ui("FillRect", dc, uintptr(unsafe.Pointer(&b)), brush)
	call(gdi, "DeleteObject", brush)
}
func label(dc uintptr, b rect, s string, col, font int, center bool) {
	call(gdi, "SelectObject", dc, fonts[font])
	call(gdi, "SetTextColor", dc, rgb(col))
	flags := uintptr(0x8824)
	if center {
		flags++
	}
	ui("DrawTextW", dc, uintptr(unsafe.Pointer(wide(strings.Join(strings.Fields(s), " ")))), ^uintptr(0), uintptr(unsafe.Pointer(&b)), flags)
}
func paint(h uintptr) {
	var ps [128]byte
	dc := ui("BeginPaint", h, uintptr(unsafe.Pointer(&ps)))
	defer ui("EndPaint", h, uintptr(unsafe.Pointer(&ps)))
	call(gdi, "SetBkMode", dc, 1)
	const ink = 0x15191c
	const paper = 0xf5f7f8
	const mute = 0xb6c4ca
	const lime = 0xc8f135
	fill(dc, box(0, 0, 420, 548), ink)
	buttons = nil
	text := func(x, y, w int, s string, color, size int) { label(dc, box(x, y, w, 24), s, color, size, false) }
	btn := func(x, y, w int, title, a string, selected bool) {
		b := box(x, y, w, 32)
		bg, fg := 0x293139, paper
		if selected {
			bg, fg = lime, ink
		}
		fill(dc, b, bg)
		label(dc, b, title, fg, 1, true)
		buttons = append(buttons, button{b, a})
	}
	heading := "NOVA KINE   /   AI CONSOLE"
	if profile.solo() {
		heading = "NOVA KINE   /   CODEX"
	}
	text(16, 12, 211, heading, paper, 2)
	btn(232, 8, 52, "LED", "led", ledPage)
	btn(290, 8, 54, "고정", "pin", top)
	btn(350, 8, 54, "설정", "help", help)
	text(16, 46, 388, status, lime, 1)
	if ledPage {
		text(16, 80, 388, "01   Codex   /   흰색 · Num Lock", paper, 2)
		text(16, 110, 388, "전체 PC의 숫자키 상태가 1.6초간 바뀝니다.", mute, 1)
		btn(16, 145, 190, "흰색 시험", "whitetest", false)
		btn(214, 145, 190, "흰색 알림 "+onOff(whiteOn), "white", whiteOn)
		text(16, 204, 388, "02   "+profile.rgbAgent()+"   /   RGB · USB 실험", paper, 2)
		text(16, 234, 388, "VIA 연결을 닫고 USB 케이블을 유지하세요.", mute, 1)
		btn(16, 269, 190, "녹색 → 파랑 시험", "rgbtest", false)
		btn(214, 269, 190, "RGB 알림 "+onOff(rgbOn), "rgb", rgbOn)
		text(16, 328, 388, "작업 알림은 설정에서 연결하세요.", mute, 1)
		text(16, 358, 388, "입력 대기 · 종료 · 중단 · 오류 때 잠시 표시합니다.", mute, 0)
		text(16, 386, 388, "실물 출력은 앱을 다시 열면 꺼집니다.", mute, 0)
		text(16, 414, 388, "두 표시등의 실제 반응은 직접 확인하세요.", mute, 0)
		btn(16, 458, 190, "화면 점멸 정지", "steady", steady)
		btn(214, 458, 190, "돌아가기", "led", true)
	} else if help {
		text(16, 87, 380, "설정 파일   /   사이트에서 받은 JSON을 창에 놓으세요.", paper, 1)
		btn(16, 122, 124, "기본값 복원", "reset", false)
		btn(146, 122, 124, "신호 테스트", "test", checking)
		btn(276, 122, 128, "입력 정지", "pause", paused)
		text(16, 174, 380, "작업 알림   /   선택 사항", paper, 2)
		for i, n := range names {
			y := 214 + i*44
			if profile.solo() && i == 1 {
				text(16, y, 165, "이전 Claude 훅 정리", mute, 0)
				btn(300, y-4, 104, "해제", "off1", false)
				continue
			}
			text(16, y, 160, n, mute, 1)
			btn(192, y-4, 100, "연결", "on"+fmt.Sprint(i), false)
			btn(300, y-4, 104, "해제", "off"+fmt.Sprint(i), false)
		}
		for i, line := range []string{"앱을 보관할 폴더로 옮긴 뒤 연결하세요.", "기존 설정은 파일 옆에 백업됩니다.", "세션 재시작 후 /hooks에서 검토하세요.", "알림은 미니앱 실행 중에만 수신합니다.", "이동·삭제 전에는 알림 연결을 해제하세요."} {
			text(16, 308+i*26, 388, line, mute, 1)
		}
		btn(16, 460, 190, "상태 기록 지우기", "clearstatus", false)
		btn(214, 460, 190, "돌아가기", "help", true)
	} else {
		if profile.solo() {
			btn(16, 80, 190, "Codex 창 지정", "bind0", bind == 0)
			btn(214, 80, 190, "Codex 복귀", "codex", targets[0].handle != 0)
			btn(16, 120, 124, "새 대화", "new", false)
			btn(146, 120, 124, "프로젝트", "project", false)
			btn(276, 120, 128, "명령 메뉴", "command", false)
		} else {
			btn(16, 80, 92, "자동", "auto", mode == 0)
			for i, n := range names {
				if targets[i].handle != 0 {
					n += "  ✓"
				}
				btn(114+i*148, 80, 142, n, strings.ToLower(names[i]), mode == i+1)
				btn(16+i*197, 120, 191, []string{"Codex 창 지정", "Claude 터미널 지정"}[i], fmt.Sprint("bind", i), bind == i)
			}
		}
		title := "Codex   /   최근 대화"
		if active == 1 {
			title = "Claude Code   /   Windows Terminal 탭"
		}
		text(16, 160, 380, title, mute, 1)
		for i := 0; i < 6; i++ {
			btn(16+i*66, 190, 58, fmt.Sprintf("%02d", i+1), fmt.Sprint("slot", i+1), false)
		}
		for i, a := range []string{"attention", "model", "review", "find"} {
			btn(16+i*99, 230, 91, shortcut(a, active == 1).title, a, false)
		}
		paintLamp(dc, 0)
		paintLamp(dc, 1)
		if len(recent) == 0 {
			text(16, 311, 380, "설정에서 작업 알림을 연결하세요.", paper, 1)
			text(16, 339, 380, "대화 번호와 별도로 최대 6개를 표시합니다.", mute, 0)
		}
		for i, v := range recent {
			x, y := 16+i%2*199, 302+i/2*29
			color := lightFor(v.State).color
			fill(dc, box(x, y+6, 4, 12), color)
			text(x+9, y, 187, fmt.Sprintf("%s %s  %s  %s", v.Agent, v.ID[:4], v.State, time.UnixMilli(v.At).Format("15:04")), color, 0)
		}
		text(16, 397, 380, fmt.Sprintf("바구니   /   %d개", len(cards)), paper, 1)
		last := "복사한 자료를 담거나 파일을 놓으세요."
		if len(cards) > 0 {
			last = cards[len(cards)-1].label
		}
		text(16, 422, 385, last, mute, 1)
		btn(16, 458, 70, "담기", "capture", false)
		btn(92, 458, 88, "묶음 복사", "bundle", true)
		btn(186, 458, 88, "이미지 복사", "image", false)
		btn(280, 458, 60, "취소", "undo", false)
		btn(346, 458, 58, "비우기", "clear", false)
	}
	foot := "AI CONSOLE   ·   설정 JSON을 여기에 놓으세요."
	if profile.solo() {
		foot = "CODEX ONLY   ·   설정 JSON을 여기에 놓으세요."
	}
	if checking {
		foot = "입력 테스트 중 · 설정에서 해제"
	}
	if paused {
		foot = "단축키 일시 정지 · 설정에서 해제"
	}
	text(16, 507, 388, foot, mute, 0)
}
func proc(h, m, w, l uintptr) uintptr {
	switch m {
	case 0x10:
		cancelLights()
		if rgbDone != nil {
			closing = true
			note("RGB 조명 복구 후 종료합니다.")
			return 0
		}
		ui("DestroyWindow", h)
		return 0
	case 2:
		cancelLights()
		register(false)
		ui("PostQuitMessage", 0)
		return 0
	case 15:
		paint(h)
		return 0
	case 20:
		return 1
	case 0x202:
		x, y := int32(int16(l)), int32(int16(l>>16))
		for _, b := range buttons {
			if x >= b.box.x && x < b.box.r && y >= b.box.y && y < b.box.b {
				action(b.act)
				break
			}
		}
		return 0
	case 0x312:
		queue(int(w) - 100)
		return 0
	case signalMsg:
		receive(w, l)
		return 0
	case 0x113:
		if w == 3 {
			driveLights()
			if !help && !ledPage && ui("IsIconic", h) == 0 && (lights[0].State != "" || lights[1].State != "") {
				b := box(0, 270, 420, 30)
				ui("InvalidateRect", h, uintptr(unsafe.Pointer(&b)), 0)
			}
		} else if w == 1 {
			tick()
		} else {
			auto()
			for i, t := range targets {
				if t.handle != 0 && !t.valid(i) {
					targets[i] = target{}
					refresh()
				}
			}
		}
		return 0
	case 0x233:
		files := paths(w)
		call(shell, "DragFinish", w)
		if len(files) == 1 && strings.HasPrefix(strings.ToLower(filepath.Base(files[0])), "nova-console") && strings.EqualFold(filepath.Ext(files[0]), ".json") {
			if !alert("사이트의 미니앱 키 설정을 불러올까요? 이전 AI CONSOLE 설정을 열면 두 도구 전환 모드로 바뀝니다.", true) {
				return 0
			}
			if e := loadProfile(files[0], true); e != nil {
				alert(e.Error(), false)
			} else {
				if profile.solo() {
					note("Codex 전용 설정을 저장했습니다.")
				} else {
					note("AI Console · 두 도구 전환 설정을 저장했습니다.")
				}
				register(!paused)
			}
		} else {
			addPaths(files)
		}
		return 0
	}
	return ui("DefWindowProcW", h, m, w, l)
}
func main() {
	if len(os.Args) == 3 && os.Args[1] == "--signal" {
		publish(os.Args[2])
		return
	}
	smoke := len(os.Args) == 2 && os.Args[1] == "--smoke-test"
	runtime.LockOSThread()
	if h := ui("FindWindowW", uintptr(unsafe.Pointer(wide(className))), 0); h != 0 {
		ui("ShowWindow", h, 9)
		ui("SetForegroundWindow", h)
		return
	}
	ui("SetProcessDPIAware")
	scale = float64(ui("GetDpiForSystem")) / 96
	for i, size := range []int{12, 14, 17} {
		fonts[i] = call(gdi, "CreateFontW", uintptr(-px(size)), 0, 0, 0, uintptr(400+i*100), 0, 0, 0, 1, 0, 0, 5, 0, uintptr(unsafe.Pointer(wide("Malgun Gothic"))))
	}
	instance := call(kernel, "GetModuleHandleW", 0)
	class := wide(className)
	wc1 := wc{proc: syscall.NewCallback(proc), instance: instance, cursor: ui("LoadCursorW", 0, 32512), class: uintptr(unsafe.Pointer(class))}
	atom := ui("RegisterClassW", uintptr(unsafe.Pointer(&wc1)))
	runtime.KeepAlive(class)
	if atom == 0 {
		if smoke {
			os.Exit(2)
		}
		alert("창 등록 실패", false)
		return
	}
	const style = 0xca0000
	size := box(0, 0, 420, 548)
	ui("AdjustWindowRect", uintptr(unsafe.Pointer(&size)), style, 0)
	window = ui("CreateWindowExW", 8, atom, uintptr(unsafe.Pointer(wide("NOVA KINE   ·   AI Console"))), style, 0x80000000, 0x80000000, uintptr(size.r-size.x), uintptr(size.b-size.y), 0, 0, instance, 0)
	if window == 0 {
		if smoke {
			os.Exit(3)
		}
		alert("창 생성 실패", false)
		return
	}
	p, _ := parseProfile(soloDefaults)
	setProfile(p)
	if e := loadProfile(filepath.Join(appDir(), "console-v2.json"), false); e != nil && !os.IsNotExist(e) {
		note("키 설정 오류 · 기본값 사용")
	}
	register(true)
	call(shell, "DragAcceptFiles", window, 1)
	ui("SetTimer", window, 1, 25, 0)
	ui("SetTimer", window, 2, 500, 0)
	ui("SetTimer", window, 3, 100, 0)
	ui("ShowWindow", window, 1)
	ui("UpdateWindow", window)
	if smoke {
		if len(buttons) < 18 || strings.Contains(status, "충돌") {
			os.Exit(4)
		}
		checking = true
		ui("SendMessageW", window, 0x312, 104, 0)
		if !strings.Contains(status, "slot1") {
			os.Exit(5)
		}
		ui("SendMessageW", window, signalMsg, 1, 5)
		if len(recent) != 1 || recent[0].State != "입력 대기" {
			os.Exit(6)
		}
		ui("SendMessageW", window, signalMsg, 8, 6)
		action("auto")
		action("claude")
		if mode != 1 || bind != -1 || active != 0 || len(recent) != 1 || lights[1].State != "" {
			os.Exit(9)
		}
		dual, _ := parseProfile(defaults)
		setProfile(dual)
		ui("SendMessageW", window, signalMsg, 1, 5)
		ui("SendMessageW", window, signalMsg, 8, 6)
		if lights[0].State != "입력 대기" || lights[1].State != "응답 종료" || whiteOn || rgbOn {
			os.Exit(7)
		}
		ui("UpdateWindow", window)
		action("led")
		ui("UpdateWindow", window)
		_ = hidPaths() // Headless Windows runners can legitimately have no HID devices.
		if !ledPage || len(buttons) < 9 || cfgDLL == nil || hidDLL == nil {
			os.Exit(8)
		}
		ui("DestroyWindow", window)
		return
	}
	var msg message
	for int32(ui("GetMessageW", uintptr(unsafe.Pointer(&msg)), 0, 0, 0)) > 0 {
		ui("TranslateMessage", uintptr(unsafe.Pointer(&msg)))
		ui("DispatchMessageW", uintptr(unsafe.Pointer(&msg)))
	}
}
