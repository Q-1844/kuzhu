class TeleportEffect {
    constructor() {
        this.trails = [];
        this.maxTrails = 8;
        this.teleportDistance = 150;
        this.isTeleporting = false;
        this.cooldown = 0.3;
        this.cooldownTimer = 0;
    }
    
    canTeleport() {
        return this.cooldownTimer <= 0;
    }
    
    teleport(stickman, velocityX, velocityY) {
        if (velocityX === 0 && velocityY === 0) {
            return false;
        }
        
        if (this.cooldownTimer > 0) {
            return false;
        }
        
        const startX = stickman.x;
        const startY = stickman.y;
        
        const speed = Math.hypot(velocityX, velocityY);
        const dirX = velocityX / speed;
        const dirY = velocityY / speed;
        
        for (let i = 0; i < this.maxTrails; i++) {
            const t = (i + 1) / (this.maxTrails + 1);
            const trailX = startX + dirX * this.teleportDistance * t;
            const trailY = startY + dirY * this.teleportDistance * t;
            
            this.trails.push({
                x: trailX,
                y: trailY,
                alpha: 1 - t * 0.7,
                scale: 1 - t * 0.4,
                life: 1,
                decay: 2 + t * 2
            });
        }
        
        stickman.x = startX + dirX * this.teleportDistance;
        stickman.y = startY + dirY * this.teleportDistance;

        this.cooldownTimer = this.cooldown;
        this.isTeleporting = true;
        
        setTimeout(() => {
            this.isTeleporting = false;
        }, 200);
        
        return true;
    }
    
    update(deltaTime) {
        if (this.cooldownTimer > 0) {
            this.cooldownTimer -= deltaTime;
        }

        for (let i = this.trails.length - 1; i >= 0; i--) {
            this.trails[i].life -= deltaTime * this.trails[i].decay;
            this.trails[i].alpha = this.trails[i].life * 0.6;
            this.trails[i].scale = 0.5 + this.trails[i].life * 0.5;
            
            if (this.trails[i].life <= 0) {
                this.trails.splice(i, 1);
            }
        }
    }
    
    draw(ctx, stickman) {
        for (const trail of this.trails) {
            ctx.save();
            ctx.globalAlpha = Math.max(0, trail.alpha);
            ctx.translate(trail.x, trail.y);
            ctx.scale(trail.scale, trail.scale);
            ctx.translate(-trail.x, -trail.y);
            
            stickman.draw(ctx, null);
            
            ctx.restore();
        }
    }
}
