package main

import (
	"bytes"
	"crypto/sha256"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"time"
)

//go:embed default.json
var defaults []byte

//go:embed solo.json
var soloDefaults []byte

type Profile struct {
	Version int
	Target  string
	Actions []string
}

func (p Profile) solo() bool { return p.Version == 2 && p.Target == "codex" }
func (p Profile) allows(agent string) bool {
	return agent == "Codex" || (!p.solo() && agent == "Claude")
}
func (p Profile) rgbAgent() string {
	if p.solo() {
		return "Codex"
	}
	return "Claude"
}

var valid = map[string]bool{"off": true}

func init() {
	var p Profile
	json.Unmarshal(defaults, &p)
	for _, a := range p.Actions {
		valid[a] = true
	}
}
func parseProfile(b []byte) (p Profile, err error) {
	bad := errors.New("NOVA KINE 전용 설정 파일을 확인하세요.")
	if len(b) > 16384 || json.Unmarshal(b, &p) != nil || (!p.solo() && (p.Version != 1 || p.Target != "")) || len(p.Actions) != 26 {
		return p, bad
	}
	for i, a := range p.Actions {
		allowed := valid[a]
		if p.solo() {
			allowed = a != "claude" && a != "auto" && (allowed || len(shortcut(a, false).keys) > 0)
		}
		if !allowed || (a == "home") != (i == 3) {
			return p, bad
		}
	}
	return p, nil
}

const (
	ctrl  = 17
	alt   = 18
	shift = 16
)

type chord struct {
	title string
	keys  []int
}

func shortcut(a string, claude bool) chord {
	if strings.HasPrefix(a, "slot") && len(a) == 5 && a[4] >= '1' && a[4] <= '6' {
		title := "최근 대화 "
		if claude {
			title = "터미널 탭 "
		}
		return chord{title + a[4:], []int{ctrl, alt, int(a[4])}}
	}
	both := map[string]chord{"next": {"다음 탭", []int{ctrl, 9}}, "prev": {"이전 탭", []int{ctrl, shift, 9}}, "voice": {"Windows 음성 입력", []int{91, 'H'}}}
	if v, ok := both[a]; ok {
		return v
	}
	if claude {
		return map[string]chord{
			"model": {"모델 메뉴", []int{alt, 'P'}}, "attention": {"할 일 보기", []int{ctrl, 'T'}},
			"review": {"상세 기록", []int{ctrl, 'O'}}, "find": {"기록 검색", []int{ctrl, 'R'}},
			"command": {"터미널 명령 팔레트", []int{ctrl, shift, 'P'}}, "new": {"터미널 새 탭", []int{ctrl, shift, 'T'}},
			"panel": {"화면 다시 그리기", []int{ctrl, 'L'}},
		}[a]
	}
	return map[string]chord{
		"project": {"프로젝트 선택", []int{ctrl, alt, shift, 'O'}}, "effort": {"추론 수준", []int{ctrl, shift, 'M'}},
		"files": {"파일 검색", []int{ctrl, 'P'}}, "side": {"보조 대화", []int{ctrl, alt, 'S'}},
		"model": {"최근 모델", []int{alt, 'M'}}, "attention": {"응답 대기", []int{ctrl, alt, 'A'}},
		"review": {"변경 검토", []int{ctrl, shift, 'G'}}, "find": {"대화 검색", []int{ctrl, 'F'}},
		"command": {"명령 메뉴", []int{ctrl, shift, 'P'}}, "new": {"새 대화", []int{ctrl, 'N'}},
		"panel": {"터미널", []int{ctrl, 192}},
	}[a]
}

type signal struct {
	Agent, ID, State string
	At               int64
}

func readSignal(agent string, input io.Reader) (signal, bool) {
	var h struct {
		SessionID string `json:"session_id"`
		Event     string `json:"hook_event_name"`
		Sub       string `json:"agent_id"`
		Kind      string `json:"notification_type"`
	}
	if (agent != "Codex" && agent != "Claude") || json.NewDecoder(io.LimitReader(input, 4<<20)).Decode(&h) != nil || h.SessionID == "" || h.Sub != "" {
		return signal{}, false
	}
	state := map[string]string{"UserPromptSubmit": "진행", "PermissionRequest": "입력 대기", "PostToolUse": "진행", "Stop": "응답 종료", "Interrupt": "중단", "StopFailure": "오류", "SessionEnd": "닫힘"}[h.Event]
	if h.Event == "Notification" && (h.Kind == "permission_prompt" || h.Kind == "elicitation_dialog" || h.Kind == "idle_prompt") {
		state = "입력 대기"
	}
	if state == "" {
		return signal{}, false
	}
	return signal{agent, fmt.Sprintf("%x", sha256.Sum256([]byte(h.SessionID)))[:8], state, time.Now().UnixMilli()}, true
}
func update(recent []signal, s signal) []signal {
	for i, v := range recent {
		if v.ID == s.ID && v.Agent == s.Agent {
			if v.At > s.At {
				return recent
			}
			recent = append(recent[:i], recent[i+1:]...)
			break
		}
	}
	if s.State == "닫힘" {
		return recent
	}
	return append([]signal{s}, recent[:min(5, len(recent))]...)
}

