/* ════════════════════════════════════════════════════════════════════
 * kepler.js — إضافة «قوانين كبلر الثلاثة»
 * العقد (نفس pendulum/projectile): window.MCPlugins.kepler = { mount, W, H }
 *   mount(host, opts) → { el, W, destroy, reset, getState, setState, advance }
 *   opts = { editable, onChange, onScale, onDragStart, onResizeStart, onRotateStart }
 *     editable:false = عرض فقط (للطالب): تُخفى أدوات التحكم والمقابض وتُعرض البيانات نصًّا بلا إطارات
 * الحالة (JSON بسيط يصلح للبث): { mode, a, e, speed, run }
 *   mode  = 1 (المدارات إهليلجية) | 2 (مساحات متساوية في أزمنة متساوية) | 3 (T² ∝ a³)
 *   a     = نصف المحور الأكبر (و.ف AU) · e = الاختلاف المركزي · speed = سنوات محاكاة لكل ثانية حقيقية
 * الفيزياء: حلّ معادلة كبلر M = E − e·sinE (نيوتن) فالموضع دقيق (لا تكامل عددي)؛ T = a^1.5 سنة (كتلة الشمس = 1)
 * ════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    window.MCPlugins = window.MCPlugins || {};
    const W = 620, H = 460, TAU = Math.PI * 2;
    const DEF = { mode: 1, a: 1.5, e: 0.6, speed: 0.25, run: true };
    /* [ك1] كواكب المجموعة الشمسية للقانون الثالث: [الاسم, a بالوحدة الفلكية] */
    const PLN = [['عطارد', 0.387], ['الزهرة', 0.723], ['الأرض', 1], ['المريخ', 1.524], ['المشتري', 5.203], ['زحل', 9.537]];
    const NSEC = 12;   /* [ك2] عدد القطاعات المتساوية الزمن في القانون الثاني */

    const CSS = '.mcp-kep{position:absolute;width:' + W + 'px;box-sizing:border-box;direction:rtl;font:700 13px Cairo,Tahoma,sans-serif;color:#f3e6c4;border:1px dashed rgba(253,186,116,.55);border-radius:10px;background:transparent;pointer-events:none}' +
        '.mcp-kep *{box-sizing:border-box}' +
        '.mcp-kep canvas{display:block;width:100%;height:' + H + 'px;pointer-events:auto;cursor:move}' +
        /* المعطيات أعلى يسار الرسم والاستنتاجات أعلى يمينه (س = قيمة، بلا إطارات) */
        '.mcp-kep .gv,.mcp-kep .rs{position:absolute;top:6px;display:flex;flex-direction:column;align-items:flex-start;gap:1px;font:700 12.5px/1.45 Cairo,Tahoma,sans-serif;direction:ltr;unicode-bidi:isolate;color:#fde68a;pointer-events:none;z-index:1}.mcp-kep .gv{left:10px}.mcp-kep:not(.ro) .gv{pointer-events:auto}.mcp-kep .rs{right:10px}.mcp-kep .gv b,.mcp-kep .rs b{color:#fff7ed;font-variant-numeric:tabular-nums}' +
        '.mcp-kep .ct{display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap;padding:6px 8px 8px;pointer-events:auto}.mcp-kep label{display:inline-flex;align-items:center;gap:5px;cursor:default}' +
        '.mcp-kep input[type=range]{width:90px;accent-color:#fdba74;cursor:pointer}' +
        '.mcp-kep input[type=number]{width:58px;height:22px;padding:0 3px;border:1px solid rgba(253,186,116,.6);border-radius:5px;background:transparent;color:#fff7ed;font:700 12px Cairo,sans-serif;text-align:center;direction:ltr}' +
        '.mcp-kep button{height:26px;min-width:30px;padding:0 9px;border:1px solid rgba(253,186,116,.6);border-radius:6px;background:transparent;color:#fdba74;font:700 12px Cairo,sans-serif;cursor:pointer}.mcp-kep button:hover{background:rgba(253,186,116,.2);color:#fff7ed}.mcp-kep button.on{background:rgba(253,186,116,.3);color:#fff7ed;border-color:#fdba74}' +
        '.mcp-kep .kp-h{position:absolute;width:10px;height:10px;background:#fde68a;border:1px solid #92400e;border-radius:2px;pointer-events:auto;z-index:3}' +
        '.mcp-kep .kp-h[data-c=nw]{left:-6px;top:-6px;cursor:nwse-resize}.mcp-kep .kp-h[data-c=se]{right:-6px;bottom:-6px;cursor:nwse-resize}' +
        '.mcp-kep .kp-h[data-c=ne]{right:-6px;top:-6px;cursor:nesw-resize}.mcp-kep .kp-h[data-c=sw]{left:-6px;bottom:-6px;cursor:nesw-resize}' +
        '.mcp-kep .kp-rot{position:absolute;left:50%;top:-26px;margin-left:-6px;width:12px;height:12px;border-radius:50%;background:#38bdf8;border:1px solid #0c4a6e;pointer-events:auto;cursor:grab;z-index:3}' +
        '.mcp-kep .kp-rot:before{content:"";position:absolute;left:50%;top:12px;width:1px;height:14px;background:#38bdf8}' +
        '.mcp-kep.ro .kp-h,.mcp-kep.ro .kp-rot,.mcp-kep.ro .ct{display:none}.mcp-kep.ro canvas{cursor:default}.mcp-kep.ro{border-color:transparent}';

    function mount(host, opts) {
        opts = opts || {};
        const ed = !!opts.editable;
        if (!document.getElementById('mcpKepCss')) { const s = document.createElement('style'); s.id = 'mcpKepCss'; s.textContent = CSS; document.head.appendChild(s); }

        const el = document.createElement('div');
        el.className = 'mcp-kep' + (ed ? '' : ' ro');
        el.innerHTML =
            '<i class="kp-h" data-c="nw"></i><i class="kp-h" data-c="ne"></i><i class="kp-h" data-c="sw"></i><i class="kp-h" data-c="se"></i><i class="kp-rot"></i>' +
            '<canvas width="' + W * 2 + '" height="' + H * 2 + '"></canvas><div class="gv"></div><div class="rs"></div>' +
            (ed ? '<div class="ct">' +
                '<button data-m="1" title="القانون الأول">القانون 1</button><button data-m="2" title="القانون الثاني">القانون 2</button><button data-m="3" title="القانون الثالث">القانون 3</button>' +
                '<label>a (AU)<input type="range" data-k="a" min="0.3" max="10" step="0.05"><input type="number" data-k="a" step="any"></label>' +
                '<label>e<input type="range" data-k="e" min="0" max="0.95" step="0.01"><input type="number" data-k="e" step="any"></label>' +
                '<label>السرعة<input type="range" data-k="speed" min="0.02" max="3" step="0.01"><input type="number" data-k="speed" step="any"></label>' +
                '<button data-a="run" title="تشغيل/إيقاف">⏯</button><button data-a="stop" title="Stop — إيقاف الحركة والعودة للحضيض">⏹</button><button data-a="reset" title="إعادة من الحضيض">↺</button></div>' : '');
        host.appendChild(el);
        const cv = el.querySelector('canvas'), cx = cv.getContext('2d'), gv = el.querySelector('.gv'), rs = el.querySelector('.rs'), ctl = el.querySelector('.ct');   /* لوحة التحكم تُنقل لنافذة المدرس */

        /* ▶ [1] الحالة والفيزياء */
        const st = Object.assign({}, DEF);
        let M = 0;   /* الشذوذ الوسطي (rad) — يبدأ من الحضيض */
        const period = () => Math.pow(st.a, 1.5);                         /* قانون كبلر الثالث بوحدات AU/سنة */
        const semiB = () => st.a * Math.sqrt(1 - st.e * st.e);
        function solveE(m, e) {                                           /* معادلة كبلر M = E − e·sinE */
            m = ((m % TAU) + TAU) % TAU; let E = e < 0.8 ? m : Math.PI;
            for (let i = 0; i < 30; i++) { const d = (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-12) break; }
            return E;
        }
        /* الموضع (و.ف) نسبةً إلى الشمس عند البؤرة: الحضيض على اليمين */
        function pos(m) { const E = solveE(m, st.e); return { x: st.a * (Math.cos(E) - st.e), y: -semiB() * Math.sin(E), E: E }; }
        function reset() { M = 0; }

        /* ▶ [2] الرسم */
        const scale = () => Math.min(70, 285 / st.a, 190 / semiB());
        const CX = W / 2, CY = H / 2 + 22;
        function sun(x, y) { const g = cx.createRadialGradient(x, y, 1, x, y, 12); g.addColorStop(0, '#fff7c2'); g.addColorStop(1, '#f59e0b'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, 9, 0, TAU); cx.fill(); }
        function line(x1, y1, x2, y2, c, w, dash) { cx.strokeStyle = c; cx.lineWidth = w; cx.setLineDash(dash || []); cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x2, y2); cx.stroke(); cx.setLineDash([]); }
        function ellipsePath(s, ox, oy) {
            cx.beginPath(); for (let i = 0; i <= 120; i++) { const E = i / 120 * TAU, x = ox + st.a * Math.cos(E) * s, y = oy - semiB() * Math.sin(E) * s; i ? cx.lineTo(x, y) : cx.moveTo(x, y); }
        }
        let view = null;   /* [ك6] منظور آخر رسم (للسحب اليدوي) */
        function draw() {
            cx.setTransform(2, 0, 0, 2, 0, 0); cx.clearRect(0, 0, W, H);
            cx.font = '700 12px Cairo,Tahoma,sans-serif'; cx.textAlign = 'center';
            if (st.mode === 3) { drawLaw3(); return; }
            const s = scale(), c = st.a * st.e, ox = CX + c * s, oy = CY;   /* ox,oy = موضع الشمس (البؤرة F₁ يمين المركز لأن الحضيض على اليمين) */
            const P = (p) => ({ x: ox + p.x * s, y: oy + p.y * s });
            view = { s: s, ox: ox, oy: oy, P: P };
            const cen = { x: ox - c * s, y: oy };                              /* مركز الإهليلج */
            const f2 = { x: ox - 2 * c * s, y: oy };                           /* البؤرة الثانية الفارغة */
            if (st.mode === 2) {
                /* [ك3] قطاعات متساوية الزمن (ΔM ثابت) → مساحات متساوية */
                for (let k = 0; k < NSEC; k++) {
                    cx.fillStyle = k % 2 ? 'rgba(56,189,248,.20)' : 'rgba(253,224,71,.16)'; cx.beginPath(); cx.moveTo(ox, oy);
                    for (let j = 0; j <= 14; j++) { const q = P(pos((k + j / 14) * TAU / NSEC)); cx.lineTo(q.x, q.y); } cx.closePath(); cx.fill();
                    const q = P(pos(k * TAU / NSEC)); line(ox, oy, q.x, q.y, 'rgba(255,255,255,.25)', 1);
                }
                /* القطاع الذي مسحه الكوكب في آخر T/12 */
                cx.fillStyle = 'rgba(134,239,172,.55)'; cx.beginPath(); cx.moveTo(ox, oy);
                for (let j = 0; j <= 14; j++) { const q = P(pos(M - TAU / NSEC * (1 - j / 14))); cx.lineTo(q.x, q.y); } cx.closePath(); cx.fill();
            }
            ellipsePath(s, cen.x, cen.y); cx.strokeStyle = 'rgba(147,197,253,.9)'; cx.lineWidth = 1.6; cx.stroke();
            const pl = P(pos(M));
            if (st.mode === 1) {
                line(cen.x - st.a * s, oy, cen.x + st.a * s, oy, 'rgba(255,255,255,.18)', 1, [4, 4]);
                line(ox, oy, pl.x, pl.y, '#fde68a', 1.6); line(f2.x, f2.y, pl.x, pl.y, '#86efac', 1.6);
                cx.fillStyle = '#86efac'; cx.beginPath(); cx.arc(f2.x, f2.y, 3.5, 0, TAU); cx.fill();
                cx.fillStyle = '#e5e7eb'; cx.fillText('F₂', f2.x, f2.y - 8); cx.fillText('F₁', ox, oy + 22);
            } else { line(ox, oy, pl.x, pl.y, '#fde68a', 1.4); }
            sun(ox, oy);
            cx.fillStyle = '#38bdf8'; cx.beginPath(); cx.arc(pl.x, pl.y, 6, 0, TAU); cx.fill(); cx.strokeStyle = '#e0f2fe'; cx.lineWidth = 1.2; cx.stroke();
            cx.fillStyle = '#e5e7eb';
            cx.fillText('الحضيض', cen.x + st.a * s, oy + 16); cx.fillText('الأوج', cen.x - st.a * s, oy + 16);
        }
        /* [ك4] القانون الثالث: لوغاريتمي T مقابل a — خط مستقيم ميله 1.5 */
        function drawLaw3() {
            const X0 = 78, X1 = W - 28, Y0 = H - 54, Y1 = 170, la0 = Math.log10(0.3), la1 = Math.log10(12), lt0 = Math.log10(0.1), lt1 = Math.log10(45);
            view = { law3: true, X0: X0, X1: X1, la0: la0, la1: la1 };
            const X = a => X0 + (Math.log10(a) - la0) / (la1 - la0) * (X1 - X0), Y = t => Y0 - (Math.log10(t) - lt0) / (lt1 - lt0) * (Y0 - Y1);
            cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.lineWidth = 1; cx.strokeRect(X0, Y1, X1 - X0, Y0 - Y1);
            cx.fillStyle = '#cbd5e1'; cx.font = '600 11px Cairo,sans-serif';
            [0.5, 1, 2, 5, 10].forEach(a => { line(X(a), Y1, X(a), Y0, 'rgba(255,255,255,.08)', 1); cx.fillText(a, X(a), Y0 + 14); });
            [0.1, 1, 10].forEach(t => { line(X0, Y(t), X1, Y(t), 'rgba(255,255,255,.08)', 1); cx.textAlign = 'right'; cx.fillText(t, X0 - 6, Y(t) + 4); cx.textAlign = 'center'; });
            cx.font = '700 12px Cairo,sans-serif'; cx.fillText('a (AU) — نصف المحور الأكبر', (X0 + X1) / 2, Y0 + 32);
            cx.save(); cx.translate(18, (Y0 + Y1) / 2); cx.rotate(-Math.PI / 2); cx.fillText('T (سنة) — زمن الدورة', 0, 0); cx.restore();
            line(X(0.3), Y(Math.pow(0.3, 1.5)), X(12), Y(Math.pow(12, 1.5)), 'rgba(147,197,253,.9)', 1.6);
            PLN.forEach(p => { const x = X(p[1]), y = Y(Math.pow(p[1], 1.5)); cx.fillStyle = '#86efac'; cx.beginPath(); cx.arc(x, y, 4, 0, TAU); cx.fill(); cx.fillStyle = '#e5e7eb'; cx.textAlign = 'left'; cx.fillText(p[0], x + 7, y + 14); cx.textAlign = 'center'; });
            const x = X(st.a), y = Y(period()); view.dot = { x: x, y: y };
            line(x, y, x, Y0, 'rgba(253,224,71,.6)', 1, [4, 3]); line(X0, y, x, y, 'rgba(253,224,71,.6)', 1, [4, 3]);
            cx.fillStyle = '#fde047'; cx.beginPath(); cx.arc(x, y, 6, 0, TAU); cx.fill(); cx.strokeStyle = '#fff7ed'; cx.lineWidth = 1.2; cx.stroke();
        }
        /* ▶ [3] القراءات: معطيات (يسار) واستنتاجات (يمين) بصيغة س = قيمة */
        const f = (v, d) => '<b>' + (+v).toFixed(d) + '</b>';
        /* [ك5] المعطيات أعلى يسار الرسم: نص للطالب، وحقول رقمية قابلة للتحرير عند المدرس فقط. rows = [[رمز, قيمة, وحدة, مفتاح|null, خانات]] */
        function renderGv(rows) {
            const sig = st.mode + ':' + rows.map(r => r[0] + (r[3] ? '*' : '')).join('|');
            if (!ed) { gv.innerHTML = rows.map(r => '<span>' + r[0] + ' = <b>' + (+r[1]).toFixed(r[4] == null ? 2 : r[4]) + '</b>' + (r[2] ? ' ' + r[2] : '') + '</span>').join(''); return; }
            if (gv.dataset.sig !== sig) {
                gv.dataset.sig = sig;
                gv.innerHTML = rows.map(r => '<span>' + r[0] + ' = ' + (r[3] ? '<input type="number" step="any" data-g="' + r[3] + '" title="تحرير القيمة (للمدرس فقط)">' : '<b></b>') + (r[2] ? ' ' + r[2] : '') + '</span>').join('');
            }
            rows.forEach((r, i) => {
                const sp = gv.children[i];
                if (r[3]) { const inp = sp.querySelector('input'); if (inp !== document.activeElement) inp.value = +(+r[1]).toFixed(3); } else sp.querySelector('b').textContent = (+r[1]).toFixed(r[4] == null ? 2 : r[4]);
            });
        }
        function readouts() {
            const a = st.a, e = st.e, b = semiB(), T = period(), p = pos(M), r = Math.hypot(p.x, p.y);
            const v = Math.sqrt(Math.max(0, 2 / r - 1 / a));               /* فيس-فيفا: v² = 4π²(2/r − 1/a) بوحدات AU/yr (GM=4π²) */
            const vAU = v * TAU, h = TAU * a * b / T;                      /* h = r·v⊥ = 2πab/T = العزم الزاوي النوعي (ثابت) */
            let R = '';
            renderGv(st.mode !== 3 ? [['a', a, 'AU', 'a', 2], ['e', e, '', 'e', 2], ['b', b, 'AU', null, 3]] : [['a', a, 'AU', 'a', 2], ['M☉', 1, '', null, 0]]);
            if (st.mode === 1) {
                R = '<span>r₁ = ' + f(r, 3) + ' AU</span><span>r₂ = ' + f(2 * a - r, 3) + ' AU</span><span>r₁ + r₂ = ' + f(2 * a, 3) + ' AU</span>' +
                    '<span>q = a(1−e) = ' + f(a * (1 - e), 3) + ' AU</span><span>Q = a(1+e) = ' + f(a * (1 + e), 3) + ' AU</span><span>T = ' + f(T, 3) + ' yr</span>';
            } else if (st.mode === 2) {
                const A12 = Math.PI * a * b / NSEC;
                R = '<span>r = ' + f(r, 3) + ' AU</span><span>v = ' + f(vAU, 2) + ' AU/yr</span><span>r·v⊥ = ' + f(h, 3) + ' AU²/yr</span>' +
                    '<span>dA/dt = ' + f(h / 2, 3) + ' AU²/yr</span><span>A(T/12) = ' + f(A12, 3) + ' AU²</span><span>T = ' + f(T, 3) + ' yr</span>';
            } else {
                R = '<span>T = ' + f(T, 3) + ' yr</span><span>T² = ' + f(T * T, 3) + ' yr²</span><span>a³ = ' + f(a * a * a, 3) + ' AU³</span><span>T²/a³ = ' + f(T * T / (a * a * a), 3) + '</span>';
            }
            rs.innerHTML = R;
        }
        /* ▶ [4] لوحة التحكم (المدرس) */
        function syncUI() {
            el.querySelectorAll('[data-k]').forEach(i => { if (i === document.activeElement) return; i.value = i.type === 'number' ? +(+st[i.dataset.k]).toFixed(3) : st[i.dataset.k]; });
            el.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('on', +b.dataset.m === st.mode));
        }
        if (ed) {
            ['mousedown', 'pointerdown', 'touchstart', 'click', 'dblclick'].forEach(ev => el.addEventListener(ev, e => e.stopPropagation()));
            el.querySelectorAll('.kp-h').forEach(h => h.addEventListener('mousedown', e => { e.preventDefault(); opts.onResizeStart && opts.onResizeStart(e); }));
            el.querySelector('.kp-rot').addEventListener('mousedown', e => { e.preventDefault(); opts.onRotateStart && opts.onRotateStart(e); });
            el.addEventListener('mousedown', e => { if (e.target.closest('input,button,label,.ct')) return; e.preventDefault(); opts.onDragStart && opts.onDragStart(e); });
            el.addEventListener('wheel', e => { if (e.target.closest('input,button,label,.ct')) return; e.preventDefault(); opts.onScale && opts.onScale(e.deltaY < 0 ? 0.1 : -0.1); }, { passive: false });
            const setParam = (k, raw) => {   /* مشترك: لوحة التحكم + المعطيات المحرَّرة على الرسم */
                if (!k || raw === '' || !isFinite(+raw)) return;
                const LIM = { a: [0.3, 10], e: [0, 0.95], speed: [0.02, 3] }[k]; if (!LIM) return;
                st[k] = Math.max(LIM[0], Math.min(LIM[1], +raw)); syncUI(); opts.onChange && opts.onChange(getState());
            };
            ctl.addEventListener('input', e => setParam(e.target.dataset && e.target.dataset.k, e.target.value));
            gv.addEventListener('input', e => setParam(e.target.dataset && e.target.dataset.g, e.target.value));
            /* [ك7] عند التوقف: اسحب الكوكب (قانون 1 و2) بيدك إلى موضع معين فيبقى فيه لالتقاط النتائج، أو النقطة الصفراء (قانون 3) لتغيير a */
            const toLocal = ev => { const r = cv.getBoundingClientRect(); return { x: (ev.clientX - r.left) / r.width * W, y: (ev.clientY - r.top) / r.height * H }; };
            cv.addEventListener('mousedown', e => {
                if (st.run || !view) return;
                const p = toLocal(e);
                const at = view.law3 ? view.dot : view.P(pos(M));
                if (!at || Math.hypot(p.x - at.x, p.y - at.y) > 18) return;
                e.preventDefault(); e.stopPropagation();
                const mv = ev => {
                    const q = toLocal(ev);
                    if (view.law3) { st.a = Math.max(0.3, Math.min(10, Math.pow(10, view.la0 + (q.x - view.X0) / (view.X1 - view.X0) * (view.la1 - view.la0)))); syncUI(); }
                    else {
                        const nu = Math.atan2(-(q.y - view.oy) / view.s, (q.x - view.ox) / view.s);   /* الزاوية الحقيقية من الشمس */
                        const E = 2 * Math.atan2(Math.sqrt(1 - st.e) * Math.sin(nu / 2), Math.sqrt(1 + st.e) * Math.cos(nu / 2));
                        M = E - st.e * Math.sin(E);
                    }
                    opts.onChange && opts.onChange(getState());
                };
                const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); };
                document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
            });
            cv.addEventListener('mousemove', e => { if (st.run || !view) { cv.style.cursor = ''; return; } const p = toLocal(e), at = view.law3 ? view.dot : view.P(pos(M)); cv.style.cursor = at && Math.hypot(p.x - at.x, p.y - at.y) < 18 ? 'grab' : ''; });
            ctl.addEventListener('click', e => {
                const b = e.target.closest('button'); if (!b) return;
                if (b.dataset.a === 'stop') { st.run = false; reset(); if (opts.onChange) { const g = getState(); g.resetTs = Date.now(); opts.onChange(g); } }
                if (b.dataset.m) { st.mode = +b.dataset.m; syncUI(); opts.onChange && opts.onChange(getState()); }
                if (b.dataset.a === 'run') { st.run = !st.run; opts.onChange && opts.onChange(getState()); }
                if (b.dataset.a === 'reset') { reset(); if (opts.onChange) { const g = getState(); g.resetTs = Date.now(); opts.onChange(g); } }
            });
        }
        /* ▶ [5] الحلقة */
        let raf = 0, last = 0;
        function loop(ts) {
            raf = requestAnimationFrame(loop);
            const dt = Math.min(0.05, (ts - (last || ts)) / 1000); last = ts;
            if (st.run && st.mode !== 3) M += TAU * st.speed * dt / period();
            draw(); readouts();
        }
        function getState() { return { mode: st.mode, a: st.a, e: st.e, speed: st.speed, run: st.run, M: M }; }   /* M = موضع الكوكب (لمزامنة الطالب) */
        function setState(s) {
            if (!s) return;
            ['mode', 'a', 'e', 'speed'].forEach(k => { if (s[k] != null) st[k] = +s[k]; });
            if (s.run != null) st.run = !!s.run;
            if (s.M != null && isFinite(+s.M)) M = +s.M;
            syncUI();
        }
        reset(); syncUI(); raf = requestAnimationFrame(loop);
        return { el: el, ct: ctl, W: W, reset: reset, getState: getState, setState: setState, destroy: () => { cancelAnimationFrame(raf); el.remove(); },
                 advance: sec => { M += TAU * st.speed * sec / period(); draw(); readouts(); } };
    }
    window.MCPlugins.kepler = { mount: mount, W: W, H: H };
})();
