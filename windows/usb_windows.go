package main

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

var errDevice = errors.New("LK-KINE USB 1대 연결 · VIA 창 닫기")

func systemDLL(name string) *syscall.LazyDLL {
	var dir [1024]uint16
	n := call(kernel, "GetSystemDirectoryW", uintptr(unsafe.Pointer(&dir[0])), uintptr(len(dir)))
	if n == 0 || n >= uintptr(len(dir)) {
		return nil
	}
	lib := syscall.NewLazyDLL(filepath.Join(syscall.UTF16ToString(dir[:]), name))
	if lib.Load() != nil {
		return nil
	}
	return lib
}

var cfgDLL = systemDLL("cfgmgr32.dll")
var hidDLL = systemDLL("hid.dll")

func hidPaths() []string {
	cfg := cfgDLL
	hid := hidDLL
	if cfg == nil || hid == nil {
		return nil
	}
	var guid syscall.GUID
	call(hid, "HidD_GetHidGuid", uintptr(unsafe.Pointer(&guid)))
	var n uint32
	if call(cfg, "CM_Get_Device_Interface_List_SizeW", uintptr(unsafe.Pointer(&n)), uintptr(unsafe.Pointer(&guid)), 0, 0) != 0 || n < 2 || n > 1<<21 {
		return nil
	}
	list := make([]uint16, n)
	if call(cfg, "CM_Get_Device_Interface_ListW", uintptr(unsafe.Pointer(&guid)), 0, uintptr(unsafe.Pointer(&list[0])), uintptr(n), 0) != 0 {
		return nil
	}
	var paths []string
	start := 0
	for j, c := range list {
		if c == 0 {
			if j == start {
				break
			}
			paths = append(paths, syscall.UTF16ToString(list[start:j]))
			start = j + 1
		}
	}
	return paths
}
func isRaw(h syscall.Handle) bool {
	hid := hidDLL
	if hid == nil {
		return false
	}
	var a struct {
		Size                     uint32
		Vendor, Product, Version uint16
	}
	a.Size = uint32(unsafe.Sizeof(a))
	if call(hid, "HidD_GetAttributes", uintptr(h), uintptr(unsafe.Pointer(&a)))&255 == 0 || a.Vendor != 0x36b0 || a.Product != 0x3124 {
		return false
	}
	var data uintptr
	if call(hid, "HidD_GetPreparsedData", uintptr(h), uintptr(unsafe.Pointer(&data)))&255 == 0 {
		return false
	}
	defer call(hid, "HidD_FreePreparsedData", data)
	var caps [32]uint16
	if uint32(call(hid, "HidP_GetCaps", data, uintptr(unsafe.Pointer(&caps[0])))) != 0x110000 {
		return false
	}
	return caps[0] == 0x61 && caps[1] == 0xff60 && caps[2] == 33 && caps[3] == 33
}
func openRaw() (*os.File, error) {
	var result *os.File
	for _, path := range hidPaths() {
		if !strings.Contains(strings.ToLower(path), "vid_36b0&pid_3124") {
			continue
		}
		h, e := syscall.CreateFile(wide(path), syscall.GENERIC_READ|syscall.GENERIC_WRITE, 0, nil, syscall.OPEN_EXISTING, syscall.FILE_FLAG_OVERLAPPED, 0)
		if e != nil {
			continue
		}
		if !isRaw(h) {
			syscall.CloseHandle(h)
			continue
		}
		if result != nil {
			result.Close()
			syscall.CloseHandle(h)
			return nil, errDevice
		}
		result = os.NewFile(uintptr(h), "LK-KINE")
	}
	if result == nil {
		return nil, errDevice
	}
	return result, nil
}
func transaction(f *os.File) exchangeFunc {
	return func(p packet) (packet, error) {
		var buf [33]byte
		copy(buf[1:], p[:])
		if e := f.SetDeadline(time.Now().Add(850 * time.Millisecond)); e != nil {
			return packet{}, errors.New("HID 시간 제한 지원 필요")
		}
		if n, e := f.Write(buf[:]); e != nil || n != 33 {
			return packet{}, errors.New("USB 쓰기 실패")
		}
		buf = [33]byte{}
		if n, e := f.Read(buf[:]); e != nil || n != 33 || buf[0] != 0 {
			return packet{}, errors.New("USB 응답 확인 실패")
		}
		return packet(buf[1:]), nil
	}
}
