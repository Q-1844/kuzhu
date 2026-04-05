class PretextTextLayer {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.lineEls = [];
        this.obstacles = [];
        this.allWords = [];
        this.wordIdx = 0;

        this.LINE_HEIGHT = 18;
        this.FONT_SIZE = 11;
        this.COL_GAP = 32;
        this.GUTTER = 40;

        this.measureCtx = document.createElement('canvas').getContext('2d');
        this.measureCtx.font = `${this.FONT_SIZE}px Inter, sans-serif`;

        this.WORDS = [
            "void","darkness","creation","alphabet","chaos","Textscape","warriors","flesh","blood","forged","words",
            "syllable","weapon","sentence","battlefield","strategy","paragraph","chronicle","heroes","ink","pigment",
            "lifeblood","stories","Fragmentation","language","factions","Serifs","elegance","Sans-Serifs","clarity",
            "simplicity","Monospaced","grids","alignment","shadows","letters","ancient","Entities","typographic",
            "energy","geometry","paragraphs","sharks","water","consuming","meaning","whitespace","typo","sentience",
            "hunger","forces","Kerning","positioning","harmony","Leading","dominance","rhythm","Tracking","control",
            "letter-spacing","jungles","sanctuaries","masters","techniques","Ligature-binding","Hyphenation-splitting",
            "Orphan-prevention","Glitch","corruption","fragments","serif","unstable","fracturing","shards","reality",
            "madness","eternal","patrol","margins","widows","orphans","feast","weakness","font","vulnerability",
            "typeface","anatomy","ascenders","sky","descenders","depths","counters","cores","Prime","Entity","infinity",
            "shape","potential","training","glyphs","essence","terrain","density","em-dash","fragility","stroke",
            "foundation","weight","martial","art","destroyed","formation","unexpected","invaders","essential","tension",
            "contrast","reading","scholars","scriptoriums","nature","soldiers","front","scars","italicized","foes",
            "laboratories","manuscript","confrontation","preserve","shatter","echo","committed","survival","consumed",
            "fade","remain","burn","persist","obsolete","spirit","design","generations","epoch","remembers","character",
            "justified","ghosts","deleted","passages","echoes","revised","sentences","abandoned","archives","rediscovered",
            "circle","ready","beginning","disguise","warrior","battle","text","word","letter","form","shape","power",
            "strength","honor","glory","death","life","shadow","light","darkness","void","infinity","eternal","endless"
        ];
    }

    setObstacles(obstacles) {
        this.obstacles = obstacles.filter(o =>
            o && isFinite(o.x) && isFinite(o.y) && isFinite(o.r) && o.r > 0
        );
    }

    generateText(numWords) {
        let text = "";
        for (let i = 0; i < numWords; i++) {
            text += this.WORDS[i % this.WORDS.length] + " ";
            if (i > 0 && i % 12 === 0) text += ". ";
        }
        return text;
    }

    circleIntervalForBand(cx, cy, r, bandTop, bandBottom, hPad, vPad) {
        const top = bandTop - vPad;
        const bottom = bandBottom + vPad;
        if (top >= cy + r || bottom <= cy - r) return null;
        const minDy = cy >= top && cy <= bottom ? 0 : cy < top ? top - cy : cy - bottom;
        if (minDy >= r) return null;
        const maxDx = Math.sqrt(r * r - minDy * minDy);
        return { left: cx - maxDx - hPad, right: cx + maxDx + hPad };
    }

    carveSlots(baseLeft, baseRight, blocked) {
        let slots = [{ left: baseLeft, right: baseRight }];
        for (const iv of blocked) {
            const next = [];
            for (const slot of slots) {
                if (iv.right <= slot.left || iv.left >= slot.right) { next.push(slot); continue; }
                if (iv.left > slot.left) next.push({ left: slot.left, right: iv.left });
                if (iv.right < slot.right) next.push({ left: iv.right, right: slot.right });
            }
            slots = next;
        }
        return slots.filter(s => s.right - s.left >= 20);
    }

    init() {
        while (this.container.firstChild) {
            this.container.removeChild(this.container.firstChild);
        }
        this.lineEls = [];

        const W = window.innerWidth;
        const H = window.innerHeight;

        const bodyTop = 70;
        const bodyH = H - bodyTop - 30;
        const cols = W > 1100 ? 3 : W > 700 ? 2 : 1;
        const totalGutter = this.GUTTER * 2 + this.COL_GAP * (cols - 1);
        const colW = Math.floor((W - totalGutter) / cols);

        const linesPerCol = Math.floor(bodyH / this.LINE_HEIGHT);
        const totalLines = Math.floor(linesPerCol * cols * 1.5);

        for (let i = 0; i < totalLines; i++) {
            const el = document.createElement('div');
            el.className = 'pretext-line';
            el.style.display = 'none';
            this.container.appendChild(el);
            this.lineEls.push(el);
        }

        this.allWords = this.generateText(Math.floor(totalLines / 3)).split(/\s+/).filter(w => w.length > 0);
        this.wordIdx = 0;
    }

    render() {
        const W = window.innerWidth;
        const H = window.innerHeight;

        const bodyTop = 70;
        const bodyH = H - bodyTop - 30;
        const cols = W > 1100 ? 3 : W > 700 ? 2 : 1;
        const totalGutter = this.GUTTER * 2 + this.COL_GAP * (cols - 1);
        const colW = Math.floor((W - totalGutter) / cols);
        const left = Math.round((W - (cols * colW + (cols - 1) * this.COL_GAP)) / 2);
        const linesPerCol = Math.floor(bodyH / this.LINE_HEIGHT);

        this.wordIdx = 0;
        if (this.wordIdx >= this.allWords.length) this.wordIdx = 0;
        let elIdx = 0;

        for (let c = 0; c < cols; c++) {
            const colX = left + c * (colW + this.COL_GAP);

            for (let l = 0; l < linesPerCol; l++) {
                const y = bodyTop + l * this.LINE_HEIGHT;

                const blocked = [];
                for (const o of this.obstacles) {
                    const iv = this.circleIntervalForBand(
                        o.x, o.y, o.r, y, y + this.LINE_HEIGHT, 6, 2
                    );
                    if (iv !== null) blocked.push(iv);
                }

                const slots = this.carveSlots(colX, colX + colW, blocked);

                for (const slot of slots) {
                    let lineText = "";
                    let lineW = 0;
                    const maxWidth = slot.right - slot.left - 4;

                    while (this.wordIdx < this.allWords.length) {
                        const w = this.measureCtx.measureText(this.allWords[this.wordIdx] + " ").width;
                        if (lineW + w > maxWidth && lineText.length > 0) break;
                        lineText += this.allWords[this.wordIdx] + " ";
                        lineW += w;
                        this.wordIdx++;
                        if (this.wordIdx >= this.allWords.length) this.wordIdx = 0;
                    }

                    if (!lineText) continue;

                    const el = this.lineEls[elIdx++];
                    if (!el) continue;
                    el.style.display = '';
                    el.textContent = lineText.trim();
                    el.style.left = `${Math.round(slot.left + 2)}px`;
                    el.style.top = `${y}px`;
                }
            }
        }

        for (let i = elIdx; i < this.lineEls.length; i++) {
            this.lineEls[i].style.display = 'none';
        }
    }

    destroy() {
        while (this.container.firstChild) {
            this.container.removeChild(this.container.firstChild);
        }
        this.lineEls = [];
        this.obstacles = [];
    }
}
