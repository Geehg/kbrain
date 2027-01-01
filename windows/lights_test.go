package main

import (
	"errors"
	"testing"
)

func TestIndependentLamps(t *testing.T) {
	var l lamps
	l.apply(signal{"Codex", "a", "입력 대기", 100})
	for i := int64(1); i < 12; i++ {
		l.apply(signal{"Claude", "b", "응답 종료", i})
	}
	l.apply(signal{"Codex", "b", "닫힘", 101})
	if latestLamp(l[0], 102) != "입력 대기" || latestLamp(l[1], 102) != "응답 종료" {
		t.Fatal(l)
	}
	l.apply(signal{"Claude", "b", "닫힘", 110})
	if l[1].State != "" || l[0].State != "입력 대기" || latestLamp(l[0], 9999999) != "대기" {
		t.Fatal(l)
	}
}
func TestRgbTransaction(t *testing.T) {
	for _, fail := range []int{0, 1, 5, 10, 11, 12, 17, 22, 23, 24} {
		calls := 0
		initial := [6]byte{0, 143, 3, 1, 12, 230}
		v := initial
		exchange := func(p packet) (packet, error) {
			calls++
			switch p[0] {
			case 1:
				p[2] = 13
			case 7, 8:
				if p[1] != 2 || p[2] < 1 || p[2] > 4 {
					t.Fatal(p)
				}
				id := p[2]
				if p[0] == 7 {
					if id != 2 && id != 4 {
						t.Fatal(p)
					}
					v[id] = p[3]
					if id == 4 {
						v[5] = p[4]
					}
				} else {
					p[3] = v[id]
					if id == 4 {
						p[4] = v[5]
					}
				}
			default:
				t.Fatal(p)
			}
			if calls == fail {
				return packet{}, errors.New("failed")
			}
			return p, nil
		}
		err := showRGB(exchange, []style{lightFor("응답 종료"), lightFor("입력 대기")}, func() bool { return true })
		if v != initial || (err == nil) != (fail == 0) {
			t.Fatal(fail, err, v)
		}
		if fail >= 22 && err != errRestore {
			t.Fatal("missing recovery warning")
		}
	}
}
