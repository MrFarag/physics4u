/* ════════════════════════════════════════════════════════════════════
 * phys-base.js — قالب مشترك لبرامج الفيزياء البسيطة (انكسار الضوء، الزاوية الحرجة، النابض …)
 * الاستعمال: MCPlugins.make({ name, W, H, params, reset, step, draw, given, result, onInput })
 *   params : [{ k, label, min, max, step, def }]           ← تصبح منزلقات + خانات أرقام في لوحة التحكم
 *   reset(S,c)      : إعادة الحالة الابتدائية        ·  step(S,c,dt) : تقدّم الزمن dt (ثانية) عند التشغيل
 *   draw(cx,S,c)    : الرسم (المقياس W×H والمسح يتكفل بهما القالب)
 *   given(S,c)      : [[رمز, قيمة رقمية, وحدة, مفتاح المعامل|null, خانات عشرية]] ← المعطيات أعلى يسار الرسم (س = قيمة)؛ للمدرس حقول قابلة للتحرير بمفتاح المعامل، وللطالب نص
 *   result(S,c)     : [[رمز, قيمة, وحدة]]  ← الاستنتاجات أعلى يمين الرسم
 *   onInput(S,c,k)  : اختياري، يُستدعى بعد تغيير معامل k
 *   grab            : اختياري { hit(S,c,p), move(S,c,p) } — عند التوقف يسحب المدرس الجسم بيده إلى موضع معين فيبقى فيه (p = إحداثيات الرسم W×H)
 *   btns:[{a,t,title}] + onBtn(a,S,c,btn) : أزرار إضافية في لوحة المدرس  ·  grabAlways:true يسمح بالسحب باليد أثناء التشغيل  ·  onDestroy(S,c)
 *   save(S,c) / restore(S,c,s) : اختياري، حقول إضافية في الحالة المبثوثة (مثل موضع الكتلة) لمزامنة الطالب
 * العقد نفسه كبقية الإضافات: mount(host, opts) → { el, ct, W, destroy, reset, getState, setState, advance }
 *   opts = { editable, onChange, onScale, onDragStart, onResizeStart, onRotateStart }
 *   editable:false = عرض فقط (الطالب): تُخفى المقابض واللوحة وتُعرض البيانات نصًّا بلا إطارات
 * أزرار اللوحة: ⏯ تشغيل/إيقاف مؤقت · ⏹ Stop (إيقاف الحركة والعودة للبداية) · ↺ إعادة
 * ════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    window.MCPlugins = window.MCPlugins || {};
    const CSS = '.mcp-ph{position:absolute;box-sizing:border-box;direction:rtl;font:700 13px Cairo,Tahoma,sans-serif;color:#f3e6c4;border:1px dashed rgba(253,186,116,.55);border-radius:10px;background:transparent;pointer-events:none}' +
        '.mcp-ph *{box-sizing:border-box}.mcp-ph canvas{display:block;width:100%;pointer-events:auto;cursor:move}' +
        '.mcp-ph .gv,.mcp-ph .rs{position:absolute;top:6px;display:flex;flex-direction:column;align-items:flex-start;gap:1px;font:700 12.5px/1.45 Cairo,Tahoma,sans-serif;direction:ltr;unicode-bidi:isolate;color:#fde68a;pointer-events:none;z-index:1}.mcp-ph .gv{left:10px}.mcp-ph:not(.ro) .gv{pointer-events:auto}.mcp-ph .gv input{width:56px;height:20px;padding:0 3px;border:1px solid rgba(253,186,116,.6);border-radius:5px;background:rgba(0,0,0,.25);color:#fff7ed;font:700 12px Cairo,sans-serif;text-align:center;direction:ltr}.mcp-ph .rs{right:10px}.mcp-ph .gv b,.mcp-ph .rs b{color:#fff7ed;font-variant-numeric:tabular-nums}' +
        '.mcp-ph .ct{display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap;padding:6px 8px 8px;pointer-events:auto}.mcp-ph label{display:inline-flex;align-items:center;gap:5px;cursor:default}' +
        '.mcp-ph input[type=range]{width:96px;accent-color:#fdba74;cursor:pointer}' +
        '.mcp-ph input[type=number]{width:58px;height:22px;padding:0 3px;border:1px solid rgba(253,186,116,.6);border-radius:5px;background:transparent;color:#fff7ed;font:700 12px Cairo,sans-serif;text-align:center;direction:ltr}' +
        '.mcp-ph button{height:26px;min-width:30px;padding:0 9px;border:1px solid rgba(253,186,116,.6);border-radius:6px;background:transparent;color:#fdba74;font:700 12px Cairo,sans-serif;cursor:pointer}.mcp-ph button:hover{background:rgba(253,186,116,.2);color:#fff7ed}' +
        '.mcp-ph .ph-h{position:absolute;width:10px;height:10px;background:#fde68a;border:1px solid #92400e;border-radius:2px;pointer-events:auto;z-index:3}' +
        '.mcp-ph .ph-h[data-c=nw]{left:-6px;top:-6px;cursor:nwse-resize}.mcp-ph .ph-h[data-c=se]{right:-6px;bottom:-6px;cursor:nwse-resize}.mcp-ph .ph-h[data-c=ne]{right:-6px;top:-6px;cursor:nesw-resize}.mcp-ph .ph-h[data-c=sw]{left:-6px;bottom:-6px;cursor:nesw-resize}' +
        '.mcp-ph .ph-rot{position:absolute;left:50%;top:-26px;margin-left:-6px;width:12px;height:12px;border-radius:50%;background:#38bdf8;border:1px solid #0c4a6e;pointer-events:auto;cursor:grab;z-index:3}' +
        '.mcp-ph .ph-rot:before{content:"";position:absolute;left:50%;top:12px;width:1px;height:14px;background:#38bdf8}' +
        '.mcp-ph.ro .ph-h,.mcp-ph.ro .ph-rot,.mcp-ph.ro .ct{display:none}.mcp-ph.ro canvas{cursor:default}.mcp-ph.ro{border-color:transparent}';

    window.MCPlugins.make = function (def) {
        const W = def.W, H = def.H;
        function mount(host, opts) {
            opts = opts || {};
            const ed = !!opts.editable;
            if (!document.getElementById('mcpPhCss')) { const s = document.createElement('style'); s.id = 'mcpPhCss'; s.textContent = CSS; document.head.appendChild(s); }
            const el = document.createElement('div');
            el.className = 'mcp-ph' + (ed ? '' : ' ro'); el.style.width = W + 'px'; el.dataset.p = def.name;
            const ctHtml = def.params.map(p => '<label>' + p.label + '<input type="range" data-k="' + p.k + '" min="' + p.min + '" max="' + p.max + '" step="' + p.step + '"><input type="number" data-k="' + p.k + '" step="any"></label>').join('') +
                (def.btns || []).map(b => '<button data-a="' + b.a + '" title="' + b.title + '">' + b.t + '</button>').join('') + '<button data-a="run" title="تشغيل / إيقاف مؤقت">⏯</button><button data-a="stop" title="Stop — إيقاف الحركة والعودة للبداية">⏹</button><button data-a="reset" title="إعادة">↺</button>';
            el.innerHTML = '<i class="ph-h" data-c="nw"></i><i class="ph-h" data-c="ne"></i><i class="ph-h" data-c="sw"></i><i class="ph-h" data-c="se"></i><i class="ph-rot"></i>' +
                '<canvas width="' + W * 2 + '" height="' + H * 2 + '" style="height:' + H + 'px"></canvas><div class="gv"></div><div class="rs"></div>' + (ed ? '<div class="ct">' + ctHtml + '</div>' : '');
            host.appendChild(el);
            const cv = el.querySelector('canvas'), cx = cv.getContext('2d'), gv = el.querySelector('.gv'), rs = el.querySelector('.rs'), ct = el.querySelector('.ct');

            /* ▶ [1] الحالة */
            const S = { run: true }; def.params.forEach(p => { S[p.k] = p.def; });
            const c = {};
            const doReset = () => { def.reset(S, c); };
            doReset();
            const fmt = a => a.map(r => '<span>' + r[0] + ' = <b>' + r[1] + '</b>' + (r[2] ? ' ' + r[2] : '') + '</span>').join('');
            /* [ب1] المعطيات: نص للطالب، وحقول قابلة للتحرير عند المدرس فقط (تُبنى مرة واحدة وتُحدَّث قيمها دون قطع الكتابة) */
            function renderGv(rows) {
                const dg = r => (+r[1]).toFixed(r[4] == null ? 2 : r[4]);
                const sig = rows.map(r => r[0] + (r[3] ? '*' : '')).join('|');
                if (!ed) { gv.innerHTML = rows.map(r => '<span>' + r[0] + ' = <b>' + dg(r) + '</b>' + (r[2] ? ' ' + r[2] : '') + '</span>').join(''); return; }
                if (gv.dataset.sig !== sig) {
                    gv.dataset.sig = sig;
                    gv.innerHTML = rows.map(r => '<span>' + r[0] + ' = ' + (r[3] ? '<input type="number" step="any" data-g="' + r[3] + '" title="تحرير القيمة (للمدرس فقط)">' : '<b></b>') + (r[2] ? ' ' + r[2] : '') + '</span>').join('');
                }
                rows.forEach((r, i) => { const sp = gv.children[i]; if (r[3]) { const inp = sp.querySelector('input'); if (inp !== document.activeElement) inp.value = +(+r[1]).toFixed(3); } else sp.querySelector('b').textContent = dg(r); });
            }
            function syncUI() {
                if (!ct) return;
                ct.querySelectorAll('[data-k]').forEach(i => { if (i === document.activeElement) return; i.value = i.type === 'number' ? +(+S[i.dataset.k]).toFixed(3) : S[i.dataset.k]; });
            }
            function getState() { const o = { run: S.run }; def.params.forEach(p => { o[p.k] = S[p.k]; }); if (def.save) Object.assign(o, def.save(S, c)); return o; }
            function setState(s) {
                if (!s) return;
                def.params.forEach(p => { if (s[p.k] != null && isFinite(+s[p.k])) S[p.k] = +s[p.k]; });
                if (s.run != null) S.run = !!s.run;
                if (def.restore) def.restore(S, c, s);
                syncUI();
            }
            let allow = false;   /* [ب1] سماح التفاعل للطالب بالماوس (سحب فقط) */
            /* [ب2] عند التوقف: سحب الجسم باليد إلى موضع معين فيبقى فيه لالتقاط النتائج — للمدرس دائمًا، وللطالب فقط حين يسمح المدرس (inst.setInteract) */
                            if (def.grab) {
                                const toLocal = ev => { const r = cv.getBoundingClientRect(); return { x: (ev.clientX - r.left) / r.width * W, y: (ev.clientY - r.top) / r.height * H }; };
                                cv.addEventListener('mousedown', e => {
                                    if (!(ed || allow)) return; if (S.run && !def.grabAlways) return; const p = toLocal(e); if (!def.grab.hit(S, c, p)) return;
                                    e.preventDefault(); e.stopPropagation();
                                    def.grab.start && def.grab.start(S, c, p);   /* [ن] اختياري: يُستدعى عند الإمساك فقط */
                                    const mv = ev => { def.grab.move(S, c, toLocal(ev)); syncUI(); opts.onChange && opts.onChange(getState()); };
                                    const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); };
                                    document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
                                });
                                cv.addEventListener('mousemove', e => { cv.style.cursor = (ed || allow) && (!S.run || def.grabAlways) && def.grab.hit(S, c, toLocal(e)) ? 'grab' : ''; });
                            }
            /* ▶ [2] لوحة التحكم (المدرس): تُنقل إلى نافذة المدرس عبر inst.ct، والمعالجة مربوطة بها هي لا بالعنصر الأب */
            if (ed) {
                ['mousedown', 'pointerdown', 'touchstart', 'click', 'dblclick'].forEach(ev => el.addEventListener(ev, e => e.stopPropagation()));
                el.querySelectorAll('.ph-h').forEach(h => h.addEventListener('mousedown', e => { e.preventDefault(); opts.onResizeStart && opts.onResizeStart(e); }));
                el.querySelector('.ph-rot').addEventListener('mousedown', e => { e.preventDefault(); opts.onRotateStart && opts.onRotateStart(e); });
                el.addEventListener('mousedown', e => { if (e.target.closest('input,button,label,.ct')) return; e.preventDefault(); opts.onDragStart && opts.onDragStart(e); });
                el.addEventListener('wheel', e => { if (e.target.closest('input,button,label,.ct')) return; e.preventDefault(); opts.onScale && opts.onScale(e.deltaY < 0 ? 0.1 : -0.1); }, { passive: false });
                const setParam = (k, raw) => {   /* مشترك: لوحة التحكم + المعطيات المحرَّرة على الرسم */
                    if (!k || raw === '' || !isFinite(+raw)) return;
                    const p = def.params.find(q => q.k === k); if (!p) return;
                    const lo = p.lo != null ? p.lo : p.min, hi = p.hi != null ? p.hi : p.max;
                    S[k] = Math.max(lo, Math.min(hi, +raw));
                    if (def.onInput) def.onInput(S, c, k);
                    syncUI(); opts.onChange && opts.onChange(getState());
                };
                ct.addEventListener('input', e => setParam(e.target.dataset && e.target.dataset.k, e.target.value));
                gv.addEventListener('input', e => setParam(e.target.dataset && e.target.dataset.g, e.target.value));
                ct.addEventListener('click', e => {
                    const b = e.target.closest('button'), a = b && b.dataset.a; if (!a) return;
                    if (def.btns && def.btns.some(q => q.a === a)) { def.onBtn(a, S, c, b); opts.onChange && opts.onChange(getState()); return; }
                    if (a === 'run') { S.run = !S.run; opts.onChange && opts.onChange(getState()); }
                    if (a === 'stop') { S.run = false; doReset(); syncUI(); if (opts.onChange) { const g = getState(); g.resetTs = Date.now(); opts.onChange(g); } }
                    if (a === 'reset') { doReset(); syncUI(); if (opts.onChange) { const g = getState(); g.resetTs = Date.now(); opts.onChange(g); } }
                });
            }
            /* ▶ [3] الحلقة */
            let raf = 0, last = 0;
            function frame() {
                cx.setTransform(2, 0, 0, 2, 0, 0); cx.clearRect(0, 0, W, H);
                def.draw(cx, S, c); renderGv(def.given(S, c)); rs.innerHTML = fmt(def.result(S, c)); syncUI();
            }
            function loop(ts) {
                raf = requestAnimationFrame(loop);
                const dt = Math.min(0.05, (ts - (last || ts)) / 1000); last = ts;
                if (S.run) def.step(S, c, dt);
                frame();
            }
            syncUI(); raf = requestAnimationFrame(loop);
            return { el: el, ct: ct, W: W, reset: doReset, getState: getState, setState: setState, setInteract: v => { allow = !!v; cv.style.cursor = ''; }, destroy: () => { cancelAnimationFrame(raf); if (def.onDestroy) def.onDestroy(S, c); el.remove(); },
                     advance: sec => { for (let t = 0; t < sec; t += 0.01) def.step(S, c, 0.01); frame(); } };
        }
        window.MCPlugins[def.name] = { mount: mount, W: W, H: H };
    };
})();
