package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"strings"
	"testing"
)

func TestCodexOnly(t *testing.T) {
	p, e := parseProfile(soloDefaults)
	if e != nil || !p.solo() || p.allows("Claude") || !p.allows("Codex") || p.rgbAgent() != "Codex" {
		t.Fatal(e, p)
	}
	if strings.Join(p.Actions[:4], ",") != "codex,attention,new,home" || strings.Join(p.Actions[24:], ",") != "prev,next" {
		t.Fatal(p.Actions)
	}
	for _, v := range []string{"claude", "auto", "slot9", "home", "submit"} {
		if _, e := parseProfile(bytes.Replace(soloDefaults, []byte("attention"), []byte(v), 1)); e == nil {
			t.Fatal(v)
		}
	}
	for _, a := range p.Actions {
		switch a {
		case "codex", "home", "toggle", "capture", "bundle", "undo":
			continue
		}
		keys := shortcut(a, false).keys
		if len(keys) == 0 {
			t.Fatal(a)
		}
		for _, vk := range keys {
			if vk == 13 {
				t.Fatal("unexpected send")
			}
		}
	}
}
func TestBindings(t *testing.T) {
	p, e := parseProfile(defaults)
	if e != nil {
		t.Fatal(e)
	}
	for _, k := range p.Actions {
		switch k {
		case "codex", "claude", "auto", "home", "toggle", "capture", "bundle", "undo":
			continue
		}
		for _, c := range []bool{true, false} {
			v := shortcut(k, c)
			if len(v.keys) == 0 {
				t.Fatal(k)
			}
			for _, key := range v.keys {
				if key == 13 {
					t.Fatal("no auto send")
				}
			}
		}
	}
	for _, key := range []string{"home", "cmd.exe", "unknown"} {
		if _, e = parseProfile(bytes.Replace(defaults, []byte("codex"), []byte(key), 1)); e == nil {
			t.Fatal("bad profile accepted")
		}
	}
	if _, e = parseProfile(bytes.Replace(defaults, []byte("home"), []byte("off"), 1)); e == nil {
		t.Fatal("FN")
	}
}
func TestSignals(t *testing.T) {
	var r []signal
	for i := 0; i < 8; i++ {
		s, ok := readSignal("Claude", strings.NewReader(fmt.Sprintf("{\"session_id\":\"private%d\",\"prompt\":\"private\",\"hook_event_name\":\"StopFailure\"}", i)))
		if !ok || s.State != "오류" || strings.Contains(fmt.Sprint(s), "private") {
			t.Fatal(s)
		}
		r = update(r, s)
	}
	if len(r) != 6 {
		t.Fatal(r)
	}
	v := r[2]
	v.State = "입력 대기"
	r = update(r, v)
	if len(r) != 6 || r[0] != v {
		t.Fatal(r)
	}
	v.State = "닫힘"
	if len(update(r, v)) != 5 {
		t.Fatal("end")
	}
	if _, ok := readSignal("Codex", strings.NewReader("{}")); ok {
		t.Fatal("accepted")
	}
}
func TestHooks(t *testing.T) {
	for _, agent := range []string{"Claude", "Codex"} {
		old := []byte("{\"number\":123456789123456789,\"hooks\":{\"Stop\":[{\"hooks\":[{\"command\":\"keep\"}]}]}}")
		one, e := hookConfig(old, agent, "C:/My Tools/Nova.exe", true)
		if e != nil {
			t.Fatal(e)
		}
		two, _ := hookConfig(one, agent, "C:/My Tools/Nova.exe", true)
		if !bytes.Equal(one, two) {
			t.Fatal("duplicate")
		}
		off, _ := hookConfig(two, agent, "C:/My Tools/Nova.exe", false)
		var buf bytes.Buffer
		json.Compact(&buf, off)
		if !bytes.Contains(buf.Bytes(), []byte("keep")) || !bytes.Contains(buf.Bytes(), []byte("123456789123456789")) || bytes.Contains(off, []byte("Nova.exe")) {
			t.Fatal(string(off))
		}
		if _, err := hookConfig([]byte("invalid"), agent, "abc", true); err == nil {
			t.Fatal("bad config")
		}
	}
}
