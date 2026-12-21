/* ════════════════════════════════════════════════════════════════════
 * pendulum.js — إضافة «البندول البسيط»
 * العقد (نفس شكل projectile): window.MCPlugins.pendulum = { mount, W, H }
 *   mount(host, opts) → { el, W, destroy, reset, getState, setState, advance }
 *   opts = { editable, onChange, onScale, onDragStart, onResizeStart, onRotateStart }
 *     editable:false = عرض فقط (للطالب): تُخفى أدوات التحكم والمقابض
 * الحالة (JSON بسيط يصلح للبث): { L, g, th0, damp, run }
 * الفيزياء: θ'' = −(g/L)·sinθ − c·θ'   (تكامل رانج-كوتا 4)
 *
 * مقابض التحكم (عند editable:true فقط):
 *   - 4 مقابض أركان (.pen-h) للتحجيم بالسحب من المركز
 *   - مقبض علوي (.pen-rot) للتدوير
 *   - السحب من أي مكان فارغ (canvas أو شريط القراءات)
 *   - التكبير/التصغير بعجلة الفأرة
 * ════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    window.MCPlugins = window.MCPlugins || {};
    const W = 520, H = 400, D2R = Math.PI / 180;
    const DEF = { L: 1, g: 9.81, th0: 30, damp: 0, run: true };

    /* CSS شامل: التنسيق الأصلي + مقابض التحكم الجديدة */
    const CSS = '.mcp-pen{position:absolute;width:' + W + 'px;box-sizing:border-box;direction:rtl;font:700 13px Cairo,Tahoma,sans-serif;color:#f3e6c4;border:1px dashed rgba(253,186,116,.55);border-radius:10px;background:transparent;pointer-events:none}' +
        '.mcp-pen *{box-sizing:border-box}' +
        '.mcp-pen canvas{display:block;width:100%;height:' + H + 'px;pointer-events:auto;cursor:move}' +
        /* [إ7] المعطيات أعلى يسار الرسم والاستنتاجات أعلى يمينه (نص بصيغة س = قيمة، بلا إطارات) */
        '.mcp-pen .gv,.mcp-pen .rs{position:absolute;top:6px;display:flex;flex-direction:column;gap:1px;font:700 12.5px/1.45 Cairo,Tahoma,sans-serif;direction:ltr;unicode-bidi:isolate;color:#fde68a;pointer-events:none;z-index:1}.mcp-pen .gv{left:10px;align-items:flex-start}.mcp-pen:not(.ro) .gv{pointer-events:auto}.mcp-pen .rs{right:10px;align-items:flex-start}.mcp-pen .gv b,.mcp-pen .rs b{color:#fff7ed;font-variant-numeric:tabular-nums}' +
        '.mcp-pen .ct{display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap;padding:6px 8px 8px;pointer-events:auto}.mcp-pen label{display:inline-flex;align-items:center;gap:5px;cursor:default}' +
        '.mcp-pen input[type=range]{width:96px;accent-color:#fdba74;cursor:pointer}.mcp-pen button{height:26px;min-width:30px;padding:0 9px;border:1px solid rgba(253,186,116,.6);border-radius:6px;background:transparent;color:#fdba74;font:700 12px Cairo,sans-serif;cursor:pointer}.mcp-pen button:hover{background:rgba(253,186,116,.2);color:#fff7ed}' +
        /* مقابض التحجيم (أركان) */
        '.mcp-pen .pen-h{position:absolute;width:10px;height:10px;background:#fde68a;border:1px solid #92400e;border-radius:2px;pointer-events:auto;z-index:3}' +
        '.mcp-pen .pen-h[data-c=nw]{left:-6px;top:-6px;cursor:nwse-resize}.mcp-pen .pen-h[data-c=se]{right:-6px;bottom:-6px;cursor:nwse-resize}' +
        '.mcp-pen .pen-h[data-c=ne]{right:-6px;top:-6px;cursor:nesw-resize}.mcp-pen .pen-h[data-c=sw]{left:-6px;bottom:-6px;cursor:nesw-resize}' +
        /* مقبض الدوران */
        '.mcp-pen .pen-rot{position:absolute;left:50%;top:-26px;margin-left:-6px;width:12px;height:12px;border-radius:50%;background:#38bdf8;border:1px solid #0c4a6e;pointer-events:auto;cursor:grab;z-index:3}' +
        '.mcp-pen .pen-rot:before{content:"";position:absolute;left:50%;top:12px;width:1px;height:14px;background:#38bdf8}' +
        /* وضع العرض فقط (للطالب): إخفاء كل المقابض */
        '.mcp-pen.ro .pen-h,.mcp-pen.ro .pen-rot{display:none}.mcp-pen.ro canvas{cursor:default}.mcp-pen.ro .ct{display:none}' +
        /* [إ4] عند الطالب: بلا إطار، والنتائج أسطر بيانات بلا خلايا */
        '.mcp-pen.ro{border-color:transparent}' +
        /* [إ5] حقول الأرقام (المدرس) */
        '.mcp-pen input[type=number]{width:58px;height:22px;padding:0 3px;border:1px solid rgba(253,186,116,.6);border-radius:5px;background:transparent;color:#fff7ed;font:700 12px Cairo,sans-serif;text-align:center;direction:ltr}';

    function mount(host, opts) {
        opts = opts || {};
        const ed = !!opts.editable;

        /* حقن CSS مرة واحدة */
        if (!document.getElementById('mcpPenCss')) {
            const s = document.createElement('style');
            s.id = 'mcpPenCss';
            s.textContent = CSS;
            document.head.appendChild(s);
        }

        /* بناء العنصر: مقابض + canvas + قراءات + تحكم */
        const el = document.createElement('div');
        el.className = 'mcp-pen' + (ed ? '' : ' ro');

        /* مقابض التحكم (تظهر فقط في وضع المدرس) */
        el.innerHTML =
            '<i class="pen-h" data-c="nw"></i>' +
            '<i class="pen-h" data-c="ne"></i>' +
            '<i class="pen-h" data-c="sw"></i>' +
            '<i class="pen-h" data-c="se"></i>' +
            '<i class="pen-rot"></i>' +
            '<canvas width="' + W * 2 + '" height="' + H * 2 + '"></canvas>' +
            '<div class="gv"></div><div class="rs"></div>' +
            (ed ?
                '<div class="ct">' +
                '<label>الطول<input type="range" data-k="L" min="0.2" max="3" step="0.05"><input type="number" data-k="L" step="any" title="اكتب القيمة مباشرة"></label>' +
                '<label>g<input type="range" data-k="g" min="1" max="25" step="0.1"><input type="number" data-k="g" step="any" title="اكتب القيمة مباشرة"></label>' +
                '<label>الزاوية°<input type="range" data-k="th0" min="2" max="170" step="1"><input type="number" data-k="th0" step="any" title="اكتب القيمة مباشرة"></label>' +
                '<label>التخميد<input type="range" data-k="damp" min="0" max="1" step="0.02"><input type="number" data-k="damp" step="any" title="اكتب القيمة مباشرة"></label>' +
                '<button data-a="run" title="تشغيل/إيقاف">⏯</button>' +
                '<button data-a="stop" title="Stop — إيقاف الحركة والعودة للبداية">⏹</button>' +
                '<button data-a="reset" title="إعادة من الزاوية الابتدائية">↺</button>' +
                '</div>'
            : '');

        host.appendChild(el);

        const cv = el.querySelector('canvas'),
              cx = cv.getContext('2d'),
              gv = el.querySelector('.gv'),
              rs = el.querySelector('.rs'),
              ctl = el.querySelector('.ct');   /* [إ8] لوحة التحكم: تُنقل لنافذة المدرس، فالمعالجة مربوطة بها */

        /* ▶ [1] الحالة والفيزياء */
        const st = Object.assign({}, DEF);
        let th, om, t = 0, trail = [], zc = [], prevSign = 0, tMeas = null, thMax = 0;

        function reset() {
            th = st.th0 * D2R; om = 0; t = 0;
            trail = []; zc = []; prevSign = 0; tMeas = null; thMax = 0;
        }

        /* التسارع الزاوي: θ'' = −(g/L)·sinθ − c·θ' */
        const acc = (a, w) => -(st.g / st.L) * Math.sin(a) - st.damp * w;

        /* تكامل رانج-كوتا 4 — دقيق حتى للزوايا الكبيرة */
        function step(h) {
            const k1a = om, k1w = acc(th, om),
                  k2a = om + h / 2 * k1w, k2w = acc(th + h / 2 * k1a, om + h / 2 * k1w),
                  k3a = om + h / 2 * k2w, k3w = acc(th + h / 2 * k2a, om + h / 2 * k2w),
                  k4a = om + h * k3w,     k4w = acc(th + h * k3a, om + h * k3w);
            const old = th;
            th += h / 6 * (k1a + 2 * k2a + 2 * k3a + k4a);
            om += h / 6 * (k1w + 2 * k2w + 2 * k3w + k4w);
            t += h;
            /* كشف العبور الصفري لقياس الزمن الدوري */
            const sg = Math.sign(th);
            if (prevSign < 0 && sg >= 0 && old < 0) {
                zc.push(t);
                if (zc.length > 1) tMeas = zc[zc.length - 1] - zc[zc.length - 2];
            }
            if (sg !== 0) prevSign = sg;
            thMax = Math.max(thMax, Math.abs(th));
        }

        /* الزمن الدوري للزوايا الصغيرة + تصحيح السعة الكبيرة */
        const T0 = () => 2 * Math.PI * Math.sqrt(st.L / st.g);
        const Tbig = () => {
            const a = st.th0 * D2R;
            return T0() * (1 + a * a / 16 + 11 * a * a * a * a / 3072);
        };

        /* ▶ [2] الرسم */
        function draw() {
            const w = cv.width, h = cv.height;
            cx.clearRect(0, 0, w, h);
            cx.save();
            cx.scale(2, 2);

            const px = W / 2, py = 40,
                  S = Math.min(280, 100 + st.L * 70),
                  bx = px + S * Math.sin(th),
                  by = py + S * Math.cos(th);

            /* السقف (نقطة التثبيت) */
            cx.strokeStyle = 'rgba(253,186,116,.9)';
            cx.lineWidth = 3;
            cx.beginPath();
            cx.moveTo(px - 40, py); cx.lineTo(px + 40, py);
            cx.stroke();

            /* خط مرجعي عمودي */
            cx.strokeStyle = 'rgba(243,230,196,.35)';
            cx.setLineDash([5, 5]); cx.lineWidth = 1;
            cx.beginPath();
            cx.moveTo(px, py); cx.lineTo(px, py + S + 20);
            cx.stroke();
            cx.setLineDash([]);

            /* قوس السعة (الحد الأقصى للتأرجح) */
            const a0 = Math.abs(st.th0 * D2R);
            cx.strokeStyle = 'rgba(253,230,138,.35)';
            cx.beginPath();
            cx.arc(px, py, S, Math.PI / 2 - a0, Math.PI / 2 + a0);
            cx.stroke();

            /* أثر الكرة */
            cx.strokeStyle = 'rgba(147,197,253,.55)';
            cx.lineWidth = 2;
            cx.beginPath();
            trail.forEach((p, i) => i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]));
            cx.stroke();

            /* خيط البندول */
            cx.strokeStyle = '#f3e6c4';
            cx.lineWidth = 2.5;
            cx.beginPath();
            cx.moveTo(px, py); cx.lineTo(bx, by);
            cx.stroke();

            /* نقطة التثبيت */
            cx.fillStyle = '#fdba74';
            cx.beginPath();
            cx.arc(px, py, 5, 0, 7);
            cx.fill();

            /* الكرة (بتدرّج لوني) */
            const g = cx.createRadialGradient(bx - 5, by - 5, 2, bx, by, 17);
            g.addColorStop(0, '#fff7ed');
            g.addColorStop(1, '#f59e0b');
            cx.fillStyle = g;
            cx.beginPath();
            cx.arc(bx, by, 16, 0, 7);
            cx.fill();

            /* تسميات */
            cx.fillStyle = '#fde68a';
            cx.font = '700 13px Cairo,Tahoma,sans-serif';
            cx.textAlign = 'left';
            cx.fillText('θ = ' + (th / D2R).toFixed(1) + '°', px + 14, py + 34);

            /* منحنى θ(t) في الأسفل */
            const gy = H - 46, gh = 34;
            cx.strokeStyle = 'rgba(243,230,196,.3)';
            cx.lineWidth = 1;
            cx.beginPath();
            cx.moveTo(12, gy); cx.lineTo(W - 12, gy);
            cx.stroke();
            cx.strokeStyle = '#6ee7b7';
            cx.lineWidth = 2;
            cx.beginPath();
            hist.forEach((v, i) => {
                const x = 12 + i * (W - 24) / HN,
                      y = gy - v / (Math.max(a0, .05)) * gh * .9;
                i ? cx.lineTo(x, y) : cx.moveTo(x, y);
            });
            cx.stroke();

            cx.restore();
        }

        const HN = 240, hist = [];

        /* [إ9] المعطيات أعلى يسار الرسم: نص للطالب، وحقول رقمية قابلة للتحرير عند المدرس فقط. rows = [[رمز, قيمة, وحدة, مفتاح المعامل|null, خانات عشرية]] */
        function renderGv(rows) {
            const sig = rows.map(r => r[0] + (r[3] ? '*' : '')).join('|');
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
            const v = Math.abs(om) * st.L,
                  vmax = Math.sqrt(2 * st.g * st.L * (1 - Math.cos(st.th0 * D2R))),
                  E = 0.5 * v * v + st.g * st.L * (1 - Math.cos(th));
            renderGv([['L', st.L, 'm', 'L', 2], ['g', st.g, 'm/s²', 'g', 2], ['θ₀', st.th0, '°', 'th0', 1], ['c', st.damp, 's⁻¹', 'damp', 2]]);
            rs.innerHTML =
                '<span>T₀ = <b>' + T0().toFixed(3) + '</b> s</span>' +
                '<span>T (سعة) = <b>' + Tbig().toFixed(3) + '</b> s</span>' +
                '<span>T مقاس = <b>' + (tMeas ? tMeas.toFixed(3) : '—') + '</b> s</span>' +
                '<span>f = <b>' + (1 / Tbig()).toFixed(3) + '</b> Hz</span>' +
                '<span>ω₀ = <b>' + Math.sqrt(st.g / st.L).toFixed(3) + '</b> rad/s</span>' +
                '<span>v = <b>' + v.toFixed(2) + '</b> m/s</span>' +
                '<span>vmax = <b>' + vmax.toFixed(2) + '</b> m/s</span>' +
                '<span>E = <b>' + E.toFixed(2) + '</b> J/kg</span>';
        }

        /* ▶ [3] لوحة التحكم (المدرس فقط) */
        function syncUI() {
            el.querySelectorAll('[data-k]').forEach(i => {
                if (i === document.activeElement) return;   /* [إ5] لا نقطع الكتابة */
                i.value = i.type === 'number' ? +(+st[i.dataset.k]).toFixed(3) : st[i.dataset.k];
            });
        }

        if (ed) {
            /* منع انتشار الأحداث للسبورة الأم */
            ['mousedown', 'pointerdown', 'touchstart', 'click', 'dblclick']
                .forEach(ev => el.addEventListener(ev, e => e.stopPropagation()));

            /* مقابض التحجيم من الأركان */
            el.querySelectorAll('.pen-h').forEach(h =>
                h.addEventListener('mousedown', e => {
                    e.preventDefault();
                    opts.onResizeStart && opts.onResizeStart(e);
                })
            );

            /* مقبض الدوران */
            el.querySelector('.pen-rot').addEventListener('mousedown', e => {
                e.preventDefault();
                opts.onRotateStart && opts.onRotateStart(e);
            });

            /* [إ6] تحويل إحداثيات الفأرة إلى إحداثيات الإضافة المحلية (مع التدوير والتحجيم) */
            const toLocal = ev => {
                const r = cv.getBoundingClientRect();   /* [إ6ب] من مستطيل canvas: صحيح مهما كان تحجيم الحاوية (نافذة التجربة) */
                return { x: (ev.clientX - r.left) / r.width * cv.offsetWidth, y: (ev.clientY - r.top) / r.height * cv.offsetHeight };
            };
            const bobPos = () => { const S = Math.min(280, 100 + st.L * 70); return { x: W / 2 + S * Math.sin(th), y: 40 + S * Math.cos(th) }; };
            /* السحب اليدوي للكرة: تتوقف أثناء السحب ثم تنطلق من الزاوية المتروكة بسرعة صفر */
            const dragBob = e => {
                e.preventDefault();
                const was = st.run;   /* [إ10] إن كان متوقفًا يبقى متوقفًا في المكان الجديد لالتقاط النتائج */
                st.run = false;
                const mv = ev => {
                    const p = toLocal(ev);
                    let d = Math.atan2(p.x - W / 2, p.y - 40) / D2R;
                    d = Math.max(-170, Math.min(170, d));
                    if (Math.abs(d) < 1) d = d < 0 ? -1 : 1;
                    st.th0 = Math.round(d * 10) / 10;
                    th = st.th0 * D2R; om = 0; t = 0;
                    trail = []; zc = []; prevSign = 0; tMeas = null; thMax = 0; hist.length = 0;
                    syncUI();
                    if (opts.onChange) opts.onChange(getState());
                };
                const up = () => {
                    document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up);
                    st.run = was; syncUI();
                    if (opts.onChange) opts.onChange(getState());
                };
                document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
            };

            /* السحب: من canvas أو شريط القراءات (ليس من عناصر التحكم) */
            el.addEventListener('mousedown', e => {
                if (e.target.closest('input,button,label,.ct')) return;
                if (e.target === cv) {
                    const p = toLocal(e), b = bobPos();
                    if (Math.hypot(p.x - b.x, p.y - b.y) < 26) { dragBob(e); return; }
                }
                e.preventDefault();
                opts.onDragStart && opts.onDragStart(e);
            });

            /* التكبير بعجلة الفأرة */
            el.addEventListener('wheel', e => {
                if (e.target.closest('input,button,label,.ct')) return;
                e.preventDefault();
                opts.onScale && opts.onScale(e.deltaY < 0 ? 0.1 : -0.1);
            }, { passive: false });

            /* معالجة مدخلات الشرائح والأزرار */
            const setParam = (k, raw) => {   /* مشترك: لوحة التحكم + المعطيات المحرَّرة على الرسم */
                if (!k || raw === '' || !isFinite(+raw)) return;
                const LIM = { L: [0.05, 10], g: [0.1, 30], th0: [-170, 170], damp: [0, 5] }[k]; if (!LIM) return;
                st[k] = Math.max(LIM[0], Math.min(LIM[1], +raw));
                if (k === 'th0' && Math.abs(st.th0) < 1) st.th0 = 1;
                if (k === 'th0') reset();
                hist.length = 0;
                syncUI();
                if (opts.onChange) opts.onChange(getState());
            };
            ctl.addEventListener('input', e => setParam(e.target.dataset && e.target.dataset.k, e.target.value));
            gv.addEventListener('input', e => setParam(e.target.dataset && e.target.dataset.g, e.target.value));   /* [إ9] تحرير المعطيات من الرسم (المدرس فقط) */

            ctl.addEventListener('click', e => {
                const b = e.target.closest('button');
                const a = b && b.dataset.a;
                if (a === 'stop')  { st.run = false; reset(); hist.length = 0; if (opts.onChange) { const g = getState(); g.resetTs = Date.now(); opts.onChange(g); } }
                if (a === 'run')   { st.run = !st.run; if (opts.onChange) opts.onChange(getState()); }
                if (a === 'reset') { reset(); hist.length = 0; if (opts.onChange) { const g = getState(); g.resetTs = Date.now(); opts.onChange(g); } }
            });
        }

        /* ▶ [4] الحلقة والواجهة */
        let raf = 0, last = 0, acc2 = 0;

        function loop(ts) {
            raf = requestAnimationFrame(loop);
            const dt = Math.min(0.05, (ts - (last || ts)) / 1000);
            last = ts;
            if (st.run) {
                let r = dt;
                while (r > 0) { const h = Math.min(0.005, r); step(h); r -= h; }
                acc2 += dt;
                if (acc2 > 0.02) {
                    acc2 = 0;
                    hist.push(th);
                    if (hist.length > HN) hist.shift();
                }
                const S = Math.min(280, 100 + st.L * 70);
                trail.push([W / 2 + S * Math.sin(th), 40 + S * Math.cos(th)]);
                if (trail.length > 40) trail.shift();
            }
            draw();
            readouts();
        }

        function getState() {
            return { L: st.L, g: st.g, th0: st.th0, damp: st.damp, run: st.run };
        }

        function setState(s) {
            if (!s) return;
            let needReset = false;
            ['L', 'g', 'th0', 'damp'].forEach(function (k) {
                if (s[k] != null) {
                    if (k === 'th0' && st.th0 !== +s[k]) needReset = true;
                    st[k] = +s[k];
                }
            });
            if (s.run != null) st.run = !!s.run;
            syncUI();
            if (needReset) { reset(); hist.length = 0; }
        }

        reset(); syncUI();
        raf = requestAnimationFrame(loop);

        return {
            el: el, ct: ctl, W: W,
            reset: reset,
            getState: getState,
            setState: setState,
            destroy: () => { cancelAnimationFrame(raf); el.remove(); },
            advance: sec => { for (let i = 0; i < sec / 0.001; i++) step(0.001); draw(); readouts(); }
        };
    }

    window.MCPlugins.pendulum = { mount: mount, W: W, H: H };
})();
