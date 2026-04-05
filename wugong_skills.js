class CentipedeSkillSystem {
    constructor(canvas, chaseController) {
        this.canvas = canvas;
        this.chaseController = chaseController;
        
        this.skills = [];
        this.skillCooldown = 0;
        this.baseCooldown = 0.8;
        
        this.playerX = 0;
        this.playerY = 0;
        this.segments = null;
    }
    
    setSegments(segments) {
        this.segments = segments;
    }
    
    getHeadPosition() {
        if (this.segments && this.segments.length > 0) {
            const head = this.segments[0];
            const headRadius = 28;
            const offsetX = Math.cos(head.angle) * headRadius;
            const offsetY = Math.sin(head.angle) * headRadius;
            return {
                x: head.x + offsetX,
                y: head.y + offsetY,
                angle: head.angle
            };
        }
        return {
            x: this.chaseController.vMouse.x,
            y: this.chaseController.vMouse.y,
            angle: 0
        };
    }
    
    setPlayerPosition(x, y) {
        this.playerX = x;
        this.playerY = y;
    }
    
    clearAllSkills() {
        this.skills.forEach(skill => {
            skill.stopChasing = true;
        });
    }
    
    forceClearAllSkills() {
        this.skills = [];
    }
    
    update(deltaTime, playerX, playerY, isChasing, currentHPPercent) {
        this.setPlayerPosition(playerX, playerY);
        
        if (this.skillCooldown > 0) {
            this.skillCooldown -= deltaTime;
        }
        
        for (let i = this.skills.length - 1; i >= 0; i--) {
            const skill = this.skills[i];
            skill.update(deltaTime, playerX, playerY);
            
            if (skill.isDead) {
                if (skill.type === 'explosive' && skill.shouldSplit) {
                    this.createSplitPoisons(skill.x, skill.y);
                }
                this.skills.splice(i, 1);
            }
        }
        
        const hpPercent = Math.max(0, Math.min(1, currentHPPercent || 0.5));
        const probability = 0.18 * (2 - hpPercent);
        
        if (isChasing && this.skillCooldown <= 0 && Math.random() < probability) {
            this.useRandomSkill();
        }
    }
    
    useRandomSkill() {
        const r = Math.random();
        if (r < 0.45) {
            this.shootExplosivePoison();
        } else if (r < 0.80) {
            this.shootBouncePoison();
        } else {
            this.shootTrackingPoison();
        }
        
        this.skillCooldown = this.baseCooldown + Math.random() * 0.8;
    }
    
    shootExplosivePoison() {
        const head = this.getHeadPosition();
        const angle = Math.atan2(this.playerY - head.y, this.playerX - head.x);
        
        this.skills.push(new ExplosivePoison(head.x, head.y, angle, this.canvas));
    }
    
    shootBouncePoison() {
        const head = this.getHeadPosition();
        const angle = Math.atan2(this.playerY - head.y, this.playerX - head.x);
        
        this.skills.push(new BouncePoison(head.x, head.y, angle, this.canvas));
    }
    
    shootTrackingPoison() {
        const head = this.getHeadPosition();
        const count = 3;
        
        for (let i = 0; i < count; i++) {
            const offsetAngle = (i - 1) * 0.3;
            const poison = new TrackingPoison(head.x, head.y, this.canvas);
            poison.currentAngle = Math.atan2(this.playerY - head.y, this.playerX - head.x) + offsetAngle;
            this.skills.push(poison);
        }
    }
    
    createSplitPoisons(x, y) {
        const count = 6 + Math.floor(Math.random() * 4);
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
            this.skills.push(new SplitPoison(x, y, angle, this.canvas));
        }
    }
    
    draw(ctx) {
        for (const skill of this.skills) {
            skill.draw(ctx);
        }
    }
    
    checkPlayerCollision(playerX, playerY, playerRadius) {
        let damage = 0;
        for (const skill of this.skills) {
            if (skill.checkCollision && !skill.hasDamaged) {
                const dmg = skill.checkCollision(playerX, playerY, playerRadius);
                if (dmg > 0) {
                    damage += dmg;
                    skill.hasDamaged = true;
                    if (skill.type === 'tracking' || skill.type === 'split') {
                        skill.isDead = true;
                    }
                }
            }
        }
        return damage;
    }
}

class ExplosivePoison {
    constructor(x, y, angle, canvas) {
        this.type = 'explosive';
        this.x = x;
        this.y = y;
        this.canvas = canvas;
        this.speed = 700 + Math.random() * 200;
        this.vx = Math.cos(angle) * this.speed;
        this.vy = Math.sin(angle) * this.speed;
        this.radius = 12;
        this.lifeTime = 1.8;
        this.timer = 0;
        this.shouldSplit = false;
        this.isDead = false;
        this.hasDamaged = false;
        this.trailPositions = [];
        this.pulsePhase = 0;
    }
    
