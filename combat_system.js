class CombatSystem {
    constructor() {
        this.playerLives = 3;
        this.playerMaxLives = 3;
        this.isInvincible = false;
        this.invincibleTimer = 0;
        this.invincibleDuration = 1.5;
        this.damageCooldown = 0;
        this.damageCooldownTime = 0.8;
        
        this.hitEffects = [];
    }
    
    reset() {
        this.playerLives = this.playerMaxLives;
        this.isInvincible = false;
        this.invincibleTimer = 0;
        this.damageCooldown = 0;
        this.hitEffects = [];
    }
    
    takeDamage() {
        if (this.isInvincible || this.damageCooldown > 0) return false;
        
        this.playerLives--;
        this.isInvincible = true;
        this.invincibleTimer = this.invincibleDuration;
        this.damageCooldown = this.damageCooldownTime;
        
        return true;
    }
    
    update(deltaTime) {
        if (this.isInvincible) {
            this.invincibleTimer -= deltaTime;
            if (this.invincibleTimer <= 0) {
                this.isInvincible = false;
            }
        }
        
        if (this.damageCooldown > 0) {
            this.damageCooldown -= deltaTime;
        }
        
        for (let i = this.hitEffects.length - 1; i >= 0; i--) {
            this.hitEffects[i].life -= deltaTime * 4;
            if (this.hitEffects[i].life <= 0) {
                this.hitEffects.splice(i, 1);
            }
        }
    }
    
    addHitEffect(x, y, isPlayerHit = false) {
        this.hitEffects.push({
            x: x,
            y: y,
            life: 1,
            maxRadius: isPlayerHit ? 30 : 20,
            isPlayerHit: isPlayerHit
        });
    }
    
    draw(ctx, canvasWidth, canvasHeight) {
        ctx.save();
        
        for (const effect of this.hitEffects) {
            const alpha = Math.max(0, effect.life);
            const radius = effect.maxRadius * (1 - effect.life);
            
            ctx.globalAlpha = alpha * 0.6;
            ctx.strokeStyle = effect.isPlayerHit ? '#ffffff' : '#ffffff';
            ctx.lineWidth = effect.isPlayerHit ? 3 : 2;
            
            ctx.beginPath();
            ctx.arc(effect.x, effect.y, radius, 0, Math.PI * 2);
            ctx.stroke();
            
            if (effect.isPlayerHit) {
                ctx.beginPath();
                ctx.arc(effect.x, effect.y, radius * 0.7, 0, Math.PI * 2);
                ctx.stroke();
            }
        }
        
        ctx.restore();
    }
    
    drawHearts(ctx, canvasWidth) {
        const heartSize = 18;
        const spacing = 28;
        const startX = 24;
        const startY = 24;
        const padding = 4;

        ctx.save();

        for (let i = 0; i < this.playerMaxLives; i++) {
            const x = startX + i * spacing;
            const y = startY;
            const isAlive = i < this.playerLives;

            ctx.save();

            const shadowBlur = isAlive ? 8 : 4;
            const shadowColor = isAlive ? 'rgba(255, 255, 255, 0.25)' : 'rgba(100, 100, 100, 0.15)';
            ctx.shadowColor = shadowColor;
            ctx.shadowBlur = shadowBlur;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 1;

            if (isAlive) {
                const grad = ctx.createRadialGradient(
                    x, y + heartSize * 0.35, heartSize * 0.1,
                    x, y + heartSize * 0.45, heartSize * 0.7
                );
                grad.addColorStop(0, '#ffffff');
                grad.addColorStop(0.5, '#d4d4d4');
                grad.addColorStop(1, '#888888');
                ctx.fillStyle = grad;

                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1.2;

                this._drawHeartPath(ctx, x, y, heartSize);
                ctx.fill();

                ctx.shadowColor = 'transparent';
                ctx.shadowBlur = 0;

                const highlightGrad = ctx.createLinearGradient(
                    x - heartSize * 0.4, y,
                    x + heartSize * 0.2, y + heartSize * 0.5
                );
                highlightGrad.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
                highlightGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.15)');
                highlightGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
                ctx.fillStyle = highlightGrad;
                this._drawHeartPath(ctx, x, y, heartSize);
                ctx.fill();

                ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
                ctx.lineWidth = 0.8;
                this._drawHeartPath(ctx, x, y, heartSize);
                ctx.stroke();
            } else {
                const deadGrad = ctx.createRadialGradient(
                    x, y + heartSize * 0.35, heartSize * 0.05,
                    x, y + heartSize * 0.45, heartSize * 0.65
                );
                deadGrad.addColorStop(0, '#3a3a3a');
                deadGrad.addColorStop(0.6, '#222222');
                deadGrad.addColorStop(1, '#111111');
                ctx.fillStyle = deadGrad;

                ctx.strokeStyle = '#444444';
                ctx.lineWidth = 1;

                this._drawHeartPath(ctx, x, y, heartSize);
                ctx.fill();

                ctx.shadowColor = 'transparent';
                ctx.shadowBlur = 0;

                const innerShadowGrad = ctx.createLinearGradient(
                    x - heartSize * 0.35, y + heartSize * 0.1,
                    x + heartSize * 0.3, y + heartSize * 0.7
                );
                innerShadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.4)');
                innerShadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
                ctx.fillStyle = innerShadowGrad;
                this._drawHeartPath(ctx, x, y, heartSize);
                ctx.fill();

                ctx.strokeStyle = '#333333';
                ctx.lineWidth = 0.8;
                this._drawHeartPath(ctx, x, y, heartSize);
                ctx.stroke();

                ctx.beginPath();
                ctx.moveTo(x - heartSize * 0.28, y + heartSize * 0.38);
                ctx.lineTo(x + heartSize * 0.28, y + heartSize * 0.62);
                ctx.strokeStyle = 'rgba(80, 80, 80, 0.5)';
                ctx.lineWidth = 1.5;
                ctx.lineCap = 'round';
                ctx.stroke();
            }

            ctx.restore();
        }

        ctx.restore();
    }

    _drawHeartPath(ctx, x, y, size) {
        const s = size;
        ctx.beginPath();
        ctx.moveTo(x, y + s * 0.3);
        ctx.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
        ctx.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.9, x, y + s);
        ctx.bezierCurveTo(x, y + s * 0.9, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
        ctx.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3);
        ctx.closePath();
    }
}

