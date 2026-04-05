class SpiderVirtualMouse {
    constructor(canvas, config, explorationMap) {
        this.canvas = canvas;
        this.config = config;
        this.explorationMap = explorationMap;
        this.x = canvas.width / 2;
        this.y = canvas.height / 2;
        this.targetX = this.x;
        this.targetY = this.y;

        this.state = 'idle';
        this.stateTimer = 0;
        this.stateDuration = 0;

        this.creepSpeed = 0;
        this.creepAngle = Math.random() * Math.PI * 2;

        this.dashTargetX = 0;
        this.dashTargetY = 0;
        this.dashSpeed = 0;

        this.circleCenterX = 0;
        this.circleCenterY = 0;
        this.circleAngle = 0;
        this.circleRadius = 0;
        this.circleDir = 1;
        this.circleSpeed = 0;
        this.circleType = 'small';

        this.ambushWaitTime = 0;
        this.ambushBurstDone = false;

        this._setState('idle');
    }

    _setState(newState) {
        this.state = newState;
        this.stateTimer = 0;

        switch (newState) {
            case 'idle':
                this.stateDuration = 1.0 + Math.random() * 2.5;
                break;
            case 'creep':
                this.stateDuration = 1.5 + Math.random() * 3.0;
                this.creepSpeed = 1 + Math.random() * 4;
                this.creepAngle += (Math.random() - 0.5) * Math.PI * 1.2;
                break;
            case 'dash':
                this.stateDuration = 0.2 + Math.random() * 0.3;
                const dashDist = 120 + Math.random() * 200;
                this.dashTargetX = this.x + Math.cos(this.creepAngle) * dashDist;
                this.dashTargetY = this.y + Math.sin(this.creepAngle) * dashDist;
                this.dashSpeed = 400 + Math.random() * 200;
                break;
            case 'circle':
                this.circleType = Math.random() > 0.5 ? 'small' : 'large';
                if (this.circleType === 'small') {
                    this.stateDuration = 1.0 + Math.random() * 2.0;
                    this.circleCenterX = this.x;
                    this.circleCenterY = this.y;
                    this.circleRadius = 40 + Math.random() * 80;
                    this.circleAngle = Math.random() * Math.PI * 2;
                    this.circleDir = Math.random() > 0.5 ? 1 : -1;
                    this.circleSpeed = 3 + Math.random() * 4;
                } else {
                    this.stateDuration = 0.8 + Math.random() * 1.5;
                    this.circleCenterX = this.x;
                    this.circleCenterY = this.y;
                    this.circleRadius = 180 + Math.random() * 170;
                    this.circleAngle = Math.random() * Math.PI * 2;
                    this.circleDir = Math.random() > 0.5 ? 1 : -1;
                    this.circleSpeed = 12 + Math.random() * 10;
                }
                break;
            case 'ambush':
                this.stateDuration = 2.0 + Math.random() * 3.5;
                this.ambushWaitTime = this.stateDuration * (0.4 + Math.random() * 0.3);
                this.ambushBurstDone = false;
                break;
        }
    }

    _applySoftBoundary() {
        const cw = this.canvas.width;
        const ch = this.canvas.height;
        const safeMargin = -80;

        let pullX = 0;
        if (this.x < safeMargin) {
            pullX = (safeMargin - this.x) / Math.abs(safeMargin);
        } else if (this.x > cw - safeMargin) {
            pullX = (this.x - (cw - safeMargin)) / Math.abs(safeMargin);
        }

        let pullY = 0;
        if (this.y < safeMargin) {
            pullY = (safeMargin - this.y) / Math.abs(safeMargin);
        } else if (this.y > ch - safeMargin) {
            pullY = (this.y - (ch - safeMargin)) / Math.abs(safeMargin);
        }

        const maxPull = Math.max(pullX, pullY);
        if (maxPull > 0) {
            const force = Math.pow(maxPull, 1.5) * 3;
            const centerX = cw / 2;
            const centerY = ch / 2;
            const toCenterAngle = Math.atan2(centerY - this.y, centerX - this.x);

            this.targetX += Math.cos(toCenterAngle) * force;
            this.targetY += Math.sin(toCenterAngle) * force;

            const angleInfluence = Math.pow(maxPull, 2) * 0.12;
            let angleDiff = toCenterAngle - this.creepAngle;
            while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
            while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
            this.creepAngle += angleDiff * angleInfluence;
        }
    }

    _applyExplorationInfluence() {
        if (Math.random() < 0.02) {
            const best = this.explorationMap.getBestDirection(this.x, this.y, this.creepAngle);
            if (best.heat < 25) {
                let angleDiff = best.angle - this.creepAngle;
                while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
                while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
                this.creepAngle += angleDiff * 0.35;
            }
        }

        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        const distToCenter = Math.hypot(this.x - centerX, this.y - centerY);
        if (distToCenter > 280 && Math.random() < 0.02) {
            const toCenterAngle = Math.atan2(centerY - this.y, centerX - this.x);
            this.creepAngle = this.creepAngle * 0.72 + toCenterAngle * 0.28;
        }
    }

    _pickNextState() {
        const r = Math.random();
        if (r < 0.22) return 'idle';
        if (r < 0.52) return 'creep';
        if (r < 0.70) return 'dash';
        if (r < 0.85) return 'circle';
        return 'ambush';
    }

    update(deltaTime) {
        this.stateTimer += deltaTime;

        switch (this.state) {
            case 'idle': {
                if (this.stateTimer >= this.stateDuration) {
                    this._setState(this._pickNextState());
                } else if (Math.random() < 0.02) {
                    this.creepAngle += (Math.random() - 0.5) * 0.5;
                }
                break;
            }
            case 'creep': {
                if (this.stateTimer >= this.stateDuration) {
                    const r = Math.random();
                    if (r < 0.35) this._setState('dash');
                    else if (r < 0.55) this._setState('circle');
                    else if (r < 0.72) this._setState('idle');
                    else this._setState('creep');
                } else {
                    this._applySoftBoundary();
                    this._applyExplorationInfluence();

                    if (Math.random() < 0.04) {
                        this.creepAngle += (Math.random() - 0.5) * Math.PI * 0.9;
                        this.creepSpeed = 1 + Math.random() * 4;
                    }
                    this.targetX += Math.cos(this.creepAngle) * this.creepSpeed;
                    this.targetY += Math.sin(this.creepAngle) * this.creepSpeed;
                    this._applySoftBoundary();
                    this._applyExplorationInfluence();
                }
                break;
            }
            case 'dash': {
                if (this.stateTimer >= this.stateDuration) {
                    this._setState('idle');
                } else {
                    const t = Math.min(this.stateTimer / this.stateDuration, 1);
                    const ease = 1 - Math.pow(1 - t, 3);
                    const dx = this.dashTargetX - this.x;
                    const dy = this.dashTargetY - this.y;
                    this.targetX += dx * this.dashSpeed * deltaTime * ease * 0.15;
                    this.targetY += dy * this.dashSpeed * deltaTime * ease * 0.15;
                    this._applySoftBoundary();
                    this._applyExplorationInfluence();
                }
                break;
            }
            case 'circle': {
                if (this.stateTimer >= this.stateDuration) {
                    const nextRoll = Math.random();
                    if (nextRoll < 0.4) this._setState('dash');
                    else if (nextRoll < 0.65) this._setState('creep');
                    else this._setState('idle');
                } else {
                    this.circleAngle += this.circleDir * this.circleSpeed * deltaTime;
                    this.targetX = this.circleCenterX + Math.cos(this.circleAngle) * this.circleRadius;
                    this.targetY = this.circleCenterY + Math.sin(this.circleAngle) * this.circleRadius;
                    this._applySoftBoundary();
                    this._applyExplorationInfluence();
                }
                break;
            }
            case 'ambush': {
                if (!this.ambushBurstDone && this.stateTimer >= this.ambushWaitTime) {
                    this.ambushBurstDone = true;
                    const burstAngle = this.creepAngle + (Math.random() - 0.5) * 0.6;
                    const burstDist = 80 + Math.random() * 160;
                    this.dashTargetX = this.x + Math.cos(burstAngle) * burstDist;
                    this.dashTargetY = this.y + Math.sin(burstAngle) * burstDist;
                    this.dashSpeed = 450 + Math.random() * 200;
                }
                if (this.ambushBurstDone) {
                    const dx = this.dashTargetX - this.x;
                    const dy = this.dashTargetY - this.y;
                    this.targetX += dx * this.dashSpeed * deltaTime * 0.15;
                    this.targetY += dy * this.dashSpeed * deltaTime * 0.15;
                    this._applySoftBoundary();
                    this._applyExplorationInfluence();
                }
                if (this.stateTimer >= this.stateDuration) {
                    this._setState('idle');
                }
                break;
            }
        }

        this.x += (this.targetX - this.x) * this.config.followSpeed;
        this.y += (this.targetY - this.y) * this.config.followSpeed;

        this.explorationMap.update(this.x, this.y, deltaTime);
    }
}