func configPath(agent string) string {
	home, _ := os.UserHomeDir()
	if agent == "Codex" {
		root := os.Getenv("CODEX_HOME")
		if root == "" {
			root = filepath.Join(home, ".codex")
		}
		return filepath.Join(root, "hooks.json")
	}
	root := os.Getenv("CLAUDE_CONFIG_DIR")
	if root == "" {
		root = filepath.Join(home, ".claude")
	}
	return filepath.Join(root, "settings.json")
}

// Only modify our own standalone hook groups. Existing hooks and settings survive.
func hookConfig(src []byte, agent, exe string, enable bool) ([]byte, error) {
	var root map[string]json.RawMessage
	bad := errors.New("설정 형식을 확인하세요. 원본을 변경하지 않았습니다.")
	if json.Unmarshal(bytes.TrimPrefix(src, []byte{239, 187, 191}), &root) != nil || root == nil {
		return nil, bad
	}
	hooks := map[string]json.RawMessage{}
	if b, ok := root["hooks"]; ok && (json.Unmarshal(b, &hooks) != nil || hooks == nil) {
		return nil, bad
	}
	events := []string{"UserPromptSubmit", "PermissionRequest", "Stop", "SessionEnd", "Interrupt"}
	if agent == "Claude" {
		events = append(events, "StopFailure", "Notification")
	}
	if strings.ContainsAny(exe, "\"%$!&|<>^"+string(rune(96))+"\r\n") {
		return nil, errors.New("특수문자가 없는 폴더에 앱을 두세요.")
	}
	cmd := map[string]any{"type": "command", "command": fmt.Sprintf("\"%s\" --signal %s", filepath.ToSlash(exe), agent), "timeout": 3}
	if agent == "Claude" {
		cmd["command"] = exe
		cmd["args"] = []string{"--signal", agent}
	}
	group, _ := json.Marshal(map[string]any{"hooks": []any{cmd}})
	for _, ev := range events {
		var groups []json.RawMessage
		if b, ok := hooks[ev]; ok && json.Unmarshal(b, &groups) != nil {
			return nil, bad
		}
		keep := groups[:0]
		for _, v := range groups {
			var obj any
			if json.Unmarshal(v, &obj) != nil {
				return nil, bad
			}
			normalized, _ := json.Marshal(obj)
			if !bytes.Equal(normalized, group) {
				keep = append(keep, v)
			}
		}
		if enable {
			keep = append(keep, group)
		}
		if len(keep) > 0 {
			hooks[ev], _ = json.Marshal(keep)
		} else {
			delete(hooks, ev)
		}
	}
	if len(hooks) == 0 {
		delete(root, "hooks")
	} else {
		root["hooks"], _ = json.Marshal(hooks)
	}
	return json.MarshalIndent(root, "", "  ")
}
func save(path string, data []byte) error {
	tmp, e := os.CreateTemp(filepath.Dir(path), ".nova-*")
	if e != nil {
		return e
	}
	defer os.Remove(tmp.Name())
	_, e = tmp.Write(data)
	closeErr := tmp.Close()
	if e != nil {
		return e
	}
	if closeErr != nil {
		return closeErr
	}
	return os.Rename(tmp.Name(), path)
}
func changeHooks(agent, exe string, enable bool) error {
	path := configPath(agent)
	if !filepath.IsAbs(path) || strings.HasPrefix(path, `\\`) || strings.HasPrefix(exe, `\\`) {
		return errors.New("로컬 설정 경로가 필요합니다.")
	}
	old, e := os.ReadFile(path)
	fresh := os.IsNotExist(e)
	if fresh {
		if !enable {
			return nil
		}
		old = []byte("{}")
	} else if e != nil {
		return e
	}
	out, e := hookConfig(old, agent, exe, enable)
	if e != nil {
		return e
	}
	if bytes.Equal(out, old) {
		return nil
	}
	if fresh {
		if e = os.MkdirAll(filepath.Dir(path), 0700); e != nil {
			return e
		}
	} else {
		if e = save(path+fmt.Sprintf(".nova-%d.bak", time.Now().UnixNano()), old); e != nil {
			return e
		}
		if check, e := os.ReadFile(path); e != nil || !bytes.Equal(check, old) {
			return errors.New("설정 변경 감지. 다시 시도하세요.")
		}
	}
	return save(path, out)
}
