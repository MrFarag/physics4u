/* ════════════════════════════════════════════════════════════════════
 * quincke.js — أنبوبة كوينك: تداخل الصوت — يحتاج phys-base.js قبله
 * سماعة عند الفتحة P وميك/أذن عند الفتحة Q. يتفرّع الصوت في مسارين (A ثابت، B منزلق) ثم يلتقيان عند Q.
 * فرق المسير Δ = 2x (x إزاحة الأنبوب المنزلق) · φ = 2πΔ/λ · I = I₀cos²(πΔ/λ) · λ = v/f
 * بنّاء عند Δ = nλ (x = nλ/2) · هدّام عند Δ = (n+½)λ (x = λ/4 ، 3λ/4 …) · المسافة بين نهايتين صغريين متتاليتين = λ/2
 * الحالة: { f, v, x, run } + save: { auto, dir } · «🔊» صوت حقيقي بنغمة f تعلو وتخفت مع x (عند المدرس فقط)
 * ════════════════════════════════════════════════════════════════════ */
(function () {
    'use strict';
    const SC = 2.8, XA = 100, XP = 250, XB0 = 400, UY = 150, LY = 210, MY = 180, R = 30;   /* [ك1] بكسل لكل سم · مواضع الشكل */
    const lam = S => S.v / S.f * 100;                                 /* λ بالسنتيمتر */
    const inten = S => { const l = lam(S); return Math.pow(Math.cos(2 * Math.PI * S.x / l), 2); };   /* I/I₀ = cos²(2πx/λ) */

    /* [ك2] نقاط المسارين (للرسم المتحرك): كل نقطة {x,y,s} حيث s طول المسار من P بالبكسل */
    function pathPts(xEnd, left) {
        const pts = [], dir = left ? -1 : 1; let s = 0;
        for (let x = XP; dir * (xEnd - x) > 0; x += dir * 4) { pts.push({ x: x, y: LY, s: s }); s += 4; }
        for (let i = 0; i <= 20; i++) {   /* نصف دائرة من الأسفل إلى الأعلى */
            const th = Math.PI * i / 20, px = xEnd + dir * R * Math.sin(th), py = MY + R * Math.cos(th);
            pts.push({ x: px, y: py, s: s + Math.PI * R * i / 20 });
        }
        s += Math.PI * R;
        for (let x = xEnd; dir * (x - XP) > 0; x -= dir * 4) { pts.push({ x: x, y: UY, s: s }); s += 4; }
        return pts;
    }
    function tubePath(cx, xEnd, left, from) {                         /* مسار الأنبوب المركزي: القوس يبرز نحو الخارج (يسارًا عند A ويمينًا عند B) */
        cx.beginPath(); cx.moveTo(from, LY); cx.lineTo(xEnd, LY);
        if (left) cx.arc(xEnd, MY, R, Math.PI / 2, 1.5 * Math.PI, false); else cx.arc(xEnd, MY, R, Math.PI / 2, -Math.PI / 2, true);
        cx.lineTo(from, UY);
    }
    function startAudio(S, c) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        c.ac = new AC(); c.osc = c.ac.createOscillator(); c.g = c.ac.createGain(); c.g.gain.value = 0;
        c.osc.type = 'sine'; c.osc.frequency.value = S.f; c.osc.connect(c.g); c.g.connect(c.ac.destination); c.osc.start();
    }
    function stopAudio(c) { try { if (c.osc) c.osc.stop(); if (c.ac) c.ac.close(); } catch (e) { } c.ac = c.osc = c.g = null; }

    MCPlugins.make({
        name: 'quincke', W: 560, H: 440, grabAlways: true,
        params: [
            { k: 'f', label: 'f (Hz)', min: 200, max: 3000, step: 10, def: 1000 },
            { k: 'x', label: 'x (cm)', min: 0, max: 40, step: 0.05, def: 0 },
            { k: 'v', label: 'v (m/s)', min: 300, max: 360, step: 1, def: 343 }
        ],
        btns: [{ a: 'snd', t: '🔊', title: 'صوت حقيقي من سماعة جهازك: تعلو النغمة وتخفت مع تحريك الأنبوب (عند المدرس فقط)' }, { a: 'auto', t: '⇄', title: 'تحريك آلي للأنبوب المنزلق ذهابًا وإيابًا' }],
        onBtn(a, S, c, b) {
            if (a === 'snd') { if (c.ac) { stopAudio(c); b.classList.remove('on'); } else { startAudio(S, c); b.classList.toggle('on', !!c.ac); } }
            if (a === 'auto') { c.auto = !c.auto; c.dir = c.dir || 1; b.classList.toggle('on', c.auto); }
        },
        onDestroy(S, c) { stopAudio(c); },
        reset(S, c) { c.t = 0; c.auto = false; c.dir = 1; S.x = 0; },
        step(S, c, dt) {
            c.t += dt;
            if (c.auto) { S.x += c.dir * 4 * dt; if (S.x >= 40) { S.x = 40; c.dir = -1; } if (S.x <= 0) { S.x = 0; c.dir = 1; } }
        },
        draw(cx, S, c) {
            const l = lam(S), I = inten(S), xB = XB0 + S.x * SC, W = 560;
            if (c.ac) { c.osc.frequency.setTargetAtTime(S.f, c.ac.currentTime, 0.02); c.g.gain.setTargetAtTime(I < 0.004 ? 0 : 0.25 * I, c.ac.currentTime, 0.02);   /* [ك4] سعة ∝ cos² (أحدّ عند الصغرى) وصمت تام قرب الهدّام */ }
            /* الأنبوب: إطار سميك ثم تفريغ داخلي */
            const SL = 50;                                            /* طول الفرعين P وQ */
            cx.lineCap = 'butt'; cx.lineJoin = 'round'; cx.lineWidth = 18; cx.strokeStyle = '#7dd3fc';
            tubePath(cx, XA, true, XB0); cx.stroke();
            cx.beginPath(); cx.moveTo(XP, LY); cx.lineTo(XP, LY + SL); cx.moveTo(XP, UY); cx.lineTo(XP, UY - SL); cx.stroke();
            cx.strokeStyle = '#fde047'; tubePath(cx, xB, false, XB0); cx.stroke();
            cx.globalCompositeOperation = 'destination-out'; cx.lineWidth = 12;
            tubePath(cx, XA, true, XB0 - 2); cx.stroke();
            cx.beginPath(); cx.moveTo(XP, LY + 3); cx.lineTo(XP, LY + SL); cx.moveTo(XP, UY - 3); cx.lineTo(XP, UY - SL); cx.stroke();
            tubePath(cx, xB, false, XB0 - 2); cx.stroke();
            cx.globalCompositeOperation = 'source-over';
            /* فتحتان بيضاويتان عند طرفي الفرعين */
            [LY + SL, UY - SL].forEach(yy => { cx.beginPath(); cx.ellipse(XP, yy, 10, 4, 0, 0, 7); cx.fillStyle = '#0b1220'; cx.fill(); cx.strokeStyle = '#bae6fd'; cx.lineWidth = 2.2; cx.stroke(); });
            /* [ك5] خط قياس: المسافة التي تحرّكها الأنبوبة المنزلقة x (وفرق المسير 2x) */
            const dy = LY + 26; cx.strokeStyle = '#fde047'; cx.fillStyle = '#fde047'; cx.lineWidth = 1.6;
            cx.beginPath(); cx.moveTo(XB0, LY + 12); cx.lineTo(XB0, dy + 6); cx.moveTo(xB, LY + 12); cx.lineTo(xB, dy + 6); cx.stroke();
            if (S.x > 1) { cx.beginPath(); cx.moveTo(XB0, dy); cx.lineTo(xB, dy); cx.stroke();
                cx.beginPath(); cx.moveTo(XB0, dy); cx.lineTo(XB0 + 7, dy - 3.5); cx.lineTo(XB0 + 7, dy + 3.5); cx.closePath(); cx.fill();
                cx.beginPath(); cx.moveTo(xB, dy); cx.lineTo(xB - 7, dy - 3.5); cx.lineTo(xB - 7, dy + 3.5); cx.closePath(); cx.fill(); }
            cx.font = '700 14px Cairo,sans-serif'; cx.textAlign = 'center'; cx.fillText('x = ' + S.x.toFixed(2) + ' cm   (Δ = 2x = ' + (2 * S.x).toFixed(2) + ' cm)', Math.min(430, (XB0 + xB) / 2 + (S.x > 12 ? 0 : 60)), dy + 20);
            /* الموجات داخل المسارين: لمعان كل نقطة ∝ cos(2π s/λ − ωt) */
            const k = 2 * Math.PI / (l * SC), w = 2 * Math.PI * 0.7 * c.t;
            [[pathPts(XA, true), '56,189,248'], [pathPts(xB, false), '251,191,36']].forEach(pr => {
                pr[0].forEach(p => { const a = 0.5 + 0.5 * Math.cos(k * p.s - w); cx.fillStyle = 'rgba(' + pr[1] + ',' + (0.12 + 0.88 * a).toFixed(2) + ')'; cx.beginPath(); cx.arc(p.x, p.y, 1.2 + 2.6 * a, 0, 7); cx.fill(); });
            });
            /* السماعة عند P: الصندوق في الأسفل والمخروط يتسع نحو الفتحة */
            const sy = LY + SL + 8;
            cx.fillStyle = '#94a3b8'; cx.strokeStyle = '#e2e8f0'; cx.lineWidth = 1.5;
            cx.beginPath(); cx.rect(XP - 13, sy + 22, 26, 20); cx.fill(); cx.stroke();
            cx.beginPath(); cx.moveTo(XP - 13, sy + 22); cx.lineTo(XP - 26, sy); cx.lineTo(XP + 26, sy); cx.lineTo(XP + 13, sy + 22); cx.closePath(); cx.fill(); cx.stroke();
            /* الصوت: أقواس تصعد من السماعة إلى الفتحة + سهم «الصوت» */
            cx.strokeStyle = '#fde68a'; cx.lineWidth = 2.2;
            for (let i = 0; i < 3; i++) { const ph = (c.t * 1.2 + i / 3) % 1, yy = sy - 2 - ph * 40; cx.globalAlpha = (S.run || c.ac ? 1 : 0.5) * (1 - ph); cx.beginPath(); cx.arc(XP, yy + 10, 14, Math.PI * 1.2, Math.PI * 1.8); cx.stroke(); }
            cx.globalAlpha = 1; cx.fillStyle = '#fde68a'; cx.strokeStyle = '#fde68a';
            cx.beginPath(); cx.moveTo(XP - 48, sy + 6); cx.lineTo(XP - 48, sy - 34); cx.stroke();
            cx.beginPath(); cx.moveTo(XP - 48, sy - 40); cx.lineTo(XP - 53, sy - 31); cx.lineTo(XP - 43, sy - 31); cx.closePath(); cx.fill();
            cx.textAlign = 'right'; cx.fillText('الصوت', XP - 56, sy - 12);
            /* الميك/الأذن عند Q: الرأس نحو الفتحة والمقبض للأعلى، والأقواس الواردة تقوى بقوة التداخل */
            const my0 = UY - SL - 8;
            cx.fillStyle = '#cbd5e1'; cx.strokeStyle = '#e2e8f0'; cx.lineWidth = 1.5;
            cx.beginPath(); cx.ellipse(XP, my0 - 14, 13, 14, 0, 0, 7); cx.fill(); cx.stroke();
            cx.beginPath(); cx.rect(XP - 5, my0 - 50, 10, 24); cx.fill(); cx.stroke();
            cx.strokeStyle = '#475569'; cx.lineWidth = 1; for (let i = -1; i <= 1; i++) { cx.beginPath(); cx.moveTo(XP - 9, my0 - 14 + i * 5); cx.lineTo(XP + 9, my0 - 14 + i * 5); cx.stroke(); }
            cx.strokeStyle = '#fde68a'; cx.lineWidth = 2;
            for (let i = 0; i < 2; i++) { const ph = (c.t * 1.2 + i / 2) % 1; cx.globalAlpha = I * (1 - ph) * (S.run || c.ac ? 1 : 0.5); cx.beginPath(); cx.arc(XP, my0 + 4 + ph * -0, 6 + ph * 12, Math.PI * 1.2, Math.PI * 1.8); cx.stroke(); }
            cx.globalAlpha = 1;
            /* مقياس شدة الصوت */
            const mx = XP + 44, my = UY - 112, mh = 74; cx.strokeStyle = 'rgba(255,255,255,.55)'; cx.lineWidth = 1; cx.strokeRect(mx, my, 14, mh);
            const g = cx.createLinearGradient(0, my + mh, 0, my); g.addColorStop(0, '#34d399'); g.addColorStop(1, '#fde047'); cx.fillStyle = g; cx.fillRect(mx + 1, my + mh - 1 - (mh - 2) * I, 12, (mh - 2) * I);
            cx.fillStyle = '#fde68a'; cx.font = '700 12px Cairo,sans-serif'; cx.textAlign = 'left'; cx.fillText(Math.round(I * 100) + '%', mx + 20, my + mh / 2 + 4);
            /* التسميات */
            cx.fillStyle = '#e5e7eb'; cx.textAlign = 'center';
            cx.fillText('A', XA - 46, MY + 4); cx.fillText('B', xB + 44, MY + 4); cx.fillText('P', XP + 22, LY + 28); cx.fillText('Q', XP + 22, UY - 24);
            cx.fillStyle = '#fde68a'; cx.fillText('سماعة (Speaker)', XP, LY + SL + 74); cx.fillText('ميك / أذن', XP, UY - SL - 66);
            /* رسم I/I₀ مقابل x */
            const gx0 = 70, gx1 = W - 24, gy0 = 350, gh = 70; cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.lineWidth = 1; cx.strokeRect(gx0, gy0, gx1 - gx0, gh);
            const GX = x => gx0 + x / 40 * (gx1 - gx0), GY = i => gy0 + gh - 4 - i * (gh - 8);
            cx.beginPath(); for (let i = 0; i <= 160; i++) { const xx = i / 4, yy = Math.pow(Math.cos(2 * Math.PI * xx / l), 2); i ? cx.lineTo(GX(xx), GY(yy)) : cx.moveTo(GX(xx), GY(yy)); } cx.strokeStyle = '#fdba74'; cx.lineWidth = 2; cx.stroke();
            for (let n = 0; n * l / 2 <= 40; n++) { cx.fillStyle = '#34d399'; cx.beginPath(); cx.arc(GX(n * l / 2), GY(1), 3, 0, 7); cx.fill(); }
            for (let n = 0; (2 * n + 1) * l / 4 <= 40; n++) { cx.strokeStyle = '#cbd5e1'; cx.lineWidth = 1.4; cx.beginPath(); cx.arc(GX((2 * n + 1) * l / 4), GY(0), 3, 0, 7); cx.stroke(); }
            cx.setLineDash([4, 3]); cx.strokeStyle = 'rgba(253,230,138,.8)'; cx.beginPath(); cx.moveTo(GX(S.x), gy0); cx.lineTo(GX(S.x), gy0 + gh); cx.stroke(); cx.setLineDash([]);
            cx.fillStyle = '#fde047'; cx.beginPath(); cx.arc(GX(S.x), GY(I), 4.5, 0, 7); cx.fill();
            cx.fillStyle = '#cbd5e1'; cx.textAlign = 'right'; cx.fillText('I/I₀', gx0 - 6, gy0 + 14); cx.textAlign = 'center'; cx.fillText('x (cm)', gx0 - 26, gy0 + gh + 16);
            [0, 10, 20, 30, 40].forEach(t => cx.fillText(t, GX(t), gy0 + gh + 16 - (t === 20 ? 0 : 0)));
            cx.textAlign = 'left';
        },
        given(S) { return [['f', S.f, 'Hz', 'f', 0], ['v', S.v, 'm/s', 'v', 0], ['x', S.x, 'cm', 'x', 1]]; },
        /* [ك3] اسحب الأنبوب المنزلق (الأصفر) باليد في أي وقت: يبقى حيث تتركه */
        grab: {
            hit(S, c, p) { const xb = XB0 + S.x * SC; return Math.abs(p.x - xb) <= 40 && Math.abs(p.y - MY) <= 52; },
            start(S, c, p) { c.off = p.x - (XB0 + S.x * SC); c.auto = false; },
            move(S, c, p) { S.x = Math.max(0, Math.min(40, (p.x - (c.off || 0) - XB0) / SC)); }
        },
        save(S, c) { return { auto: !!c.auto, dir: c.dir || 1 }; },
        restore(S, c, s) { c.auto = !!s.auto; c.dir = s.dir || 1; },
        result(S, c) {
            const l = lam(S), d = 2 * S.x, I = inten(S), ph = 360 * d / l, near = Math.abs(I - 1) < 0.05 ? 'بنّاء' : I < 0.05 ? 'هدّام' : 'جزئي';
            return [['λ = v/f', l.toFixed(1), 'cm'], ['Δ = 2x', d.toFixed(1), 'cm'], ['Δφ = 360°·Δ/λ', ph.toFixed(0), '°'], ['I/I₀ = cos²(πΔ/λ)', (I * 100).toFixed(0), '%'], ['التداخل', near, ''],
                ['أول نهاية صغرى x = λ/4', (l / 4).toFixed(1), 'cm'], ['λ = 2·Δx (بين صغريين)', (l).toFixed(1), 'cm']];
        }
    });
})();
