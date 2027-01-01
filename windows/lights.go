package main

import (
	"errors"
	"time"
)

// In-window lamps track the latest event independently of the six history rows.
type lamps [2]signal

func (l *lamps) apply(s signal) {
	i := 0
	if s.Agent == "Claude" {
		i = 1
	} else if s.Agent != "Codex" {
		return
	}
	if s.At < l[i].At {
		return
	}
	if s.State == "닫힘" {
		if l[i].ID == s.ID {
			l[i] = signal{}
		}
		return
	}
	l[i] = s
}

type style struct {
	color     int
	hue, mode byte
	period    int64
}

func lightFor(state string) style {
	switch state {
	case "진행":
		return style{0xb691ff, 195, 4, 2400}
	case "입력 대기":
		return style{0x499aff, 160, 5, 400}
	case "응답 종료":
		return style{0x52ee90, 85, 4, 2400}
	case "오류":
		return style{0xff5353, 0, 5, 400}
	case "중단":
		return style{0xff983d, 18, 5, 1100}
	}
	return style{color: 0x67737a}
}

type packet [32]byte
type exchangeFunc func(packet) (packet, error)
type lighting struct{ brightness, mode, speed, hue, sat byte }

var errReport = errors.New("USB 조명 응답 불일치")
var errRestore = errors.New("RGB 복구 미확인 · VIA에서 조명 확인")

func readLights(exchange exchangeFunc) (lighting, error) {
	var raw [6]byte
	for i := byte(1); i <= 4; i++ {
		r, e := exchange(packet{8, 2, i})
		if e != nil {
			return lighting{}, e
		}
		if r[0] != 8 || r[1] != 2 || r[2] != i {
			return lighting{}, errReport
		}
		raw[i] = r[3]
		if i == 4 {
			raw[5] = r[4]
		}
	}
	v := lighting{raw[1], raw[2], raw[3], raw[4], raw[5]}
	if v.mode > 6 || v.speed > 4 || v.brightness > 200 || v.brightness == 0 {
		return lighting{}, errors.New("조명 설정 확인 · 밝기 1–200")
	}
	return v, nil
}

// Use only LK-KINE's declared logo channel. No SAVE, keymap or firmware commands.
func showRGB(exchange exchangeFunc, styles []style, hold func() bool) (err error) {
	r, e := exchange(packet{1})
	if e != nil {
		return e
	}
	if r[0] != 1 || r[1] != 0 || r[2] < 11 || r[2] > 13 {
		return errors.New("VIA 버전 확인 필요")
	}
	old, e := readLights(exchange)
	if e != nil {
		return e
	}
	if v, e := readLights(exchange); e != nil || v != old {
		return errReport
	}
	set := func(id, x, y byte) error {
		r, e := exchange(packet{7, 2, id, x, y})
		if e != nil {
			return e
		}
		if r[0] != 7 || r[1] != 2 || r[2] != id {
			return errReport
		}
		return nil
	}
	defer func() {
		a := set(4, old.hue, old.sat)
		b := set(2, old.mode, 0)
		restored, e := readLights(exchange)
		if a != nil || b != nil || e != nil || restored != old {
			err = errRestore
		}
	}()
	for _, s := range styles {
		if e = set(2, s.mode, 0); e != nil {
			return e
		}
		if e = set(4, s.hue, 240); e != nil {
			return e
		}
		v, e := readLights(exchange)
		if e != nil || v.hue != s.hue || v.sat != 240 || v.mode != s.mode {
			return errReport
		}
		if !hold() {
			break
		}
	}
	return nil
}

func latestLamp(l signal, now int64) string {
	if l.State == "" || now-l.At > int64((15*time.Minute)/time.Millisecond) {
		return "대기"
	}
	return l.State
}
