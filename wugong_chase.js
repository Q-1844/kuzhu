class CentipedeChaseController {
    constructor(vMouse, config) {
        this.vMouse = vMouse;
        this.config = config;
        
        this.isChasing = false;
        this.baseChaseSpeed = 350;
        this.maxChaseSpeed = 600;
        this.playerX = 0;
        this.playerY = 0;
        this.detectionRange = 400;
        this.wasHit = false;
        this.hitTimer = 0;
        this.hitDuration = 3;
        this.startupDelay = 2;
        
        this.windPhase = 0;
        this.windAmplitude = 30;
        this.windFreq = 1.5;
        this.chaseAngle = 0;
        
        this.chaseState = 'chaseWander';
        this.chaseStateTimer = 0;
        this.chaseStateDuration = 0;
        this.chaseSpeed = 0;
        
        this.skillSystem = null;
    }
    
    setSkillSystem(skillSystem) {
        this.skillSystem = skillSystem;
    }
    
    setPlayerPosition(x, y) {
        this.playerX = x;
        this.playerY = y;
    }
    
    onHit() {
        this.wasHit = true;
        this.hitTimer = this.hitDuration;
        if (!this.isChasing) {
            this.startChasing();
        }
    }
    
    startChasing() {
        if (!isFinite(this.playerX) || !isFinite(this.playerY)) {
            return;
        }
        if (!isFinite(this.vMouse.x) || !isFinite(this.vMouse.y)) {
            return;
        }
        
        this.isChasing = true;
        const dx = this.playerX - this.vMouse.x;
        const dy = this.playerY - this.vMouse.y;
        this.chaseAngle = Math.atan2(dy, dx);
        this.windPhase = 0;
        this._setChaseState('chaseSprint');
    }
    
    stopChasing() {
        this.isChasing = false;
        this.vMouse.wanderAngle = Math.random() * Math.PI * 2;
        this.vMouse.windPhase = 0;
        this.vMouse.state = 'wander';
        this.vMouse.stateTimer = 0;
        this.vMouse.stateDuration = 4 + Math.random() * 6;
        this.vMouse.wanderSpeed = 80 + Math.random() * 200;
    }
    
    _setChaseState(state) {
        this.chaseState = state;
        this.chaseStateTimer = 0;
        
        switch (state) {
            case 'chaseWander':
                this.chaseStateDuration = 2 + Math.random() * 3;
                this.chaseSpeed = 280 + Math.random() * 120;
                if (Math.random() < 0.4) {
                    this.windAmplitude = 35 + Math.random() * 40;
                    this.windFreq = 1.5 + Math.random() * 1.5;
                } else {
                    this.windAmplitude = 15 + Math.random() * 20;
                    this.windFreq = 0.8 + Math.random() * 0.8;
                }
                break;
            case 'chaseSprint':
                this.chaseStateDuration = 0.6 + Math.random() * 0.5;
                this.chaseSpeed = 500 + Math.random() * 150;
                this.windAmplitude = 8 + Math.random() * 12;
                this.windFreq = 2.5 + Math.random();
                break;
            case 'chaseWind':
                this.chaseStateDuration = 1.5 + Math.random() * 2;
                this.chaseSpeed = 320 + Math.random() * 80;
                this.windAmplitude = 50 + Math.random() * 40;
                this.windFreq = 2.5 + Math.random() * 1.5;
                break;
        }
    }
    
    _pickNextChaseState() {
        const r = Math.random();
        if (r < 0.30) return 'chaseWander';
        if (r < 0.70) return 'chaseSprint';
        return 'chaseWind';
    }
    
    getSpeedMultiplier(hpPercent) {
        const hpRatio = Math.max(0, Math.min(1, hpPercent));
        return 1 + (1 - hpRatio) * 1.8;
    }
    
    update(deltaTime, playerX, playerY, currentHP, maxHP, isPlayerDead) {
        if (this.startupDelay > 0) {
            this.startupDelay -= deltaTime;
            return false;
        }

        if (isPlayerDead) {
            if (this.isChasing) {
                this.stopChasing();
            }
            return false;
        }

        if (!isFinite(playerX) || !isFinite(playerY)) {
            return false;
        }

        this.setPlayerPosition(playerX, playerY);

        if (this.hitTimer > 0) {
            this.hitTimer -= deltaTime;
            if (this.hitTimer <= 0) {
                this.wasHit = false;
            }
        }

        const distToPlayer = Math.hypot(this.playerX - this.vMouse.x, this.playerY - this.vMouse.y);

        const hpPercent = currentHP / maxHP;

        if (!this.isChasing) {
            if (distToPlayer < this.detectionRange || this.wasHit) {
                this.startChasing();
                return true;
            }
            return false;
        } else {
            if (!this.wasHit && distToPlayer > this.detectionRange * 2.5) {
                this.stopChasing();
                return false;
            }

            return true;
        }
    }
    
    updateSkillSystem(deltaTime, playerX, playerY, currentHP, maxHP) {
        if (this.skillSystem) {
            const hpPercent = currentHP / maxHP;
            this.skillSystem.update(deltaTime, playerX, playerY, this.isChasing, hpPercent);
        }
    }
    
    applyChaseMovement(deltaTime, currentHP, maxHP) {
        if (!this.isChasing) return;
        
        const safeCurrentHP = Math.max(1, currentHP || 1);
        const safeMaxHP = Math.max(1, maxHP || 1);
        const hpPercent = safeCurrentHP / safeMaxHP;
        const speedMult = this.getSpeedMultiplier(hpPercent);
        
        this.chaseStateTimer += deltaTime;
        if (this.chaseStateTimer >= this.chaseStateDuration) {
            this._setChaseState(this._pickNextChaseState());
        }
        
        const currentSpeed = Math.min(this.chaseSpeed * speedMult, this.maxChaseSpeed);
        
        const dx = this.playerX - this.vMouse.x;
        const dy = this.playerY - this.vMouse.y;
        const distToPlayer = Math.hypot(dx, dy);
        
        if (distToPlayer > 15 && isFinite(dx) && isFinite(dy)) {
            const targetAngle = Math.atan2(dy, dx);
            let angleDiff = targetAngle - this.chaseAngle;
            while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
            while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
            
            const turnRate = 0.1 + (1 - hpPercent) * 0.06;
            this.chaseAngle += angleDiff * turnRate;
            
            this.windPhase += deltaTime * this.windFreq;
            const lateralOffset = Math.sin(this.windPhase) * this.windAmplitude * deltaTime;
            const perpAngle = this.chaseAngle + Math.PI / 2;
            
            const baseMove = currentSpeed * deltaTime;
            let newX = this.vMouse.x + Math.cos(this.chaseAngle) * baseMove;
            let newY = this.vMouse.y + Math.sin(this.chaseAngle) * baseMove;
            
            newX += Math.cos(perpAngle) * lateralOffset;
            newY += Math.sin(perpAngle) * lateralOffset;
            
            if (this.chaseState === 'chaseWind') {
                this.chaseAngle += Math.sin(this.windPhase * 0.7) * 0.008;
            }
            
            if (Math.random() < 0.01) {
                this.chaseAngle += (Math.random() - 0.5) * 0.08;
            }
            
            const margin = 80;
            const canvasWidth = this.vMouse.canvas ? this.vMouse.canvas.width : 800;
            const canvasHeight = this.vMouse.canvas ? this.vMouse.canvas.height : 600;
            newX = Math.max(margin, Math.min(canvasWidth - margin, newX));
            newY = Math.max(margin, Math.min(canvasHeight - margin, newY));
            
            if (isFinite(newX) && isFinite(newY)) {
                this.vMouse.x = newX;
                this.vMouse.y = newY;
                this.vMouse.targetX = newX;
                this.vMouse.targetY = newY;
            }
        }
    }
    
    reset() {
        this.isChasing = false;
        this.wasHit = false;
        this.hitTimer = 0;
        this.windPhase = 0;
        this.chaseAngle = 0;
        this.chaseState = 'chaseWander';
    }
}