    update(deltaTime, playerX, playerY) {
        this.timer += deltaTime;
        this.pulsePhase += deltaTime * 12;
        
        this.trailPositions.unshift({x: this.x, y: this.y});
        if (this.trailPositions.length > 10) this.trailPositions.pop();
        
        this.x += this.vx * deltaTime;
        this.y += this.vy * deltaTime;
        
        const margin = 15;
        if (this.x < margin || this.x > this.canvas.width - margin ||
            this.y < margin || this.y > this.canvas.height - margin) {
            this.shouldSplit = true;
            this.isDead = true;
        }
        
        if (this.timer >= this.lifeTime) {
            this.shouldSplit = true;
            this.isDead = true;
        }
    }
    
    draw(ctx) {
        const pulseSize = this.radius * (1 + Math.sin(this.pulsePhase) * 0.15);

        for (let i = 0; i < this.trailPositions.length; i++) {
            const trail = this.trailPositions[i];
            const alpha = (1 - i / this.trailPositions.length) * 0.35;
            const size = pulseSize * (1 - i / this.trailPositions.length * 0.6);

            ctx.save();
            ctx.shadowBlur = size * 1.2;
            ctx.shadowColor = `rgba(200,200,200,${alpha * 0.5})`;

            const tGrad = ctx.createRadialGradient(trail.x, trail.y, 0, trail.x, trail.y, size);
            tGrad.addColorStop(0, `rgba(220,220,220,${alpha})`);
            tGrad.addColorStop(0.5, `rgba(150,150,150,${alpha * 0.4})`);
            tGrad.addColorStop(1, `rgba(80,80,80,0)`);

            ctx.fillStyle = tGrad;
            ctx.beginPath();
            ctx.arc(trail.x, trail.y, size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        ctx.save();
        const glowR = pulseSize * 2.2;
        ctx.shadowBlur = 35 + Math.sin(this.pulsePhase * 0.7) * 10;
        ctx.shadowColor = 'rgba(180,180,180,0.45)';

        const hx = this.x - pulseSize * 0.32;
        const hy = this.y - pulseSize * 0.32;
        const coreGrad = ctx.createRadialGradient(hx, hy, 0, this.x, this.y, pulseSize);
        coreGrad.addColorStop(0, 'rgba(245,245,245,0.85)');
        coreGrad.addColorStop(0.25, 'rgba(210,210,210,0.55)');
        coreGrad.addColorStop(0.55, 'rgba(140,140,140,0.25)');
        coreGrad.addColorStop(1, 'rgba(60,60,60,0.02)');

        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(this.x, this.y, pulseSize, 0, Math.PI * 2);
        ctx.fill();

        const haloGrad = ctx.createRadialGradient(this.x, this.y, pulseSize * 0.7, this.x, this.y, glowR);
        haloGrad.addColorStop(0, 'rgba(200,200,200,0)');
        haloGrad.addColorStop(0.5, `rgba(170,170,170,${0.08 + Math.sin(this.pulsePhase) * 0.05})`);
        haloGrad.addColorStop(1, 'rgba(100,100,100,0)');

        ctx.fillStyle = haloGrad;
        ctx.beginPath();
        ctx.arc(this.x, this.y, glowR, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(255,255,255,${0.5 + Math.sin(this.pulsePhase) * 0.2})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(this.x, this.y, pulseSize * 0.55, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();
    }
    
    checkCollision(playerX, playerY, playerRadius) {
        const dist = Math.hypot(playerX - this.x, playerY - this.y);
        if (dist < this.radius + playerRadius) {
            return 15;
        }
        return 0;
    }
}

class SplitPoison {
    constructor(x, y, angle, canvas) {
        this.type = 'split';
        this.x = x;
        this.y = y;
        this.canvas = canvas;
        this.speed = 450 + Math.random() * 150;
        this.vx = Math.cos(angle) * this.speed;
        this.vy = Math.sin(angle) * this.speed;
        this.radius = 6 + Math.random() * 3;
        this.lifeTime = 1.2;
        this.timer = 0;
        this.isDead = false;
        this.hasDamaged = false;
    }
    
    update(deltaTime, playerX, playerY) {
        this.timer += deltaTime;
        
        this.x += this.vx * deltaTime;
        this.y += this.vy * deltaTime;
        
        this.vx *= 0.99;
        this.vy *= 0.99;
        
        if (this.timer >= this.lifeTime) {
            this.isDead = true;
        }
        
        const margin = 10;
        if (this.x < -margin || this.x > this.canvas.width + margin ||
            this.y < -margin || this.y > this.canvas.height + margin) {
            this.isDead = true;
        }
    }
    
    draw(ctx) {
        const lifeRatio = this.timer / this.lifeTime;
        const baseAlpha = 1 - lifeRatio * 0.5;
        const size = this.radius * (1 - lifeRatio * 0.3);

        if (!this._flickerSeed) this._flickerSeed = Math.random() * 1000;
        const flicker = 0.55 + Math.sin(this.timer * 25 + this._flickerSeed) * 0.35 + Math.sin(this.timer * 40 + this._flickerSeed * 1.7) * 0.1;
        const finalAlpha = baseAlpha * flicker;

        ctx.save();
        ctx.globalAlpha = finalAlpha;

        const glowR = size * 2.8;
        ctx.shadowBlur = size * 2.5;
        ctx.shadowColor = `rgba(160,160,160,${finalAlpha * 0.4})`;

        const hx = this.x - size * 0.28;
        const hy = this.y - size * 0.28;
        const coreGrad = ctx.createRadialGradient(hx, hy, 0, this.x, this.y, size);
        coreGrad.addColorStop(0, `rgba(240,240,240,${0.8 * finalAlpha})`);
        coreGrad.addColorStop(0.3, `rgba(195,195,195,${0.45 * finalAlpha})`);
        coreGrad.addColorStop(0.65, `rgba(120,120,120,${0.15 * finalAlpha})`);
        coreGrad.addColorStop(1, 'rgba(40,40,40,0)');

        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(this.x, this.y, size, 0, Math.PI * 2);
        ctx.fill();

        const outerGlow = ctx.createRadialGradient(this.x, this.y, size * 0.4, this.x, this.y, glowR);
        outerGlow.addColorStop(0, 'rgba(170,170,170,0)');
        outerGlow.addColorStop(0.45, `rgba(140,140,140,${0.05 * finalAlpha})`);
        outerGlow.addColorStop(1, 'rgba(60,60,60,0)');

        ctx.fillStyle = outerGlow;
        ctx.beginPath();
        ctx.arc(this.x, this.y, glowR, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = size * 1.2;
        ctx.shadowColor = `rgba(210,210,210,${finalAlpha * 0.6})`;
        ctx.fillStyle = `rgba(250,250,250,${0.4 * finalAlpha})`;
        ctx.beginPath();
        ctx.arc(this.x - size * 0.2, this.y - size * 0.2, size * 0.22, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
    
    checkCollision(playerX, playerY, playerRadius) {
        const dist = Math.hypot(playerX - this.x, playerY - this.y);
        if (dist < this.radius + playerRadius) {
            return 8;
        }
        return 0;
    }
}

class BouncePoison {
    constructor(x, y, angle, canvas) {
        this.type = 'bounce';
        this.x = x;
        this.y = y;
        this.canvas = canvas;
        this.speed = 650 + Math.random() * 200;
        this.vx = Math.cos(angle) * this.speed;
        this.vy = Math.sin(angle) * this.speed;
        this.radius = 14;
        this.lifeTime = 6;
        this.timer = 0;
        this.isDead = false;
        this.bounces = 0;
        this.maxBounces = 6;
        this.hasDamaged = false;
        this.rotationAngle = 0;
        this.spikes = 8;
    }
    
    update(deltaTime, playerX, playerY) {
        this.timer += deltaTime;
        this.rotationAngle += deltaTime * 8;
        
        this.x += this.vx * deltaTime;
        this.y += this.vy * deltaTime;
        
        const margin = 20;
        
        if (this.x < margin) {
            this.vx = Math.abs(this.vx) * 1.1;
            this.x = margin;
            this.bounces++;
            this.radius *= 0.85;
        } else if (this.x > this.canvas.width - margin) {
            this.vx = -Math.abs(this.vx) * 1.1;
            this.x = this.canvas.width - margin;
            this.bounces++;
            this.radius *= 0.85;
        }
        
        if (this.y < margin) {
            this.vy = Math.abs(this.vy) * 1.1;
            this.y = margin;
            this.bounces++;
            this.radius *= 0.85;
        } else if (this.y > this.canvas.height - margin) {
            this.vy = -Math.abs(this.vy) * 1.1;
            this.y = this.canvas.height - margin;
            this.bounces++;
            this.radius *= 0.85;
        }
        
        if (this.timer >= this.lifeTime || this.bounces >= this.maxBounces || this.radius < 4) {
            this.isDead = true;
        }
    }
    
    draw(ctx) {
        const baseAlpha = Math.min(1, (this.lifeTime - this.timer) / 0.5);
        const alpha = baseAlpha > 0 ? baseAlpha : 1;

        ctx.save();
        ctx.globalAlpha = alpha;

        const spikeWave = Math.sin(this.rotationAngle * 2.5) * 0.15 + 1;
        const glowRadius = this.radius * (1.8 + Math.sin(this.rotationAngle * 1.5) * 0.2);

        ctx.shadowBlur = 28 + Math.sin(this.rotationAngle) * 8;
        ctx.shadowColor = 'rgba(160,160,160,0.4)';

        const hx = this.x - this.radius * 0.3;
        const hy = this.y - this.radius * 0.3;
        const coreGrad = ctx.createRadialGradient(hx, hy, 0, this.x, this.y, this.radius);
        coreGrad.addColorStop(0, 'rgba(235,235,235,0.75)');
        coreGrad.addColorStop(0.35, 'rgba(190,190,190,0.45)');
        coreGrad.addColorStop(0.7, 'rgba(120,120,120,0.15)');
        coreGrad.addColorStop(1, 'rgba(50,50,50,0.02)');

        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();

        const haloGrad = ctx.createRadialGradient(this.x, this.y, this.radius * 0.6, this.x, this.y, glowRadius);
        haloGrad.addColorStop(0, 'rgba(180,180,180,0)');
        haloGrad.addColorStop(0.55, `rgba(150,150,150,${0.06 * alpha})`);
        haloGrad.addColorStop(1, 'rgba(80,80,80,0)');

        ctx.fillStyle = haloGrad;
        ctx.beginPath();
        ctx.arc(this.x, this.y, glowRadius, 0, Math.PI * 2);
        ctx.fill();

        for (let i = 0; i < this.spikes; i++) {
            const spikeAngle = (i / this.spikes) * Math.PI * 2 + this.rotationAngle;
            const innerR = this.radius * 0.7;
            const outerR = this.radius * (1.35 * spikeWave);

            const sx = this.x + Math.cos(spikeAngle) * innerR;
            const sy = this.y + Math.sin(spikeAngle) * innerR;
            const ex = this.x + Math.cos(spikeAngle) * outerR;
            const ey = this.y + Math.sin(spikeAngle) * outerR;

            const spikeGrad = ctx.createLinearGradient(sx, sy, ex, ey);
            spikeGrad.addColorStop(0, `rgba(220,220,220,${0.7 * alpha})`);
            spikeGrad.addColorStop(0.4, `rgba(170,170,170,${0.4 * alpha})`);
            spikeGrad.addColorStop(1, 'rgba(90,90,90,0)');

            ctx.strokeStyle = spikeGrad;
            ctx.lineWidth = 2.2 - i % 2 * 0.6;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(ex, ey);
            ctx.stroke();
        }

        ctx.shadowBlur = 12;
        ctx.shadowColor = 'rgba(200,200,200,0.5)';
        ctx.fillStyle = `rgba(240,240,240,${0.35 * alpha})`;
        ctx.beginPath();
        ctx.arc(this.x - this.radius * 0.2, this.y - this.radius * 0.2, this.radius * 0.28, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(255,255,255,${0.35 * alpha})`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius * 0.72, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();
    }
    
    checkCollision(playerX, playerY, playerRadius) {
        const dist = Math.hypot(playerX - this.x, playerY - this.y);
        if (dist < this.radius * 1.2 + playerRadius) {
            return 12 + this.bounces * 2;
        }
        return 0;
    }
}

class TrackingPoison {
    constructor(x, y, canvas) {
        this.type = 'tracking';
        this.x = x;
        this.y = y;
        this.canvas = canvas;
        this.radius = 10;
        this.speed = 700;
        this.lifeTime = 6;
        this.timer = 0;
        this.isDead = false;
        this.hasDamaged = false;
        this.currentAngle = Math.random() * Math.PI * 2;
        this.turnRate = 0.1;
        this.pulsePhase = 0;
        this.trailPositions = [];
    }
    
    update(deltaTime, playerX, playerY) {
        this.timer += deltaTime;
        this.pulsePhase += deltaTime * 10;
        
        if (!this.stopChasing) {
            const dx = playerX - this.x;
            const dy = playerY - this.y;
            const targetAngle = Math.atan2(dy, dx);
            
            let angleDiff = targetAngle - this.currentAngle;
            while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
            while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
            
            this.currentAngle += angleDiff * this.turnRate;
        }
        
        this.x += Math.cos(this.currentAngle) * this.speed * deltaTime;
        this.y += Math.sin(this.currentAngle) * this.speed * deltaTime;
        
        this.trailPositions.unshift({x: this.x, y: this.y});
        if (this.trailPositions.length > 15) this.trailPositions.pop();
        
        if (this.timer >= this.lifeTime) {
            this.isDead = true;
        }
    }
    
    draw(ctx) {
        const pulseSize = this.radius * (1 + Math.sin(this.pulsePhase) * 0.2);

        for (let i = 0; i < this.trailPositions.length; i++) {
            const trail = this.trailPositions[i];
            const ratio = i / this.trailPositions.length;
            const alpha = (1 - ratio) * 0.4;
            const size = pulseSize * (1 - ratio * 0.7);

            ctx.save();
            ctx.shadowBlur = size * 0.8;
            ctx.shadowColor = `rgba(170,170,170,${alpha * 0.35})`;

            const tGrad = ctx.createRadialGradient(trail.x, trail.y, 0, trail.x, trail.y, size);
            tGrad.addColorStop(0, `rgba(210,210,210,${alpha})`);
            tGrad.addColorStop(0.5, `rgba(140,140,140,${alpha * 0.3})`);
            tGrad.addColorStop(1, 'rgba(60,60,60,0)');

            ctx.fillStyle = tGrad;
            ctx.beginPath();
            ctx.arc(trail.x, trail.y, size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        ctx.save();

        const arrowAngle = this.currentAngle;
        const beamLen = pulseSize * 2.8;

        const bx = this.x + Math.cos(arrowAngle) * pulseSize * 0.3;
        const by = this.y + Math.sin(arrowAngle) * pulseSize * 0.3;
        const tipX = this.x + Math.cos(arrowAngle) * beamLen;
        const tipY = this.y + Math.sin(arrowAngle) * beamLen;

        const perpX = -Math.sin(arrowAngle) * pulseSize * 0.5;
        const perpY = Math.cos(arrowAngle) * pulseSize * 0.5;

        ctx.shadowBlur = 20 + Math.sin(this.pulsePhase * 1.5) * 6;
        ctx.shadowColor = 'rgba(170,170,170,0.4)';

        const beamGrad = ctx.createLinearGradient(bx, by, tipX, tipY);
        beamGrad.addColorStop(0, 'rgba(230,230,230,0.5)');
        beamGrad.addColorStop(0.3, 'rgba(200,200,200,0.3)');
        beamGrad.addColorStop(0.7, 'rgba(130,130,130,0.12)');
        beamGrad.addColorStop(1, 'rgba(70,70,70,0)');

        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(this.x + perpX * 0.3, this.y + perpY * 0.3);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(this.x - perpX * 0.3, this.y - perpY * 0.3);
        ctx.closePath();
        ctx.fill();

        ctx.shadowBlur = 25;
        ctx.shadowColor = 'rgba(190,190,190,0.45)';

        const hx = this.x - pulseSize * 0.28;
        const hy = this.y - pulseSize * 0.28;
        const coreGrad = ctx.createRadialGradient(hx, hy, 0, this.x, this.y, pulseSize);
        coreGrad.addColorStop(0, 'rgba(250,250,250,0.9)');
        coreGrad.addColorStop(0.3, 'rgba(210,210,210,0.55)');
        coreGrad.addColorStop(0.65, 'rgba(140,140,140,0.2)');
        coreGrad.addColorStop(1, 'rgba(50,50,50,0)');

        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(this.x, this.y, pulseSize, 0, Math.PI * 2);
        ctx.fill();

        const outerGlowR = pulseSize * 1.7;
        const outerGlow = ctx.createRadialGradient(this.x, this.y, pulseSize * 0.5, this.x, this.y, outerGlowR);
        outerGlow.addColorStop(0, 'rgba(180,180,180,0)');
        outerGlow.addColorStop(0.5, `rgba(150,150,150,${0.06 + Math.sin(this.pulsePhase) * 0.04})`);
        outerGlow.addColorStop(1, 'rgba(80,80,80,0)');

        ctx.fillStyle = outerGlow;
        ctx.beginPath();
        ctx.arc(this.x, this.y, outerGlowR, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 10;
        ctx.shadowColor = 'rgba(220,220,220,0.6)';
        ctx.fillStyle = 'rgba(245,245,245,0.5)';
        ctx.beginPath();
        ctx.arc(this.x - pulseSize * 0.22, this.y - pulseSize * 0.22, pulseSize * 0.22, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
    
    checkCollision(playerX, playerY, playerRadius) {
        const dist = Math.hypot(playerX - this.x, playerY - this.y);
        if (dist < this.radius + playerRadius) {
            return 14;
        }
        return 0;
    }
}