class SpiderLeg {
    constructor(legIndex, side, config) {
        this.legIndex = legIndex;
        this.side = side;
        
        this.segLengths = [
            config.legSegments[0] - legIndex * 4,
            config.legSegments[1] - legIndex * 4,
            config.legSegments[2] - legIndex * 3,
            config.legSegments[3] - legIndex * 2
        ];
        
        this.baseX = 0;
        this.baseY = 0;
        this.targetX = 0;
        this.targetY = 0;
        
        this.isStepping = false;
        this.stepProgress = 0;
        this.startX = 0;
        this.startY = 0;
        this.endX = 0;
        this.endY = 0;
        
        this.joints = [{x: 0, y: 0}, {x: 0, y: 0}, {x: 0, y: 0}, {x: 0, y: 0}];
        this.gaitGroup = 0;
    }

    getBaseAngle() {
        const angles = [0.95, 0.45, -0.15, -0.65];
        return angles[this.legIndex] * this.side;
    }

    updateBase(cephX, cephY, bodyAngle, config) {
        const baseAngle = bodyAngle + this.getBaseAngle();
        const offset = config.cephalothoraxRadius * 0.85;
        this.baseX = cephX + Math.cos(baseAngle) * offset;
        this.baseY = cephY + Math.sin(baseAngle) * offset;

        if (this.targetX === 0 && this.targetY === 0) {
            const reach = this.segLengths.reduce((a, b) => a + b, 0) * 0.65;
            this.targetX = this.baseX + Math.cos(baseAngle) * reach;
            this.targetY = this.baseY + Math.sin(baseAngle) * reach;
        }
    }

