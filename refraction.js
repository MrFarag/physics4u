/* ════════════════════════════════════════════════════════════════════
 * refraction.js — انكسار الضوء (قانون سنيل): n₁·sinθ₁ = n₂·sinθ₂   — يحتاج phys-base.js قبله
 * الحالة: { n1, n2, th1, run } · نبضة ضوء تتحرك على المسار بسرعة c/n (أبطأ في الوسط الأكثف)
 * ════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    const D = Math.PI / 180, L = 165, OX = 280, OY = 262, S0 = 130;   /* [ر1] طول الشعاع بالبكسل، نقطة السقوط، سرعة النبضة px/s عند n=1 */
    const sinc = (n1, n2, t1) => { const s = n1 * Math.sin(t1 * D) / n2; return s; };
    MCPlugins.make({
        name: 'refraction', W: 560, H: 440,
        params: [
            { k: 'n1', label: 'n₁', min: 1, max: 2.5, step: 0.01, def: 1 },
            { k: 'n2', label: 'n₂', min: 1, max: 2.5, step: 0.01, def: 1.5 },
            { k: 'th1', label: 'θ₁°', min: 0, max: 89, step: 1, def: 40 }
        ],
        reset(S, c) { c.t = 0; },
        step(S, c, dt) { c.t += dt; },
        draw(cx, S, c) {
            const W = 560, s = sinc(S.n1, S.n2, S.th1), tir = Math.abs(s) > 1, t2 = tir ? 90 : Math.asin(s) / D;
            /* [ر2] الوسطان: الأكثف أغمق */
            cx.fillStyle = 'rgba(125,211,252,' + (0.04 + 0.07 * (S.n1 - 1)) + ')'; cx.fillRect(0, 60, W, OY - 60);
            cx.fillStyle = 'rgba(125,211,252,' + (0.04 + 0.07 * (S.n2 - 1)) + ')'; cx.fillRect(0, OY, W, 440 - OY);
            cx.strokeStyle = 'rgba(226,232,240,.9)'; cx.lineWidth = 1.6; cx.beginPath(); cx.moveTo(0, OY); cx.lineTo(W, OY); cx.stroke();
            cx.setLineDash([5, 4]); cx.strokeStyle = 'rgba(255,255,255,.4)'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(OX, OY - 200); cx.lineTo(OX, OY + 170); cx.stroke(); cx.setLineDash([]);
            cx.font = '700 12px Cairo,sans-serif'; cx.fillStyle = '#cbd5e1'; cx.textAlign = 'left'; cx.fillText('الوسط 1  (n₁)', 12, OY - 10); cx.fillText('الوسط 2  (n₂)', 12, OY + 20); cx.fillText('العمود', OX + 6, OY - 188);
            const a1 = S.th1 * D, ix = OX - L * Math.sin(a1), iy = OY - L * Math.cos(a1);
            const rx = OX + L * Math.sin(a1), ry = iy;                                /* المنعكس */
            const fx = tir ? null : OX + L * Math.sin(t2 * D), fy = tir ? null : OY + L * Math.cos(t2 * D);   /* المنكسر */
            const ray = (x1, y1, x2, y2, col, w, al) => { cx.globalAlpha = al; cx.strokeStyle = col; cx.lineWidth = w; cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x2, y2); cx.stroke(); cx.globalAlpha = 1; };
            ray(ix, iy, OX, OY, '#fde047', 2.6, 1);
            ray(OX, OY, rx, ry, '#fde047', 2, tir ? 1 : 0.28);
            if (!tir) ray(OX, OY, fx, fy, '#86efac', 2.6, 1);
            /* الزوايا */
            const arc = (r, a, b, col, txt, tx, ty) => { cx.strokeStyle = col; cx.lineWidth = 1.2; cx.beginPath(); cx.arc(OX, OY, r, a, b); cx.stroke(); cx.fillStyle = col; cx.textAlign = 'center'; cx.fillText(txt, tx, ty); };
            if (S.th1 > 0.5) arc(46, -Math.PI / 2 - a1, -Math.PI / 2, '#fde047', 'θ₁', OX - 62 * Math.sin(a1 / 2), OY - 62 * Math.cos(a1 / 2));
            if (!tir && t2 > 0.5) arc(56, Math.PI / 2 - t2 * D, Math.PI / 2, '#86efac', 'θ₂', OX + 72 * Math.sin(t2 * D / 2), OY + 72 * Math.cos(t2 * D / 2) + 4);
            /* النبضة: مسار الورود ثم (انكسار أو انعكاس كلي) بسرعة c/n */
            const n2eff = tir ? S.n1 : S.n2, tot = L * S.n1 / S0 + L * n2eff / S0, tt = c.t % (tot + 0.4), t1 = L * S.n1 / S0;
            let px, py;
            if (tt < t1) { const f = tt / t1; px = ix + (OX - ix) * f; py = iy + (OY - iy) * f; }
            else if (tt < tot) { const f = (tt - t1) / (tot - t1), ex = tir ? rx : fx, ey = tir ? ry : fy; px = OX + (ex - OX) * f; py = OY + (ey - OY) * f; }
            if (px != null) { const g = cx.createRadialGradient(px, py, 1, px, py, 11); g.addColorStop(0, '#ffffff'); g.addColorStop(1, 'rgba(253,224,71,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(px, py, 11, 0, 7); cx.fill(); }
            cx.textAlign = 'left';
        },
        given(S) { return [['n₁', S.n1, '', 'n1', 2], ['n₂', S.n2, '', 'n2', 2], ['θ₁', S.th1, '°', 'th1', 1]]; },
        /* [ر3] عند التوقف: اسحب منبع الضوء (طرف الشعاع الساقط) فتتغير θ₁ ويبقى الشعاع في مكانه الجديد */
        grab: {
            hit(S, c, p) { const a = S.th1 * D; return Math.hypot(p.x - (OX - L * Math.sin(a)), p.y - (OY - L * Math.cos(a))) < 22; },
            move(S, c, p) { S.th1 = Math.max(0, Math.min(89, Math.round(Math.atan2(OX - p.x, OY - p.y) / D * 10) / 10)); }
        },
        result(S) {
            const s = sinc(S.n1, S.n2, S.th1), tir = Math.abs(s) > 1, C = 3e8;
            const r = [['θ₂', tir ? '—' : (Math.asin(s) / D).toFixed(2), tir ? '' : '°'], ['n₁sinθ₁', (S.n1 * Math.sin(S.th1 * D)).toFixed(3), ''], ['n₂sinθ₂', tir ? '—' : (S.n2 * Math.sin(Math.asin(s))).toFixed(3), ''],
                ['v₁ = c/n₁', (C / S.n1 / 1e8).toFixed(3) + '×10⁸', 'm/s'], ['v₂ = c/n₂', (C / S.n2 / 1e8).toFixed(3) + '×10⁸', 'm/s'], ['λ₂/λ₁ = n₁/n₂', (S.n1 / S.n2).toFixed(3), '']];
            r.push(['الحالة', tir ? 'انعكاس كلي' : (S.n2 > S.n1 ? 'ينكسر نحو العمود' : S.n2 < S.n1 ? 'ينكسر مبتعدًا عن العمود' : 'لا انكسار'), '']);
            if (S.n1 > S.n2) r.splice(1, 0, ['θc', (Math.asin(S.n2 / S.n1) / D).toFixed(2), '°']);
            return r;
        }
    });
})();
