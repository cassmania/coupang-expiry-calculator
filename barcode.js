// 메뉴 전환, 바코드 입력·스캔·저장. 저장은 이 기기의 localStorage에만 합니다(서버 전송 없음).
(function () {
    const KEY = "coupang-barcodes-v1";
    const MAX_ITEMS = 300; // 목록이 끝없이 쌓이지 않게 하는 상한
    const $ = (id) => document.getElementById(id);
    const views = { calc: $("viewCalc"), barcode: $("viewBarcode") };
    const tabs = { calc: $("tabCalc"), barcode: $("tabBarcode") };
    const code = $("bcCode"), nameInput = $("bcName"), preview = $("bcPreview"), msg = $("bcMsg");
    const list = $("bcList"), emptyNote = $("bcEmpty"), count = $("bcCount");
    const scanner = $("bcScanner"), video = $("bcVideo"), scanHint = $("bcScanHint");
    let scanFormat = ""; // 스캔으로 들어온 값의 형식(저장용 표시)
    let stopScan = null;

    // ---- 메뉴 ----
    function showView(view) {
        if (!views[view]) view = "calc";
        for (const k in views) {
            views[k].hidden = k !== view;
            tabs[k].setAttribute("aria-selected", String(k === view));
        }
        $("pageTitle").textContent = view === "barcode" ? "바코드 생성기" : "유통기한 계산기";
        if (view !== "barcode") closeScanner();
        if (location.hash !== (view === "barcode" ? "#barcode" : "") && !(view === "calc" && !location.hash)) {
            history.replaceState(null, "", view === "barcode" ? "#barcode" : location.pathname + location.search);
        }
    }
    for (const k in tabs) tabs[k].addEventListener("click", () => showView(k));
    window.addEventListener("hashchange", () => showView(location.hash === "#barcode" ? "barcode" : "calc"));

    // ---- 저장소 ----
    function load() {
        try {
            const v = JSON.parse(localStorage.getItem(KEY) || "[]");
            return Array.isArray(v) ? v : [];
        } catch (e) { return []; }
    }
    function save(items) {
        try { localStorage.setItem(KEY, JSON.stringify(items)); return true; } catch (e) { return false; }
    }

    function say(text, bad) {
        msg.textContent = text;
        msg.style.color = bad ? "#c81e1e" : "";
    }

    // ---- 미리보기 ----
    function renderBars(target, value, height) {
        const enc = window.BarcodeEncode.encode(value);
        if (!enc) return null;
        target.innerHTML = window.BarcodeEncode.toSvg(enc.bits, height);
        return enc;
    }
    function updatePreview() {
        const value = code.value.trim();
        if (!value) { preview.hidden = true; preview.textContent = ""; return; }
        preview.hidden = false;
        preview.textContent = "";
        const box = document.createElement("div");
        const enc = renderBars(box, value, 64);
        if (enc) {
            const num = document.createElement("p");
            num.className = "bc-num";
            num.textContent = enc.code + (enc.code !== value ? " (검증 숫자 추가)" : "");
            preview.append(box, num);
        } else {
            const note = document.createElement("p");
            note.className = "bc-note";
            note.textContent = "영문·숫자·기호만 막대로 그릴 수 있어요. 이 값은 번호만 저장됩니다.";
            preview.append(note);
        }
    }
    code.addEventListener("input", () => { scanFormat = ""; say(""); updatePreview(); });

    // ---- 저장·목록 ----
    function saveCurrent() {
        let value = code.value.trim();
        if (!value) { say("바코드 번호를 입력하거나 스캔하세요.", true); code.focus(); return; }
        const enc = window.BarcodeEncode.encode(value);
        if (enc) value = enc.code; // 12자리 입력은 검증 숫자가 붙은 13자리로 저장
        const items = load();
        const dup = items.find((it) => it.code === value);
        if (dup) { say("이미 저장된 바코드입니다.", true); renderList(value); return; }
        if (items.length >= MAX_ITEMS) { say("최대 " + MAX_ITEMS + "개까지 저장할 수 있어요. 오래된 항목을 지워 주세요.", true); return; }
        items.unshift({ code: value, name: nameInput.value.trim(), format: scanFormat || (enc ? enc.format : "TEXT"), at: Date.now() });
        if (!save(items)) { say("저장 공간이 막혀 저장하지 못했습니다.", true); return; }
        code.value = ""; nameInput.value = ""; scanFormat = "";
        updatePreview();
        say("저장했습니다.");
        renderList(value);
    }

    function fmtDate(t) {
        const x = new Date(t);
        return (x.getMonth() + 1) + "/" + x.getDate();
    }

    function renderList(flashCode) {
        const items = load();
        list.textContent = "";
        count.textContent = items.length ? "(" + items.length + ")" : "";
        emptyNote.hidden = items.length > 0;
        for (const it of items) {
            const li = document.createElement("li");
            li.className = "bc-item" + (it.code === flashCode ? " flash" : "");
            const head = document.createElement("div");
            head.className = "bc-head";
            const title = document.createElement("span");
            title.className = "bc-title";
            title.textContent = it.name; // 이름이 없으면 위쪽 번호는 비우고 아래 번호만 보여줍니다
            const date = document.createElement("span");
            date.className = "bc-date";
            date.textContent = fmtDate(it.at);
            head.append(title, date);
            li.append(head);
            const bars = document.createElement("div");
            if (renderBars(bars, it.code, 64)) li.append(bars);
            const num = document.createElement("p");
            num.className = "bc-num bc-note";
            num.style.cssText = "text-align:center;margin-top:4px;word-break:break-all";
            num.textContent = it.code;
            li.append(num);
            const acts = document.createElement("div");
            acts.className = "bc-actions";
            const copy = document.createElement("button");
            copy.type = "button"; copy.className = "mini"; copy.textContent = "번호 복사";
            copy.addEventListener("click", async () => {
                try { await navigator.clipboard.writeText(it.code); say("번호를 복사했습니다."); }
                catch (e) { say("복사할 수 없습니다. 브라우저 권한을 확인해 주세요.", true); }
            });
            const del = document.createElement("button");
            del.type = "button"; del.className = "mini danger"; del.textContent = "삭제";
            del.addEventListener("click", () => {
                if (!confirm("이 바코드를 삭제할까요?")) return;
                save(load().filter((x) => x.code !== it.code));
                renderList();
            });
            acts.append(copy, del);
            li.append(acts);
            list.append(li);
        }
    }

    // ---- 카메라 스캔 ----
    function loadZXing() {
        // 브라우저 내장 인식기가 없을 때(아이폰 등)만 내려받아 쓰고, 이후엔 서비스 워커가 보관합니다.
        if (window.ZXing) return Promise.resolve();
        return new Promise((resolve, reject) => {
            const s = document.createElement("script");
            s.src = "./assets/vendor/zxing.min.js";
            s.onload = resolve;
            s.onerror = () => reject(new Error("zxing"));
            document.head.append(s);
        });
    }

    function onScanned(text, format) {
        closeScanner();
        scanFormat = (format || "").replace(/_/g, "-").toUpperCase();
        code.value = text;
        updatePreview();
        say("스캔했습니다. 확인 후 저장을 누르세요.");
        if (navigator.vibrate) navigator.vibrate(60);
        nameInput.focus();
    }

    function closeScanner() {
        if (stopScan) { stopScan(); stopScan = null; }
        scanner.hidden = true;
    }

    async function openScanner() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            say("이 브라우저는 카메라를 지원하지 않습니다. 번호를 직접 입력하세요.", true);
            return;
        }
        // 카카오톡 안 브라우저는 카메라 권한이 막힐 수 있어 외부 브라우저 안내를 덧붙입니다.
        const inKakao = /kakaotalk/i.test(navigator.userAgent);
        scanner.hidden = false;
        scanHint.textContent = "카메라를 켜는 중...";
        try {
            if ("BarcodeDetector" in window) {
                const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
                video.srcObject = stream;
                await video.play();
                const detector = new window.BarcodeDetector();
                let busy = false;
                const timer = setInterval(async () => {
                    if (busy || video.readyState < 2) return;
                    busy = true;
                    try {
                        const found = await detector.detect(video);
                        if (found.length) onScanned(found[0].rawValue, found[0].format);
                    } catch (e) { /* 프레임 하나 실패는 무시하고 다음 프레임에서 다시 */ }
                    busy = false;
                }, 250); // 4회/초면 충분하고 배터리 소모가 적음
                stopScan = () => { clearInterval(timer); stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; };
            } else {
                await loadZXing();
                const reader = new window.ZXing.BrowserMultiFormatReader();
                await reader.decodeFromConstraints({ video: { facingMode: { ideal: "environment" } }, audio: false }, video, (res) => {
                    if (res) onScanned(res.getText(), window.ZXing.BarcodeFormat[res.getBarcodeFormat()]);
                });
                stopScan = () => reader.reset();
            }
            scanHint.textContent = "바코드나 QR코드를 화면 가운데에 맞추세요";
        } catch (e) {
            closeScanner();
            say(inKakao ? "카카오톡 안에서는 카메라가 막힐 수 있어요. 홈 화면에 추가한 앱이나 Chrome·Safari에서 열어 주세요."
                : "카메라를 켤 수 없습니다. 권한을 허용했는지 확인하거나 번호를 직접 입력하세요.", true);
        }
    }

    $("bcScanBtn").addEventListener("click", () => (scanner.hidden ? openScanner() : closeScanner()));
    $("bcScanStop").addEventListener("click", closeScanner);
    $("bcSaveBtn").addEventListener("click", saveCurrent);
    code.addEventListener("keydown", (e) => { if (e.key === "Enter") saveCurrent(); });
    nameInput.addEventListener("keydown", (e) => { if (e.key === "Enter") saveCurrent(); });
    document.addEventListener("visibilitychange", () => { if (document.hidden) closeScanner(); });

    // ---- 링크 공유(카카오톡 등 공유 시트) ----
    const shareBtn = $("shareLinkButton");
    if (navigator.share && !/kakaotalk/i.test(navigator.userAgent)) {
        shareBtn.hidden = false;
        shareBtn.addEventListener("click", () => {
            const url = location.origin + location.pathname;
            navigator.share({ title: "쿠팡 유통기한 계산기 · 바코드 생성기", text: "유통기한 계산과 바코드 저장", url }).catch(() => {});
        });
    }

    renderList();
    showView(location.hash === "#barcode" ? "barcode" : "calc");
})();