    updateStep(targetX, targetY, deltaTime, canStep, config) {
        const dx = targetX - this.targetX;
        const dy = targetY - this.targetY;
        const distance = Math.hypot(dx, dy);

        if (distance > config.stepDistance && !this.isStepping && canStep) {
            this.isStepping = true;
            this.stepProgress = 0;
            this.startX = this.targetX;
            this.startY = this.targetY;
            this.endX = targetX;
            this.endY = targetY;
        }

        if (this.isStepping) {
            this.stepProgress += deltaTime * config.stepSpeed;
            if (this.stepProgress >= 1) {
                this.stepProgress = 1;
                this.isStepping = false;
                this.targetX = this.endX;
                this.targetY = this.endY;
            } else {
                const t = this.stepProgress;
                const curve = Math.sin(t * Math.PI);
                this.targetX = this.startX + (this.endX - this.startX) * t;
                this.targetY = this.startY + (this.endY - this.startY) * t - curve * config.stepHeight;
            }
        }

        this.calculateIK();
    }

    calculateIK() {
        const dx = this.targetX - this.baseX;
        const dy = this.targetY - this.baseY;
        
        const liftDir = this.side;
        const liftAngle1 = Math.atan2(dy, dx) + liftDir * 0.7;
        this.joints[0].x = this.baseX + Math.cos(liftAngle1) * this.segLengths[0];
        this.joints[0].y = this.baseY + Math.sin(liftAngle1) * this.segLengths[0];
        
        const angle2 = Math.atan2(this.targetY - this.joints[0].y, this.targetX - this.joints[0].x);
        const bendAngle2 = angle2 + liftDir * 0.9;
        this.joints[1].x = this.joints[0].x + Math.cos(bendAngle2) * this.segLengths[1];
        this.joints[1].y = this.joints[0].y + Math.sin(bendAngle2) * this.segLengths[1];
        
        const angle3 = Math.atan2(this.targetY - this.joints[1].y, this.targetX - this.joints[1].x);
        const bendAngle3 = angle3 + liftDir * 0.5;
        this.joints[2].x = this.joints[1].x + Math.cos(bendAngle3) * this.segLengths[2];
        this.joints[2].y = this.joints[1].y + Math.sin(bendAngle3) * this.segLengths[2];
        
        this.joints[3].x = this.targetX;
        this.joints[3].y = this.targetY;
    }
}

class SpiderGame {
    constructor(canvas, config) {
        this.canvas = canvas;
        this.config = config;
        this.ctx = canvas.getContext('2d');
        this.x = canvas.width / 2;
        this.y = canvas.height / 2;
        this.angle = 0;
        this.abdomenX = this.x;
        this.abdomenY = this.y;
        this.legs = [];
        for (let i = 0; i < 4; i++) {
            const rightLeg = new SpiderLeg(i, 1, config);
            const leftLeg = new SpiderLeg(i, -1, config);
            rightLeg.gaitGroup = (i === 0 || i === 3) ? 0 : 1;
            leftLeg.gaitGroup = (i === 0 || i === 3) ? 1 : 0;
            this.legs.push(rightLeg);
            this.legs.push(leftLeg);
        }
        this.gaitPhase = 0;
    }