class Enemy {
    constructor(maxHp, name) {
        this.maxHp = maxHp;
        this.hp = maxHp;
        this.name = name;
        this.isDead = false;
        this.hitFlashTimer = 0;
        this.hitFlashDuration = 0.15;
    }
    
    reset() {
        this.hp = this.maxHp;
        this.isDead = false;
        this.hitFlashTimer = 0;
    }
    
    takeDamage(damage) {
        if (this.isDead) return 0;
        
        this.hp -= damage;
        this.hitFlashTimer = this.hitFlashDuration;
        
        if (this.hp <= 0) {
            this.hp = 0;
            this.isDead = true;
        }
        
        return damage;
    }
    
    getHpPercent() {
        return this.hp / this.maxHp;
    }
    
    update(deltaTime) {
        if (this.hitFlashTimer > 0) {
            this.hitFlashTimer -= deltaTime;
        }
    }
    
    drawHealthBar(ctx, x, y, width, height) {
        const hpPercent = this.getHpPercent();
        const lineY = y + height / 2;
        const trackWidth = 1.5;

        ctx.save();

        ctx.beginPath();
        ctx.moveTo(x, lineY);
        ctx.lineTo(x + width, lineY);
        ctx.strokeStyle = 'rgba(55, 55, 55, 0.9)';
        ctx.lineWidth = trackWidth;
        ctx.lineCap = 'round';
        ctx.stroke();

        if (hpPercent > 0.001) {
            const fillEndX = x + width * hpPercent;

            const fillGrad = ctx.createLinearGradient(x, lineY - 1, x, lineY + 1);
            fillGrad.addColorStop(0, 'rgba(160, 160, 160, 0.5)');
            fillGrad.addColorStop(0.5, 'rgba(240, 240, 240, 0.95)');
            fillGrad.addColorStop(1, 'rgba(160, 160, 160, 0.5)');

            ctx.beginPath();
            ctx.moveTo(x, lineY);
            ctx.lineTo(fillEndX, lineY);
            ctx.strokeStyle = fillGrad;
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            ctx.stroke();

            ctx.save();
            ctx.shadowColor = 'rgba(255, 255, 255, 0.12)';
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.moveTo(x, lineY);
            ctx.lineTo(fillEndX, lineY);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.restore();

            const mx = fillEndX;
            const ms = 4.5;

            ctx.save();

            ctx.shadowColor = 'rgba(255, 255, 255, 0.25)';
            ctx.shadowBlur = 12;
            ctx.shadowOffsetY = 1.5;

            ctx.beginPath();
            ctx.moveTo(mx, lineY - ms * 1.7);
            ctx.lineTo(mx + ms * 0.85, lineY);
            ctx.lineTo(mx, lineY + ms * 1.7);
            ctx.lineTo(mx - ms * 0.85, lineY);
            ctx.closePath();

            const dGrad = ctx.createLinearGradient(
                mx - ms, lineY - ms,
                mx + ms, lineY + ms
            );
            dGrad.addColorStop(0, '#ffffff');
            dGrad.addColorStop(0.35, '#eeeeee');
            dGrad.addColorStop(0.65, '#aaaaaa');
            dGrad.addColorStop(1, '#707070');
            ctx.fillStyle = dGrad;
            ctx.fill();

            ctx.shadowColor = 'transparent';
            ctx.shadowBlur = 0;

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
            ctx.lineWidth = 0.5;
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(mx, lineY - ms * 1.7);
            ctx.lineTo(mx + ms * 0.85, lineY);
            ctx.lineTo(mx, lineY);
            ctx.closePath();
            const hlGrad = ctx.createLinearGradient(
                mx, lineY - ms * 1.7,
                mx + ms * 0.4, lineY - ms * 0.3
            );
            hlGrad.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
            hlGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = hlGrad;
            ctx.fill();

            ctx.restore();
        }

        [{ px: x, filled: false }, { px: x + width, filled: false }].forEach((cap, idx) => {
            const isFilled = hpPercent > 0.001 && cap.px <= x + width * hpPercent;
            ctx.beginPath();
            ctx.arc(cap.px, lineY, 1.8, 0, Math.PI * 2);
            ctx.fillStyle = isFilled ? 'rgba(255, 255, 255, 0.55)' : 'rgba(70, 70, 70, 0.55)';
            ctx.fill();
        });

        ctx.restore();
    }
    
    isFlashing() {
        return this.hitFlashTimer > 0;
    }
}
