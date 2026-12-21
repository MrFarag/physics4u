/* ════════════════════════════════════════════════════════════════════
 * spring.js — النابض والحركة التوافقية البسيطة: x'' = −(k/m)x − (c/m)x' — يحتاج phys-base.js قبله
 * الحالة: { m, k, A, c, run } · T = 2π√(m/k) · E = ½kA² · رسم x–t حي أسفل الشاشة
 * ════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    const GX = 36, EQ = 300, SC = 420, BY = 200, R = 28;   /* [ن1] موضع الحائط، موضع الاتزان، بكسل لكل متر */
    MCPlugins.make({
        name: 'spring', W: 560, H: 440,
        params: [
            { k: 'm', label: 'm (kg)', min: 0.1, max: 5, step: 0.05, def: 1 },
            { k: 'k', label: 'k (N/m)', min: 1, max: 100, step: 1, def: 20 },
            { k: 'A', label: 'A (m)', min: 0.05, max: 0.5, step: 0.01, def: 0.25 },
            { k: 'c', label: 'c', min: 0, max: 2, step: 0.02, def: 0 }
        ],
        onInput(S, c, k) { if (k === 'A') { c.x = S.A; c.v = 0; c.t = 0; c.h = []; } },
        reset(S, c) { c.x = S.A; c.v = 0; c.t = 0; c.h = []; c.acc = 0; },
        step(S, c, dt) {
            const n = Math.ceil(dt / 0.002), h = dt / n;
            for (let i = 0; i < n; i++) { const a = -(S.k / S.m) * c.x - (S.c / S.m) * c.v; c.v += a * h; c.x += c.v * h; }   /* شبه-ضمني (سيمبلكتيك): يحفظ الطاقة */
            c.t += dt; c.acc += dt;
            if (c.acc > 0.03) { c.acc = 0; c.h.push([c.t, c.x]); if (c.h.length > 200) c.h.shift(); }
        },
        draw(cx, S, c) {
            const W = 560, bx = EQ + c.x * SC, by = BY, bw = 2 * R, bh = 2 * R;
            cx.strokeStyle = 'rgba(226,232,240,.9)'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(GX, by - 40); cx.lineTo(GX, by + 40); cx.stroke();
            cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(GX - 4, by + bh / 2 + 4); cx.lineTo(W - 20, by + bh / 2 + 4); cx.stroke();
            cx.setLineDash([5, 4]); cx.strokeStyle = 'rgba(255,255,255,.4)'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(EQ, by - 56); cx.lineTo(EQ, by + 60); cx.stroke(); cx.setLineDash([]);
            /* النابض: خط مستقيم قصير ثم تعرّج حتى الكتلة */
            const x0 = GX, x1 = bx - bw / 2, n = 14, seg = (x1 - x0 - 30) / n; cx.strokeStyle = '#fdba74'; cx.lineWidth = 2.2; cx.beginPath(); cx.moveTo(x0, by); cx.lineTo(x0 + 15, by);
            for (let i = 0; i < n; i++) cx.lineTo(x0 + 15 + seg * (i + 0.5), by + (i % 2 ? 14 : -14)); cx.lineTo(x1 - 15, by); cx.lineTo(x1, by); cx.stroke();
            cx.fillStyle = '#38bdf8'; cx.strokeStyle = '#e0f2fe'; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(bx, by, R, 0, 7); cx.fill(); cx.stroke();
            cx.fillStyle = '#0c4a6e'; cx.font = '700 12px Cairo,sans-serif'; cx.textAlign = 'center'; cx.fillText('m=' + (+S.m.toFixed(2)) + 'kg', bx, by + 4);
            cx.fillStyle = '#e5e7eb'; cx.font = '700 12px Cairo,sans-serif'; cx.textAlign = 'center'; cx.fillText('موضع الاتزان', EQ, by - 62);
            if (Math.abs(c.x) > 0.01) { cx.strokeStyle = '#86efac'; cx.fillStyle = '#86efac'; cx.lineWidth = 1.6; cx.beginPath(); cx.moveTo(EQ, by + bh / 2 + 22); cx.lineTo(bx, by + bh / 2 + 22); cx.stroke(); cx.fillText('x', (EQ + bx) / 2, by + bh / 2 + 38); }
            /* رسم x–t */
            const gx0 = 70, gx1 = W - 24, gy = 380, gh = 46; cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.lineWidth = 1; cx.strokeRect(gx0, gy - gh, gx1 - gx0, gh * 2);
            cx.beginPath(); cx.moveTo(gx0, gy); cx.lineTo(gx1, gy); cx.stroke(); cx.fillStyle = '#cbd5e1'; cx.textAlign = 'right'; cx.fillText('x', gx0 - 6, gy + 4); cx.textAlign = 'center'; cx.fillText('t', gx1 - 6, gy + 16);
            if (c.h.length > 1) {
                const t1 = c.h[c.h.length - 1][0], tw = 6, t0 = Math.max(0, t1 - tw); cx.strokeStyle = '#fde047'; cx.lineWidth = 2; cx.beginPath(); let f = 1;
                c.h.forEach(p => { if (p[0] < t0) return; const X = gx0 + (p[0] - t0) / tw * (gx1 - gx0), Y = gy - p[1] / 0.55 * gh; f ? cx.moveTo(X, Y) : cx.lineTo(X, Y); f = 0; }); cx.stroke();
            }
            cx.textAlign = 'left';
        },
        given(S) { return [['m', S.m, 'kg', 'm', 2], ['k', S.k, 'N/m', 'k', 1], ['A', S.A, 'm', 'A', 2], ['c', S.c, 'kg/s', 'c', 2]]; },
        /* [ن2] عند التوقف: اسحب الكتلة بيدك إلى أي موضع فتبقى فيه (سرعتها صفر) وتُحدَّث x وسعة A والطاقة */
        grab: {
            /* [ن3] تخزين إزاحة نقطة الإمساك عن مركز الكرة حتى لا تقفز الكرة إلى المؤشر */
            hit(S, c, p) { const dx = p.x - (EQ + c.x * SC), dy = p.y - BY; return dx * dx + dy * dy <= 38 * 38; },
            start(S, c, p) { c.off = p.x - (EQ + c.x * SC); },
            move(S, c, p) { c.x = Math.max(-0.5, Math.min(0.5, (p.x - (c.off || 0) - EQ) / SC)); c.v = 0; c.t = 0; c.h = []; S.A = Math.max(0.05, Math.abs(c.x)); }
        },
        save(S, c) { return { x: c.x, v: c.v }; },
        restore(S, c, s) { if (s.x != null && isFinite(+s.x)) { c.x = +s.x; c.v = s.v != null ? +s.v : 0; } },
        result(S, c) {
            const w = Math.sqrt(S.k / S.m), T = 2 * Math.PI / w;
            return [['T = 2π√(m/k)', T.toFixed(3), 's'], ['f', (1 / T).toFixed(3), 'Hz'], ['ω', w.toFixed(3), 'rad/s'], ['k = 4π²m/T²', (4 * Math.PI * Math.PI * S.m / (T * T)).toFixed(2), 'N/m'], ['F = kx', (S.k * c.x).toFixed(3), 'N'], ['x', c.x.toFixed(3), 'm'], ['v', c.v.toFixed(3), 'm/s'],
                ['vmax = Aω', (S.A * w).toFixed(3), 'm/s'], ['E = ½kA²', (0.5 * S.k * S.A * S.A).toFixed(3), 'J']];
        }
    });
})();