    update(targetX, targetY, deltaTime) {
        const dx = targetX - this.x;
        const dy = targetY - this.y;
        const targetAngle = Math.atan2(dy, dx);
        
        let angleDiff = targetAngle - this.angle;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        this.angle += angleDiff * 0.12;
        
        this.x += (targetX - this.x) * this.config.followSpeed;
        this.y += (targetY - this.y) * this.config.followSpeed;
        
        this.abdomenX = this.x - Math.cos(this.angle) * (this.config.cephalothoraxRadius + this.config.abdomenRadius * 0.75);
        this.abdomenY = this.y - Math.sin(this.angle) * (this.config.cephalothoraxRadius + this.config.abdomenRadius * 0.75);
        
        this.gaitPhase += deltaTime * 2;
        
        for (let i = 0; i < this.legs.length; i++) {
            const leg = this.legs[i];
            leg.updateBase(this.x, this.y, this.angle, this.config);
            
            const legAngle = this.angle + leg.getBaseAngle();
            const reach = leg.segLengths.reduce((a, b) => a + b, 0) * 0.65;
            const idealX = leg.baseX + Math.cos(legAngle) * reach;
            const idealY = leg.baseY + Math.sin(legAngle) * reach;
            
            const canStep = this.canLegStep(leg.gaitGroup);
            leg.updateStep(idealX, idealY, deltaTime, canStep, this.config);
        }
    }

    canLegStep(gaitGroup) {
        const phase = Math.sin(this.gaitPhase + gaitGroup * Math.PI);
        return phase > 0.3;
    }

    draw() {
        this.drawAbdomen();
        this.drawLegs();
        this.drawCephalothorax();
        this.drawEyes();
        this.drawChelicerae();
        this.drawPedipalps();
    }

