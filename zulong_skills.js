class DragonFireBreathSystem {
    constructor(canvas, chaseController) {
        this.canvas = canvas;
        this.chaseController = chaseController;

        this.particles = [];
        this.embers = [];
        this.burstRings = [];
        this.isBreathing = false;
        this.breathTimer = 0;
        this.cooldownTimer = 0;
        this.emitterX = 0;
        this.emitterY = 0;
        this.emitterAngle = 0;

        this.headSegment = null;

        this.fireBreathDuration = 1.8;
        this.fireBreathCooldown = 3.5;

        this.playerX = 0;
        this.playerY = 0;

        this.performanceConfig = {
            maxParticles: 1000,
            targetFPS: 55,
            checkInterval: 30,
            degradeThreshold: 8,
            recoverThreshold: 15,
            levels: [
                { particles: 1000, embers: 220, label: 'High' },
                { particles: 700, embers: 160, label: 'Medium' },
                { particles: 450, embers: 100, label: 'Low' },
                { particles: 280, embers: 60, label: 'Minimal' },
                { particles: 160, embers: 30, label: 'Eco' }
            ],
            currentLevelIndex: 0,
            frameTimes: [],
            lowFrameCount: 0,
            highFrameCount: 0,
            fps: 60,
            lastCheckTime: 0
        };
    }

    setPlayerPosition(x, y) {
        this.playerX = x;
        this.playerY = y;
    }

    getHeadPosition() {
        if (this.headSegment) {
            return {
                x: this.headSegment.x,
                y: this.headSegment.y,
                angle: this.headSegment.angle,
                radius: this.headSegment.radius
            };
        }
        const vMouse = this.chaseController.vMouse;
        const headOffset = 40;
        return {
            x: vMouse.x + Math.cos(vMouse.baseAngle || vMouse.angle || 0) * headOffset,
            y: vMouse.y + Math.sin(vMouse.baseAngle || vMouse.angle || 0) * headOffset,
            angle: vMouse.baseAngle || vMouse.angle || 0
        };
    }

    getSnoutTip(head) {
        const r = (head.radius || 15.4) * 1.2;
        const snoutDist = r * 3.6 * 1.5;
        return {
            x: head.x + Math.cos(head.angle) * snoutDist,
            y: head.y + Math.sin(head.angle) * snoutDist,
            angle: head.angle,
        };
    }

    startBreath() {
        if (this.cooldownTimer <= 0) {
            this.isBreathing = true;
            this.breathTimer = this.fireBreathDuration;
            const head = this.getHeadPosition();
            this.emitterX = head.x;
            this.emitterY = head.y;
            this.emitterAngle = head.angle;
        }
    }

    clearAll() {
        this.isBreathing = false;
        this.breathTimer = 0;
    }

    forceClearAll() {
        this.particles = [];
        this.embers = [];
        this.burstRings = [];
        this.isBreathing = false;
        this.breathTimer = 0;
    }

    updatePerformanceMonitor(deltaTime) {
        const pc = this.performanceConfig;
        pc.frameTimes.push(deltaTime);
        if (pc.frameTimes.length > 10) pc.frameTimes.shift();

        if (pc.frameTimes.length >= 10) {
            const avgFrameTime = pc.frameTimes.reduce((a, b) => a + b, 0) / pc.frameTimes.length;
            pc.fps = Math.round(1 / avgFrameTime);

            if (pc.fps < pc.targetFPS) {
                pc.lowFrameCount++;
                pc.highFrameCount = 0;
            } else if (pc.fps > pc.targetFPS + 5) {
                pc.highFrameCount++;
                pc.lowFrameCount = 0;
            }
        }

        const now = performance.now();
        if (now - pc.lastCheckTime > pc.checkInterval * 1000) {
            pc.lastCheckTime = now;

            if (pc.lowFrameCount >= pc.degradeThreshold && pc.currentLevelIndex < pc.levels.length - 1) {
                pc.currentLevelIndex++;
                pc.lowFrameCount = 0;
            }

            if (pc.highFrameCount >= pc.recoverThreshold && pc.currentLevelIndex > 0) {
                pc.currentLevelIndex--;
                pc.highFrameCount = 0;
            }

            pc.maxParticles = pc.levels[pc.currentLevelIndex].particles;
        }
    }

    getCurrentEmberLimit() {
        return this.performanceConfig.levels[this.performanceConfig.currentLevelIndex].embers;
    }

    emitFireBreath(head, dt) {
        const { x: tipX, y: tipY, angle: headAngle } = this.getSnoutTip(head);
        const intensity = Math.min(1.0, this.breathTimer * 2.5);
        const pc = this.performanceConfig;

        if (this.breathTimer <= dt * 2) {
            this.burstRings.push({ x: tipX, y: tipY, r: 4, maxR: 160, life: 0.55, maxLife: 0.55 });
            this.burstRings.push({ x: tipX, y: tipY, r: 2, maxR: 100, life: 0.38, maxLife: 0.38 });
        }

        const coreCount = Math.ceil((8 + intensity * 14) * (dt * 60));
        for (let i = 0; i < coreCount; i++) {
            if (this.particles.length >= pc.maxParticles) break;
            const spread = (Math.random() - 0.5) * 0.20;
            const speed = 650 + Math.random() * 350;
            const ml = 0.75 + Math.random() * 0.50;
            this.particles.push({
                x: tipX + (Math.random() - 0.5) * 6,
                y: tipY + (Math.random() - 0.5) * 6,
                vx: Math.cos(headAngle + spread) * speed,
                vy: Math.sin(headAngle + spread) * speed,
                life: ml, maxLife: ml,
                size: 10 + Math.random() * 12,
                curlRate: (Math.random() - 0.5) * 0.5,
                layer: 0,
                travelAngle: headAngle + spread,
                wave: Math.random() * Math.PI * 2,
                hasDamaged: false,
            });
        }

        const midCount = Math.ceil((16 + intensity * 22) * (dt * 60));
        for (let i = 0; i < midCount; i++) {
            if (this.particles.length >= pc.maxParticles) break;
            const spread = (Math.random() - 0.5) * 0.45;
            const speed = 450 + Math.random() * 280;
            const ml = 1.10 + Math.random() * 0.65;
            this.particles.push({
                x: tipX + (Math.random() - 0.5) * 14,
                y: tipY + (Math.random() - 0.5) * 14,
                vx: Math.cos(headAngle + spread) * speed,
                vy: Math.sin(headAngle + spread) * speed,
                life: ml, maxLife: ml,
                size: 22 + Math.random() * 24,
                curlRate: (Math.random() - 0.5) * 1.4,
                layer: 1,
                travelAngle: headAngle + spread,
                wave: Math.random() * Math.PI * 2,
                hasDamaged: false,
            });
        }

        const outerCount = Math.ceil((8 + intensity * 14) * (dt * 60));
        for (let i = 0; i < outerCount; i++) {
            if (this.particles.length >= pc.maxParticles) break;
            const spread = (Math.random() - 0.5) * 0.75;
            const speed = 250 + Math.random() * 200;
            const ml = 1.4 + Math.random() * 0.8;
            this.particles.push({
                x: tipX + (Math.random() - 0.5) * 22,
                y: tipY + (Math.random() - 0.5) * 22,
                vx: Math.cos(headAngle + spread) * speed,
                vy: Math.sin(headAngle + spread) * speed,
                life: ml, maxLife: ml,
                size: 38 + Math.random() * 32,
                curlRate: (Math.random() - 0.5) * 2.0,
                layer: 2,
                travelAngle: headAngle + spread,
                wave: Math.random() * Math.PI * 2,
                hasDamaged: false,
            });
        }

        const emberCount = Math.ceil((4 + intensity * 8) * (dt * 60));
        for (let i = 0; i < emberCount; i++) {
            if (this.embers.length >= this.getCurrentEmberLimit()) break;
            const spread = (Math.random() - 0.5) * 1.0;
            const speed = 420 + Math.random() * 320;
            const ml = 0.9 + Math.random() * 1.3;
            this.embers.push({
                x: tipX + (Math.random() - 0.5) * 18,
                y: tipY + (Math.random() - 0.5) * 18,
                vx: Math.cos(headAngle + spread) * speed,
                vy: Math.sin(headAngle + spread) * speed - (30 + Math.random() * 40),
                life: ml, maxLife: ml,
                size: 2.2 + Math.random() * 2.8,
                hasDamaged: false,
            });
        }
    }

    updateFire(dt) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.life -= dt;
            if (p.life <= 0) { this.particles.splice(i, 1); continue; }

            const t = p.life / p.maxLife;

            const perpAngle = p.travelAngle + Math.PI / 2;
            const curlForce = p.curlRate * dt * 90 * (0.5 + 0.5 * (1 - t));
            p.vx += Math.cos(perpAngle) * curlForce;
            p.vy += Math.sin(perpAngle) * curlForce;

            p.wave += dt * 4.5;
            const waveForce = Math.sin(p.wave) * dt * 20;
            p.vx += Math.cos(perpAngle) * waveForce;
            p.vy += Math.sin(perpAngle) * waveForce;

            p.travelAngle = Math.atan2(p.vy, p.vx);

            const dec = Math.pow(0.986, dt * 60);
            p.vx *= dec;
            p.vy *= dec;

            const ageFactor = 1 - t;
            p.vy -= dt * 28 * ageFactor;

            p.x += p.vx * dt;
            p.y += p.vy * dt;
        }

        for (let i = this.embers.length - 1; i >= 0; i--) {
            const e = this.embers[i];
            e.life -= dt;
            if (e.life <= 0) { this.embers.splice(i, 1); continue; }
            e.vy += dt * 55;
            e.vx *= Math.pow(0.994, dt * 60);
            e.x += e.vx * dt;
            e.y += e.vy * dt;
        }

        for (let i = this.burstRings.length - 1; i >= 0; i--) {
            const b = this.burstRings[i];
            b.life -= dt;
            if (b.life <= 0) { this.burstRings.splice(i, 1); continue; }
            const expandSpeed = (b.maxR - b.r) * dt * 7;
            b.r += expandSpeed;
        }
    }

    update(deltaTime, playerX, playerY, isChasing, currentHPPercent) {
        this.setPlayerPosition(playerX, playerY);
        this.updatePerformanceMonitor(deltaTime);

        if (this.cooldownTimer > 0) {
            this.cooldownTimer -= deltaTime;
        }

        if (this.isBreathing) {
            const head = this.getHeadPosition();
            this.emitterX = head.x;
            this.emitterY = head.y;
            this.emitterAngle = Math.atan2(this.playerY - head.y, this.playerX - head.x);

            this.breathTimer -= deltaTime;
            if (this.breathTimer <= 0) {
                this.isBreathing = false;
                this.cooldownTimer = this.fireBreathCooldown;
            }

            this.emitFireBreath(head, deltaTime);
        } else {
            const hpPercent = Math.max(0, Math.min(1, currentHPPercent || 0.5));
            const probability = 0.04 * (2 - hpPercent);

            if (isChasing && this.cooldownTimer <= 0 && Math.random() < probability) {
                this.startBreath();
            }
        }

        this.updateFire(deltaTime);
    }

    draw(ctx) {
        if (this.particles.length === 0 && this.embers.length === 0 && this.burstRings.length === 0) return;

        const head = this.getHeadPosition();
        const { x: tipX, y: tipY } = this.getSnoutTip(head);

        ctx.save();
        ctx.globalCompositeOperation = 'screen';

        if (this.isBreathing || this.breathTimer > 0) {
            const glowIntensity = Math.min(1, this.breathTimer * 3) * Math.min(1, (this.particles.length / 20));
            if (glowIntensity > 0.01) {
                const glowGrad = ctx.createRadialGradient(tipX, tipY, 0, tipX, tipY, 100);
                glowGrad.addColorStop(0, `rgba(255, 255, 255, ${glowIntensity * 0.32})`);
                glowGrad.addColorStop(0.35, `rgba(210, 215, 225, ${glowIntensity * 0.20})`);
                glowGrad.addColorStop(0.7, `rgba(150, 155, 165, ${glowIntensity * 0.09})`);
                glowGrad.addColorStop(1, 'rgba(90, 95, 105, 0)');
                ctx.fillStyle = glowGrad;
                ctx.beginPath();
                ctx.arc(tipX, tipY, 60, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        for (const p of this.particles) {
            if (p.layer !== 2) continue;
            const t = p.life / p.maxLife;
            const size = Math.max(1, p.size * Math.pow(Math.sin(t * Math.PI), 0.6) * 0.85);
            const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, size);
            grad.addColorStop(0,   `rgba(145, 150, 160, ${t * 0.35})`);
            grad.addColorStop(0.40,`rgba(100, 105, 115, ${t * 0.22})`);
            grad.addColorStop(0.75, `rgba(65,  70,  80, ${t * 0.10})`);
            grad.addColorStop(1,   'rgba(40, 45, 55, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
            ctx.fill();
        }

        for (const p of this.particles) {
            if (p.layer !== 1) continue;
            const t = p.life / p.maxLife;
            const size = Math.max(1, p.size * Math.pow(Math.sin(t * Math.PI), 0.5) * 0.88);
            const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, size);
            grad.addColorStop(0,   `rgba(235, 240, 245, ${t * 0.55})`);
            grad.addColorStop(0.22,`rgba(195, 202, 212, ${t * 0.48})`);
            grad.addColorStop(0.50,`rgba(155, 165, 178, ${t * 0.34})`);
            grad.addColorStop(0.78,`rgba(110, 120, 135, ${t * 0.18})`);
            grad.addColorStop(1,   'rgba(70, 80, 95, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
            ctx.fill();
        }

        for (const p of this.particles) {
            if (p.layer !== 0) continue;
            const t = p.life / p.maxLife;
            const size = Math.max(1, p.size * Math.pow(Math.sin(t * Math.PI), 0.45) * 0.90);
            const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, size);
            grad.addColorStop(0,   `rgba(255, 255, 255, ${t * 0.72})`);
            grad.addColorStop(0.15,`rgba(250, 252, 254, ${t * 0.68})`);
            grad.addColorStop(0.38,`rgba(225, 230, 238, ${t * 0.58})`);
            grad.addColorStop(0.62,`rgba(195, 202, 212, ${t * 0.42})`);
            grad.addColorStop(0.85,`rgba(160, 170, 182, ${t * 0.20})`);
            grad.addColorStop(1,   'rgba(120, 130, 145, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
            ctx.fill();
        }

        for (const e of this.embers) {
            const t = e.life / e.maxLife;
            const haloR = e.size * 4 * t;
            const haloGrad = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, haloR);
            haloGrad.addColorStop(0,   `rgba(255, 255, 255, ${t * 0.42})`);
            haloGrad.addColorStop(0.35, `rgba(220, 225, 232, ${t * 0.28})`);
            haloGrad.addColorStop(0.65, `rgba(180, 188, 198, ${t * 0.14})`);
            haloGrad.addColorStop(1,   'rgba(140, 150, 162, 0)');
            ctx.fillStyle = haloGrad;
            ctx.beginPath();
            ctx.arc(e.x, e.y, haloR, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = `rgba(255, 255, 255, ${t * 0.75})`;
            ctx.beginPath();
            ctx.arc(e.x, e.y, e.size * t * 0.85, 0, Math.PI * 2);
            ctx.fill();
        }

        for (const b of this.burstRings) {
            const t = b.life / b.maxLife;
            const easeT = 1 - Math.pow(1 - t, 2);

            ctx.strokeStyle = `rgba(210, 218, 228, ${easeT * 0.52})`;
            ctx.lineWidth = 2.5 * easeT;
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = `rgba(255, 255, 255, ${easeT * 0.40})`;
            ctx.lineWidth = 1.2 * easeT;
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.r * 0.55, 0, Math.PI * 2);
            ctx.stroke();

            if (t > 0.7) {
                const flashAlpha = ((t - 0.7) / 0.3);
                const flashGrad = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, 18);
                flashGrad.addColorStop(0, `rgba(255,255,255,${flashAlpha * 0.65})`);
                flashGrad.addColorStop(0.4, `rgba(230,235,242,${flashAlpha * 0.38})`);
                flashGrad.addColorStop(0.75, `rgba(190,198,210,${flashAlpha * 0.18})`);
                flashGrad.addColorStop(1, 'rgba(150,160,172,0)');
                ctx.fillStyle = flashGrad;
                ctx.beginPath();
                ctx.arc(b.x, b.y, 18, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        ctx.restore();
    }

    checkPlayerCollision(playerX, playerY, playerRadius) {
        let damage = 0;
        let hitThisFrame = false;

        for (const p of this.particles) {
            if (!p.hasDamaged) {
                const dist = Math.hypot(playerX - p.x, playerY - p.y);
                if (dist < p.size * 1.2 + playerRadius) {
                    damage += p.layer === 0 ? 15 : (p.layer === 1 ? 10 : 5);
                    p.hasDamaged = true;
                    hitThisFrame = true;
                }
            }
        }

        for (const e of this.embers) {
            if (!e.hasDamaged) {
                const dist = Math.hypot(playerX - e.x, playerY - e.y);
                if (dist < e.size * 3 + playerRadius) {
                    damage += 6;
                    e.hasDamaged = true;
                    hitThisFrame = true;
                }
            }
        }

        if (hitThisFrame && damage > 0) {
            damage = Math.min(damage, 25);
        }

        return damage;
    }
}
