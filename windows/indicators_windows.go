package main

import (
	"math"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

func onOff(v bool) string {
	if v {
		return "ON"
	}
	return "OFF"
}

var lights lamps
var whiteOn, rgbOn, steady, ledPage bool
var pendingWhite, whiteUntil time.Time
var numBefore bool
var verifyWhite time.Time
var latestRGB string
var rgbDone chan error
var stopRGB chan struct{}
var closing bool
var lastRGB time.Time

func hasKine() bool {
	hid := hidDLL
	if hid == nil {
		return false
	}
	for _, p := range hidPaths() {
		if !strings.Contains(strings.ToLower(p), "36b0") {
			continue
		}
		h, e := syscall.CreateFile(wide(p), 0, 3, nil, syscall.OPEN_EXISTING, 0, 0)
		if e != nil {
			continue
		}
		var a struct {
			Size                     uint32
			Vendor, Product, Version uint16
		}
		a.Size = uint32(unsafe.Sizeof(a))
		ok := call(hid, "HidD_GetAttributes", uintptr(h), uintptr(unsafe.Pointer(&a)))&255 != 0
		syscall.CloseHandle(h)
		if ok && a.Vendor == 0x36b0 && (a.Product == 0x3124 || a.Product == 0x3004) {
			return true
		}
	}
	return false
}
func numLock() bool { return ui("GetKeyState", 144)&1 != 0 }
func flipNum() bool {
	seq := [2]input{{Kind: 1, VK: 144, Scan: 69, Flags: 1}, {Kind: 1, VK: 144, Scan: 69, Flags: 3}}
	n := ui("SendInput", 2, uintptr(unsafe.Pointer(&seq[0])), unsafe.Sizeof(input{}))
	if n == 1 {
		ui("SendInput", 1, uintptr(unsafe.Pointer(&seq[1])), unsafe.Sizeof(input{}))
	}
	return n == 2
}
func endWhite() {
	pendingWhite = time.Time{}
	if whiteUntil.IsZero() {
		return
	}
	whiteUntil = time.Time{}
	verifyWhite = time.Now().Add(250 * time.Millisecond)
	if numLock() != numBefore && !flipNum() {
		whiteOn = false
		note("Num Lock 상태를 직접 확인하세요.")
	}
}
func startRGB(styles []style) {
	if rgbDone != nil {
		note("RGB 시험 또는 복구 중")
		return
	}
	lastRGB = time.Now()
	done, stop := make(chan error, 1), make(chan struct{})
	rgbDone, stopRGB = done, stop
	go func() {
		f, e := openRaw()
		if e == nil {
			select {
			case <-stop:
				f.Close()
				done <- nil
				return
			default:
			}
			e = showRGB(transaction(f), styles, func() bool {
				select {
				case <-stop:
					return false
				case <-time.After(3200 * time.Millisecond):
					return true
				}
			})
			f.Close()
		}
		done <- e
	}()
}
func cancelLights() {
	endWhite()
	latestRGB = ""
	if stopRGB != nil {
		close(stopRGB)
		stopRGB = nil
	}
}
func lightEvent(s signal) {
	lights.apply(s)
	if paused || closing || s.State == "닫힘" || s.State == "진행" {
		return
	}
	if s.Agent == "Codex" && whiteOn {
		pendingWhite = time.Now().Add(3 * time.Second)
	}
	if s.Agent == profile.rgbAgent() && rgbOn {
		latestRGB = s.State
	}
}
func driveLights() {
	now := time.Now()
	if !verifyWhite.IsZero() && now.After(verifyWhite) {
		verifyWhite = time.Time{}
		if numLock() != numBefore {
			whiteOn = false
			pendingWhite = time.Time{}
			note("Num Lock이 달라졌습니다 · 직접 확인하세요.")
		}
	}
	if !whiteUntil.IsZero() && now.After(whiteUntil) {
		endWhite()
	}
	if !pendingWhite.IsZero() {
		if now.After(pendingWhite) {
			pendingWhite = time.Time{}
		} else if whiteUntil.IsZero() && verifyWhite.IsZero() && !modsHeld() && ui("GetAsyncKeyState", 144)&0x8000 == 0 {
			pendingWhite = time.Time{}
			if !hasKine() {
				whiteOn = false
				note("NOVA KINE 연결 확인 · 흰색 출력 해제")
				return
			}
			numBefore = numLock()
			if flipNum() {
				whiteUntil = now.Add(1600 * time.Millisecond)
			} else {
				whiteOn = false
				note("Num Lock 제어 실패")
			}
		}
	}
	select {
	case e := <-rgbDone:
		rgbDone = nil
		stopRGB = nil
		if e != nil {
			rgbOn = false
			latestRGB = ""
			note(e.Error())
			if e == errRestore {
				alert(e.Error(), false)
			}
		} else {
			note("RGB 설정 응답 및 복원 확인 · 발광은 육안 확인")
		}
		if closing {
			ui("DestroyWindow", window)
			return
		}
	default:
	}
	if rgbOn && rgbDone == nil && latestRGB != "" && time.Since(lastRGB) > 4*time.Second {
		startRGB([]style{lightFor(latestRGB)})
		latestRGB = ""
	}
}
func ledAction(a string) {
	switch a {
	case "led":
		help = false
		ledPage = !ledPage
	case "steady":
		steady = !steady
	case "white", "whitetest":
		if a == "white" && whiteOn {
			whiteOn = false
			endWhite()
			note("흰색 알림 해제")
			return
		}
		if !alert("Windows 전체 Num Lock을 1.6초 동안 반전합니다. 다른 키보드와 숫자패드 입력도 바뀝니다. 숫자 입력 중에는 사용하지 마세요. 비정상 종료 시 Num Lock을 직접 복구하세요.\n\n계속할까요?", true) {
			return
		}
		if !hasKine() {
			note("NOVA KINE을 연결하세요.")
			return
		}
		if a == "white" {
			whiteOn = true
			note("Codex 알림 시 Num Lock 잠시 반전")
		} else {
			pendingWhite = time.Now().Add(3 * time.Second)
			note("흰색 시험 · Num Lock 1.6초 반전")
		}
	case "rgb", "rgbtest":
		if a == "rgb" && rgbOn {
			rgbOn = false
			latestRGB = ""
			if stopRGB != nil {
				close(stopRGB)
				stopRGB = nil
			}
			note("RGB 알림 해제")
			return
		}
		if rgbDone != nil {
			return
		}
		if !alert("유선 NOVA KINE 한 대만 연결하고 VIA와 설정 사이트의 연결을 종료하세요. 현재 조명을 읽고 logo 색과 효과를 잠시 바꾼 뒤 복원합니다. 복원 전에 케이블을 뽑지 마세요.\n\n녹색 → 파랑 시험을 진행할까요?", true) {
			return
		}
		if a == "rgb" {
			rgbOn = true
		}
		note("USB RGB 시험 · 녹색 → 파랑 → 원래 조명")
		startRGB([]style{{mode: 5, hue: 85}, {mode: 5, hue: 165}})
	}
	refresh()
}
func paintLamp(dc uintptr, i int) {
	if profile.solo() && i == 1 {
		label(dc, box(215, 272, 189, 24), "흰색 "+onOff(whiteOn)+"   /   USB RGB "+onOff(rgbOn), 0xb7c9d0, 0, false)
		return
	}
	now := time.Now().UnixMilli()
	l := lights[i]
	s := latestLamp(l, now)
	style := lightFor(s)
	x := 16 + i*199
	level := 1.0
	if !steady && style.period > 0 {
		phase := float64((now-l.At)%style.period) / float64(style.period)
		if style.period > 2000 {
			level = .62 + .38*math.Cos(2*math.Pi*phase)
		} else if phase > .5 {
			level = .24
		}
	}
	c := style.color
	blend := func(f float64) int {
		return int(float64(c>>16)*f)<<16 | int(float64((c>>8)&255)*f)<<8 | int(float64(c&255)*f)
	}
	for j, r := range []int{10, 7, 5} {
		b := box(x+11-r, 284-r, r*2, r*2)
		brush := call(gdi, "CreateSolidBrush", rgb(blend(level*[]float64{.26, .56, 1}[j])))
		old := call(gdi, "SelectObject", dc, brush)
		pen := call(gdi, "SelectObject", dc, call(gdi, "GetStockObject", 8))
		call(gdi, "Ellipse", dc, uintptr(b.x), uintptr(b.y), uintptr(b.r), uintptr(b.b))
		call(gdi, "SelectObject", dc, pen)
		call(gdi, "SelectObject", dc, old)
		call(gdi, "DeleteObject", brush)
	}
	label(dc, box(x+26, 272, 165, 24), []string{"Codex", "Claude Code"}[i]+" · "+s, style.color, 0, false)
}