    drawAbdomen() {
        const ctx = this.ctx;
        const cfg = this.config;
        ctx.strokeStyle = '#ffffff';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.lineWidth = cfg.lineWidth * 1.6;
        ctx.beginPath();
        ctx.ellipse(this.abdomenX, this.abdomenY, cfg.abdomenRadius, cfg.abdomenRadius * 1.35, this.angle, 0, Math.PI * 2);
        ctx.stroke();

        const abGrad = ctx.createRadialGradient(
            this.abdomenX - cfg.abdomenRadius * 0.25,
            this.abdomenY - cfg.abdomenRadius * 0.2,
            cfg.abdomenRadius * 0.08,
            this.abdomenX,
            this.abdomenY,
            cfg.abdomenRadius * 1.4
        );
        abGrad.addColorStop(0, 'rgba(32,32,32,1)');
        abGrad.addColorStop(0.3, 'rgba(18,18,18,1)');
        abGrad.addColorStop(0.7, 'rgba(6,6,6,1)');
        abGrad.addColorStop(1, 'rgba(0,0,0,1)');

        ctx.fillStyle = abGrad;
        ctx.beginPath();
        ctx.ellipse(this.abdomenX, this.abdomenY, cfg.abdomenRadius, cfg.abdomenRadius * 1.35, this.angle, 0, Math.PI * 2);
        ctx.fill();

        ctx.lineWidth = cfg.lineWidth * 0.9;
        for (let ring = 0; ring < 3; ring++) {
            const ringRadius = cfg.abdomenRadius * (0.4 + ring * 0.25);
            ctx.beginPath();
            ctx.ellipse(this.abdomenX, this.abdomenY, ringRadius, ringRadius * 1.2, this.angle, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.lineWidth = cfg.lineWidth * 0.7;
        const patternCount = 12;
        for (let i = 0; i < patternCount; i++) {
            const patternAngle = (i / patternCount) * Math.PI * 2 + this.angle;
            const dist = cfg.abdomenRadius * (0.5 + (i % 3) * 0.15);
            const px = this.abdomenX + Math.cos(patternAngle) * dist;
            const py = this.abdomenY + Math.sin(patternAngle) * dist * 1.2;
            
            ctx.beginPath();
            ctx.arc(px, py, 4 + (i % 2) * 3, 0, Math.PI * 2);
            ctx.stroke();
            
            if (i % 2 === 0) {
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(px, py, 2, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        ctx.lineWidth = cfg.lineWidth * 0.6;
        const stripeCount = 8;
        for (let i = 0; i < stripeCount; i++) {
            const stripeAngle = this.angle + Math.PI + (i - stripeCount/2 + 0.5) * 0.12;
            const innerR = cfg.abdomenRadius * 0.6;
            const outerR = cfg.abdomenRadius * 1.3;
            
            ctx.beginPath();
            ctx.moveTo(
                this.abdomenX + Math.cos(stripeAngle) * innerR,
                this.abdomenY + Math.sin(stripeAngle) * innerR * 1.2
            );
            ctx.lineTo(
                this.abdomenX + Math.cos(stripeAngle) * outerR,
                this.abdomenY + Math.sin(stripeAngle) * outerR * 1.2
            );
            ctx.stroke();
        }

        ctx.lineWidth = cfg.lineWidth * 0.4;
        const hairCount = 50;
        for (let i = 0; i < hairCount; i++) {
            const hairAngle = (i / hairCount) * Math.PI * 2 + this.angle;
            const hairR = cfg.abdomenRadius * (0.7 + Math.random() * 0.5);
            const hx = this.abdomenX + Math.cos(hairAngle) * hairR;
            const hy = this.abdomenY + Math.sin(hairAngle) * hairR * 1.2;
            const hLen = 4 + Math.random() * 8;
            
            ctx.beginPath();
            ctx.moveTo(hx, hy);
            ctx.lineTo(hx + Math.cos(hairAngle) * hLen, hy + Math.sin(hairAngle) * hLen);
            ctx.stroke();
        }

        ctx.lineWidth = cfg.lineWidth * 0.5;
        const spinneretCount = 6;
        for (let i = 0; i < spinneretCount; i++) {
            const spAngle = this.angle + Math.PI + (i - 2.5) * 0.15;
            const spX = this.abdomenX + Math.cos(spAngle) * cfg.abdomenRadius * 1.1;
            const spY = this.abdomenY + Math.sin(spAngle) * cfg.abdomenRadius * 1.3;
            const spLen = 8 + (i === 2 || i === 3 ? 6 : 0);
            
            ctx.beginPath();
            ctx.moveTo(
                this.abdomenX + Math.cos(spAngle) * cfg.abdomenRadius * 0.9,
                this.abdomenY + Math.sin(spAngle) * cfg.abdomenRadius * 1.1
            );
            ctx.lineTo(spX + Math.cos(spAngle) * spLen, spY + Math.sin(spAngle) * spLen);
            ctx.stroke();
        }
    }

    drawCephalothorax() {
        const ctx = this.ctx;
        const cfg = this.config;
        ctx.strokeStyle = '#ffffff';
        ctx.lineCap = 'round';

        ctx.lineWidth = cfg.lineWidth * 1.5;
        ctx.beginPath();
        ctx.ellipse(this.x, this.y, cfg.cephalothoraxRadius, cfg.cephalothoraxRadius * 0.85, this.angle, 0, Math.PI * 2);
        ctx.stroke();

        const cephGrad = ctx.createRadialGradient(
            this.x - cfg.cephalothoraxRadius * 0.22,
            this.y - cfg.cephalothoraxRadius * 0.15,
            cfg.cephalothoraxRadius * 0.06,
            this.x,
            this.y,
            cfg.cephalothoraxRadius
        );
        cephGrad.addColorStop(0, 'rgba(30,30,30,1)');
        cephGrad.addColorStop(0.3, 'rgba(16,16,16,1)');
        cephGrad.addColorStop(0.65, 'rgba(5,5,5,1)');
        cephGrad.addColorStop(1, 'rgba(0,0,0,1)');

        ctx.fillStyle = cephGrad;
        ctx.beginPath();
        ctx.ellipse(this.x, this.y, cfg.cephalothoraxRadius, cfg.cephalothoraxRadius * 0.85, this.angle, 0, Math.PI * 2);
        ctx.fill();

        ctx.lineWidth = cfg.lineWidth * 0.8;
        ctx.beginPath();
        ctx.ellipse(this.x, this.y, cfg.cephalothoraxRadius * 0.6, cfg.cephalothoraxRadius * 0.5, this.angle, 0, Math.PI * 2);
        ctx.stroke();

        ctx.lineWidth = cfg.lineWidth * 0.6;
        for (let i = 0; i < 6; i++) {
            const grooveAngle = this.angle + (i - 2.5) * 0.25;
            ctx.beginPath();
            ctx.moveTo(
                this.x + Math.cos(grooveAngle) * cfg.cephalothoraxRadius * 0.2,
                this.y + Math.sin(grooveAngle) * cfg.cephalothoraxRadius * 0.2
            );
            ctx.lineTo(
                this.x + Math.cos(grooveAngle) * cfg.cephalothoraxRadius * 0.75,
                this.y + Math.sin(grooveAngle) * cfg.cephalothoraxRadius * 0.75
            );
            ctx.stroke();
        }

        ctx.lineWidth = cfg.lineWidth * 0.5;
        const cephHairCount = 25;
        for (let i = 0; i < cephHairCount; i++) {
            const hairAngle = (i / cephHairCount) * Math.PI * 2 + this.angle;
            const hairR = cfg.cephalothoraxRadius * (0.4 + Math.random() * 0.4);
            const hx = this.x + Math.cos(hairAngle) * hairR;
            const hy = this.y + Math.sin(hairAngle) * hairR * 0.85;
            const hLen = 3 + Math.random() * 5;
            
            ctx.beginPath();
            ctx.moveTo(hx, hy);
            ctx.lineTo(hx + Math.cos(hairAngle) * hLen, hy + Math.sin(hairAngle) * hLen);
            ctx.stroke();
        }

        ctx.lineWidth = cfg.lineWidth * 0.7;
        for (let i = 0; i < 8; i++) {
            const legAngle = this.angle + this.legs[i].getBaseAngle();
            const socketX = this.x + Math.cos(legAngle) * cfg.cephalothoraxRadius * 0.85;
            const socketY = this.y + Math.sin(legAngle) * cfg.cephalothoraxRadius * 0.85;
            
            ctx.beginPath();
            ctx.arc(socketX, socketY, 4, 0, Math.PI * 2);
            ctx.stroke();
        }
    }

    drawEyes() {
        const ctx = this.ctx;
        const cfg = this.config;
        const eyeBaseX = this.x + Math.cos(this.angle) * cfg.cephalothoraxRadius * 0.55;
        const eyeBaseY = this.y + Math.sin(this.angle) * cfg.cephalothoraxRadius * 0.55;
        
        const eyePositions = [
            { x: -0.35, y: -0.3, size: 6 },
            { x: 0.35, y: -0.3, size: 6 },
            { x: -0.55, y: -0.05, size: 4.5 },
            { x: 0.55, y: -0.05, size: 4.5 },
            { x: -0.25, y: 0.15, size: 3.5 },
            { x: 0.25, y: 0.15, size: 3.5 },
            { x: -0.45, y: 0.3, size: 3 },
            { x: 0.45, y: 0.3, size: 3 },
        ];

        ctx.strokeStyle = '#ffffff';
        for (const eye of eyePositions) {
            const perpAngle = this.angle + Math.PI / 2;
            const eyeX = eyeBaseX + Math.cos(perpAngle) * eye.x * cfg.cephalothoraxRadius * 0.55
                        + Math.cos(this.angle) * eye.y * cfg.cephalothoraxRadius * 0.4;
            const eyeY = eyeBaseY + Math.sin(perpAngle) * eye.x * cfg.cephalothoraxRadius * 0.55
                        + Math.sin(this.angle) * eye.y * cfg.cephalothoraxRadius * 0.4;
            
            ctx.lineWidth = cfg.lineWidth * 0.9;
            ctx.beginPath();
            ctx.arc(eyeX, eyeY, eye.size, 0, Math.PI * 2);
            ctx.stroke();
            
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(eyeX, eyeY, eye.size * 0.55, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.lineWidth = cfg.lineWidth * 0.4;
            ctx.beginPath();
            ctx.arc(eyeX - eye.size * 0.2, eyeY - eye.size * 0.2, eye.size * 0.25, 0, Math.PI * 2);
            ctx.stroke();
        }
    }

    drawChelicerae() {
        const ctx = this.ctx;
        const cfg = this.config;
        ctx.strokeStyle = '#ffffff';
        ctx.lineCap = 'round';

        for (let side = -1; side <= 1; side += 2) {
            const baseAngle = this.angle + side * 0.35;
            const baseX = this.x + Math.cos(this.angle) * cfg.cephalothoraxRadius * 0.75;
            const baseY = this.y + Math.sin(this.angle) * cfg.cephalothoraxRadius * 0.75;
            
            ctx.lineWidth = cfg.lineWidth * 1.3;
            const seg1X = baseX + Math.cos(baseAngle) * 12;
            const seg1Y = baseY + Math.sin(baseAngle) * 12;
            
            ctx.beginPath();
            ctx.moveTo(baseX, baseY);
            ctx.lineTo(seg1X, seg1Y);
            ctx.stroke();
            
            ctx.lineWidth = cfg.lineWidth * 1.0;
            const seg2X = seg1X + Math.cos(baseAngle + side * 0.2) * 10;
            const seg2Y = seg1Y + Math.sin(baseAngle + side * 0.2) * 10;
            
            ctx.beginPath();
            ctx.moveTo(seg1X, seg1Y);
            ctx.lineTo(seg2X, seg2Y);
            ctx.stroke();
            
            const fangAngle = this.angle + side * 0.55;
            const fangX = seg2X + Math.cos(fangAngle) * 18;
            const fangY = seg2Y + Math.sin(fangAngle) * 18;
            
            ctx.lineWidth = cfg.lineWidth * 0.7;
            ctx.beginPath();
            ctx.moveTo(seg2X, seg2Y);
            ctx.quadraticCurveTo(
                seg2X + Math.cos(this.angle) * 12,
                seg2Y + Math.sin(this.angle) * 12,
                fangX, fangY
            );
            ctx.stroke();
            
            ctx.lineWidth = cfg.lineWidth * 0.4;
            ctx.beginPath();
            ctx.arc(fangX, fangY, 2.5, 0, Math.PI * 2);
            ctx.stroke();
            
            ctx.lineWidth = cfg.lineWidth * 0.5;
            for (let t = 1; t <= 3; t++) {
                const toothT = t / 4;
                const toothX = seg2X + (fangX - seg2X) * toothT;
                const toothY = seg2Y + (fangY - seg2Y) * toothT;
                const toothAngle = fangAngle + Math.PI / 2 * side;
                
                ctx.beginPath();
                ctx.moveTo(toothX, toothY);
                ctx.lineTo(toothX + Math.cos(toothAngle) * 3, toothY + Math.sin(toothAngle) * 3);
                ctx.stroke();
            }
        }
    }

    drawPedipalps() {
        const ctx = this.ctx;
        const cfg = this.config;
        ctx.strokeStyle = '#ffffff';
        ctx.lineCap = 'round';

        for (let side = -1; side <= 1; side += 2) {
            const baseAngle = this.angle + side * 0.55;
            const baseX = this.x + Math.cos(this.angle) * cfg.cephalothoraxRadius * 0.65;
            const baseY = this.y + Math.sin(this.angle) * cfg.cephalothoraxRadius * 0.65;
            
            let px = baseX;
            let py = baseY;
            
            const segments = 5;
            const segLengths = [10, 9, 8, 7, 6];
            
            ctx.lineWidth = cfg.lineWidth * 1.1;
            ctx.beginPath();
            ctx.moveTo(px, py);
            
            for (let s = 0; s < segments; s++) {
                const wave = Math.sin(this.gaitPhase * 4 + s * 0.8) * 0.12;
                const segAngle = baseAngle + wave * side;
                px += Math.cos(segAngle) * segLengths[s];
                py += Math.sin(segAngle) * segLengths[s];
                ctx.lineTo(px, py);
            }
            ctx.stroke();
            
            ctx.lineWidth = cfg.lineWidth * 0.6;
            ctx.beginPath();
            ctx.arc(px, py, 4, 0, Math.PI * 2);
            ctx.stroke();
            
            ctx.lineWidth = cfg.lineWidth * 0.4;
            for (let s = 1; s < segments; s++) {
                const wave = Math.sin(this.gaitPhase * 4 + s * 0.8) * 0.12;
                const segAngle = baseAngle + wave * side;
                const sx = baseX;
                const sy = baseY;
                let spx = sx, spy = sy;
                for (let j = 0; j < s; j++) {
                    const w = Math.sin(this.gaitPhase * 4 + j * 0.8) * 0.12;
                    spx += Math.cos(baseAngle + w * side) * segLengths[j];
                    spy += Math.sin(baseAngle + w * side) * segLengths[j];
                }
                const spineAngle = segAngle + Math.PI / 2;
                const spineLen = 4;
                
                ctx.beginPath();
                ctx.moveTo(spx, spy);
                ctx.lineTo(spx + Math.cos(spineAngle) * spineLen * side, spy + Math.sin(spineAngle) * spineLen * side);
                ctx.stroke();
            }
        }
    }

    drawLegs() {
        for (let i = 0; i < this.legs.length; i++) {
            this.drawSpiderLeg(this.legs[i], i);
        }
    }

    drawSpiderLeg(leg, index) {
        const ctx = this.ctx;
        const cfg = this.config;
        ctx.strokeStyle = '#ffffff';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const points = [leg.baseX, leg.baseY, 
                       leg.joints[0].x, leg.joints[0].y,
                       leg.joints[1].x, leg.joints[1].y,
                       leg.joints[2].x, leg.joints[2].y,
                       leg.joints[3].x, leg.joints[3].y];
        
        const thicknesses = [cfg.legThickness, 
                            cfg.legThickness * 0.9, 
                            cfg.legThickness * 0.75, 
                            cfg.legThickness * 0.55];
        
        for (let seg = 0; seg < 4; seg++) {
            const x1 = points[seg * 2];
            const y1 = points[seg * 2 + 1];
            const x2 = points[seg * 2 + 2];
            const y2 = points[seg * 2 + 3];
            
            const segAngle = Math.atan2(y2 - y1, x2 - x1);
            const perpAngle = segAngle + Math.PI / 2;
            const halfThick = thicknesses[seg] / 2;
            
            ctx.beginPath();
            ctx.moveTo(x1 + Math.cos(perpAngle) * halfThick, y1 + Math.sin(perpAngle) * halfThick);
            ctx.lineTo(x2 + Math.cos(perpAngle) * halfThick, y2 + Math.sin(perpAngle) * halfThick);
            ctx.stroke();
            
            ctx.beginPath();
            ctx.moveTo(x1 - Math.cos(perpAngle) * halfThick, y1 - Math.sin(perpAngle) * halfThick);
            ctx.lineTo(x2 - Math.cos(perpAngle) * halfThick, y2 - Math.sin(perpAngle) * halfThick);
            ctx.stroke();
        }

        ctx.lineWidth = cfg.lineWidth * 0.5;
        const baseAngle = Math.atan2(leg.joints[3].y - leg.joints[2].y, leg.joints[3].x - leg.joints[2].x);
        const clawCount = 3;
        for (let c = -1; c <= 1; c++) {
            const clawAngle = baseAngle + c * 0.45;
            const clawLen = 10 - Math.abs(c) * 3;
            ctx.beginPath();
            ctx.moveTo(leg.joints[3].x, leg.joints[3].y);
            ctx.lineTo(
                leg.joints[3].x + Math.cos(clawAngle) * clawLen,
                leg.joints[3].y + Math.sin(clawAngle) * clawLen
            );
            ctx.stroke();
        }

        ctx.lineWidth = cfg.lineWidth * 0.35;
        for (let seg = 0; seg < 3; seg++) {
            const spineCount = 4;
            for (let s = 1; s <= spineCount; s++) {
                const t = s / (spineCount + 1);
                const sx = leg.joints[seg].x + (leg.joints[seg + 1].x - leg.joints[seg].x) * t;
                const sy = leg.joints[seg].y + (leg.joints[seg + 1].y - leg.joints[seg].y) * t;
                
                const segAngle = Math.atan2(leg.joints[seg + 1].y - leg.joints[seg].y, leg.joints[seg + 1].x - leg.joints[seg].x);
                const spineAngle = segAngle + Math.PI / 2;
                const spineLen = 3 + s * 1.2 - seg * 0.5;
                
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(sx + Math.cos(spineAngle) * spineLen, sy + Math.sin(spineAngle) * spineLen);
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(sx - Math.cos(spineAngle) * spineLen, sy - Math.sin(spineAngle) * spineLen);
                ctx.stroke();
            }
        }

        ctx.lineWidth = cfg.lineWidth * 0.28;
        const hairCount = 12;
        for (let h = 0; h < hairCount; h++) {
            const segIdx = Math.floor(h / 4);
            const hairT = ((h % 4) + 0.5) / 4;
            
            if (segIdx < 3) {
                const hx = leg.joints[segIdx].x + (leg.joints[segIdx + 1].x - leg.joints[segIdx].x) * hairT;
                const hy = leg.joints[segIdx].y + (leg.joints[segIdx + 1].y - leg.joints[segIdx].y) * hairT;
                const segAngle = Math.atan2(leg.joints[segIdx + 1].y - leg.joints[segIdx].y, leg.joints[segIdx + 1].x - leg.joints[segIdx].x);
                const hairAngle = segAngle + Math.PI / 2 + (Math.random() - 0.5) * 0.6;
                const hairLen = 2 + Math.random() * 3;
                
                ctx.beginPath();
                ctx.moveTo(hx, hy);
                ctx.lineTo(hx + Math.cos(hairAngle) * hairLen, hy + Math.sin(hairAngle) * hairLen);
                ctx.stroke();
            }
        }

        ctx.lineWidth = cfg.lineWidth * 0.6;
        ctx.beginPath();
        ctx.arc(leg.joints[0].x, leg.joints[0].y, 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(leg.joints[1].x, leg.joints[1].y, 2.5, 0, Math.PI * 2);
        ctx.stroke();
    }
}

SpiderVirtualMouse.prototype.setChaseController = function(chaseController) {
    this.chaseController = chaseController;
};

SpiderVirtualMouse.prototype.updateWithChase = function(deltaTime, playerX, playerY, currentHP, maxHP, isPlayerDead) {
    if (this.chaseController) {
        const isChasing = this.chaseController.update(deltaTime, playerX, playerY, currentHP, maxHP, isPlayerDead);
        
        if (isChasing) {
            this.chaseController.applyChaseMovement(deltaTime, currentHP, maxHP);
            return;
        }
    }
    
    this.update(deltaTime);
};

