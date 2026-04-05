function solve2BoneIK(x0, y0, targetX, targetY, l1, l2, bendLeft) {
    const dx = targetX - x0;
    const dy = targetY - y0;
    const d = Math.max(0.01, Math.hypot(dx, dy));

    if (d >= l1 + l2) {
        const a = Math.atan2(dy, dx);
        return { x: x0 + Math.cos(a) * l1, y: y0 + Math.sin(a) * l1 };
    }

    const cosAngle = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
    const a = Math.acos(Math.max(-1, Math.min(1, cosAngle)));

    const baseAngle = Math.atan2(dy, dx);
    const angle1 = baseAngle + (bendLeft ? -a : a);

    return { x: x0 + Math.cos(angle1) * l1, y: y0 + Math.sin(angle1) * l1 };
}

class DragonVirtualMouse {
    constructor(canvas, config, explorationMap) {
        this.canvas = canvas;
        this.config = config;
        this.explorationMap = explorationMap;
        this.x = canvas.width + 150;
        this.y = canvas.height / 2 + (Math.random() - 0.5) * 200;
        this.targetX = this.x;
        this.targetY = this.y;

        this.state = 'patrol';
        this.stateTimer = 0;
        this.stateDuration = 0;

        this.baseAngle = Math.PI + (Math.random() - 0.5) * 0.5;
        this.speed = 0;
        this.slitherAmp = config.slitherAmplitude;
        this.slitherSpd = config.slitherSpeed;

        this.patrolWaypoints = [];
        this.patrolIndex = 0;

        this.swimPhase = 0;
        this.swimSFreq = 1.8;
        this.swimSAmp = 50;

        this.glideTargetX = 0;
        this.glideTargetY = 0;
        this.glideStartX = 0;
        this.glideStartY = 0;

        this.circleCenterX = 0;
        this.circleCenterY = 0;
        this.circleRadius = 0;
        this.circleAngle = 0;
        this.circleDir = 1;
        this.circleSpeed = 0;

        this.turnRate = 0;
        this.turnTargetAngle = 0;

        this._generatePatrolRoute();
        this._setState('patrol');
    }

    _generatePatrolRoute() {
        this.patrolWaypoints = [];
        const count = 4 + Math.floor(Math.random() * 3);
        const margin = 120;
        for (let i = 0; i < count; i++) {
            this.patrolWaypoints.push({
                x: margin + Math.random() * (this.canvas.width - margin * 2),
                y: margin + Math.random() * (this.canvas.height - margin * 2)
            });
        }
        this.patrolIndex = 0;
    }

    _setState(newState) {
        this.state = newState;
        this.stateTimer = 0;

        switch (newState) {
            case 'patrol':
                this.stateDuration = 3 + Math.random() * 5;
                this.speed = 150 + Math.random() * 200;
                this.slitherAmp = 50 + Math.random() * 40;
                this.slitherSpd = 5 + Math.random() * 3;
                break;
            case 'swim':
                this.stateDuration = 2 + Math.random() * 4;
                this.speed = 250 + Math.random() * 300;
                this.slitherAmp = 70 + Math.random() * 50;
                this.slitherSpd = 6 + Math.random() * 4;
                this.swimSFreq = 2 + Math.random() * 2.5;
                this.swimSAmp = 100 + Math.random() * 120;
                this.swimPhase = 0;
                break;
            case 'glide':
                this.stateDuration = 1 + Math.random() * 2;
                this.speed = 100 + Math.random() * 150;
                this.slitherAmp = 20 + Math.random() * 25;
                this.slitherSpd = 3 + Math.random() * 2;
                const glideDist = 300 + Math.random() * 400;
                this.glideStartX = this.x;
                this.glideStartY = this.y;
                this.glideTargetX = this.x + Math.cos(this.baseAngle) * glideDist;
                this.glideTargetY = this.y + Math.sin(this.baseAngle) * glideDist;
                break;
            case 'turn':
                this.stateDuration = 0.3 + Math.random() * 0.5;
                this.speed = 120 + Math.random() * 100;
                this.slitherAmp = 35 + Math.random() * 30;
                this.slitherSpd = 5 + Math.random() * 3;
                this.turnTargetAngle = this.baseAngle + (Math.random() - 0.5) * Math.PI * 1.6;
                this.turnRate = 4 + Math.random() * 4;
                break;
            case 'circle':
                this.stateDuration = 3 + Math.random() * 4;
                this.speed = 280 + Math.random() * 150;
                this.slitherAmp = 30 + Math.random() * 20;
                this.slitherSpd = 4 + Math.random() * 2;
                this.circleRadius = 120 + Math.random() * 100;
                this.circleCenterX = this.x + Math.cos(this.baseAngle + Math.PI / 2) * this.circleRadius * (Math.random() > 0.5 ? 1 : -1);
                this.circleCenterY = this.y + Math.sin(this.baseAngle + Math.PI / 2) * this.circleRadius * (Math.random() > 0.5 ? 1 : -1);
                this.circleAngle = Math.atan2(this.y - this.circleCenterY, this.x - this.circleCenterX);
                this.circleDir = Math.random() > 0.5 ? 1 : -1;
                this.circleSpeed = 2.5 + Math.random() * 1.5;
                break;
        }
    }

    _applySoftBoundary() {
        const cw = this.canvas.width;
        const ch = this.canvas.height;
        const safeMargin = -100;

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

            const angleInfluence = Math.pow(maxPull, 2) * 0.15;
            let angleDiff = toCenterAngle - this.baseAngle;
            while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
            while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
            this.baseAngle += angleDiff * angleInfluence;
        }
    }

    _applyExplorationInfluence() {
        if (Math.random() < 0.02) {
            const best = this.explorationMap.getBestDirection(this.x, this.y, this.baseAngle);
            if (best.heat < 25) {
                let angleDiff = best.angle - this.baseAngle;
                while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
                while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
                this.baseAngle += angleDiff * 0.35;
            }
        }

        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        const distToCenter = Math.hypot(this.x - centerX, this.y - centerY);
        if (distToCenter > 280 && Math.random() < 0.018) {
            const toCenterAngle = Math.atan2(centerY - this.y, centerX - this.x);
            this.baseAngle = this.baseAngle * 0.72 + toCenterAngle * 0.28;
        }
    }

    _pickNextState() {
        const r = Math.random();
        if (r < 0.30) return 'circle';
        if (r < 0.50) return 'swim';
        if (r < 0.65) return 'patrol';
        if (r < 0.80) return 'glide';
        return 'turn';
    }

    update(deltaTime, time) {
        this.stateTimer += deltaTime;

        this.config.slitherAmplitude = this.slitherAmp;
        this.config.slitherSpeed = this.slitherSpd;

        switch (this.state) {
            case 'patrol': {
                if (this.stateTimer >= this.stateDuration) {
                    this._setState(this._pickNextState());
                } else {
                    this._applySoftBoundary();
                    
                    if (this.patrolWaypoints.length > 0) {
                        const wp = this.patrolWaypoints[this.patrolIndex];
                        const distToWp = Math.hypot(wp.x - this.x, wp.y - this.y);
                        
                        if (distToWp < 40) {
                            this.patrolIndex = (this.patrolIndex + 1) % this.patrolWaypoints.length;
                            if (this.patrolIndex === 0) {
                                this._generatePatrolRoute();
                            }
                        }
                    }

                    const lateralWave = Math.sin(time * this.slitherSpd) * this.slitherAmp * 0.15;
                    const perpAngle = this.baseAngle + Math.PI / 2;
                    
                    this.targetX += Math.cos(this.baseAngle) * this.speed * deltaTime 
                                 + Math.cos(perpAngle) * lateralWave * deltaTime;
                    this.targetY += Math.sin(this.baseAngle) * this.speed * deltaTime 
                                 + Math.sin(perpAngle) * lateralWave * deltaTime;

                    this._applySoftBoundary();
                    this._applyExplorationInfluence();
                }
                break;
            }
            case 'swim': {
                this.swimPhase += deltaTime * this.swimSFreq;
                
                if (this.stateTimer >= this.stateDuration) {
                    const r = Math.random();
                    if (r < 0.25) this._setState('turn');
                    else if (r < 0.48) this._setState('glide');
                    else if (r < 0.70) this._setState('patrol');
                    else this._setState('swim');
                } else {
                    this._applySoftBoundary();
                    this._applyExplorationInfluence();

                    const sCurve = Math.sin(this.swimPhase) * this.swimSAmp * deltaTime;
                    const perpAngle = this.baseAngle + Math.PI / 2;

                    this.targetX += Math.cos(this.baseAngle) * this.speed * deltaTime
                                 + Math.cos(perpAngle) * sCurve;
                    this.targetY += Math.sin(this.baseAngle) * this.speed * deltaTime
                                 + Math.sin(perpAngle) * sCurve;

                    this.baseAngle += Math.sin(this.swimPhase * 0.6) * 0.015;
                }
                break;
            }
            case 'glide': {
                if (this.stateTimer >= this.stateDuration) {
                    const r = Math.random();
                    if (r < 0.35) this._setState('swim');
                    else if (r < 0.60) this._setState('patrol');
                    else this._setState('turn');
                } else {
                    const t = Math.min(this.stateTimer / this.stateDuration, 1);
                    const ease = t * t * (3 - 2 * t);
                    
                    this.targetX = this.glideStartX + (this.glideTargetX - this.glideStartX) * ease;
                    this.targetY = this.glideStartY + (this.glideTargetY - this.glideStartY) * ease;

                    this._applySoftBoundary();
                }
                break;
            }
            case 'turn': {
                if (this.stateTimer >= this.stateDuration) {
                    const r = Math.random();
                    if (r < 0.4) this._setState('swim');
                    else if (r < 0.65) this._setState('patrol');
                    else this._setState('glide');
                } else {
                    let angleDiff = this.turnTargetAngle - this.baseAngle;
                    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
                    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
                    this.baseAngle += angleDiff * this.turnRate * deltaTime * 0.8;

                    this.targetX += Math.cos(this.baseAngle) * this.speed * deltaTime;
                    this.targetY += Math.sin(this.baseAngle) * this.speed * deltaTime;

                    this._applySoftBoundary();
                    this._applyExplorationInfluence();
                }
                break;
            }
            case 'glide': {
                if (this.stateTimer >= this.stateDuration) {
                    const r = Math.random();
                    if (r < 0.35) this._setState('swim');
                    else if (r < 0.60) this._setState('patrol');
                    else this._setState('turn');
                } else {
                    const t = Math.min(this.stateTimer / this.stateDuration, 1);
                    const ease = t * t * (3 - 2 * t);

                    this.targetX = this.glideStartX + (this.glideTargetX - this.glideStartX) * ease;
                    this.targetY = this.glideStartY + (this.glideTargetY - this.glideStartY) * ease;

                    this._applySoftBoundary();
                    this._applyExplorationInfluence();
                }
                break;
            }
            case 'circle': {
                if (this.stateTimer >= this.stateDuration) {
                    const r = Math.random();
                    if (r < 0.35) this._setState('swim');
                    else if (r < 0.60) this._setState('glide');
                    else this._setState('circle');
                } else {
                    this.circleAngle += this.circleDir * this.circleSpeed * deltaTime;

                    const targetX = this.circleCenterX + Math.cos(this.circleAngle) * this.circleRadius;
                    const targetY = this.circleCenterY + Math.sin(this.circleAngle) * this.circleRadius;

                    const lateralWave = Math.sin(time * this.slitherSpd) * this.slitherAmp * 0.1;
                    const perpAngle = this.circleAngle + this.circleDir * Math.PI / 2;

                    this.targetX = targetX + Math.cos(perpAngle) * lateralWave;
                    this.targetY = targetY + Math.sin(perpAngle) * lateralWave;

                    this.baseAngle = this.circleAngle + this.circleDir * Math.PI / 2;

                    this._applySoftBoundary();
                    this._applyExplorationInfluence();

                    const margin = 200;
                    if (this.circleCenterX < -margin || this.circleCenterX > this.canvas.width + margin ||
                        this.circleCenterY < -margin || this.circleCenterY > this.canvas.height + margin) {
                        this.circleCenterX = this.canvas.width / 2 + (Math.random() - 0.5) * 200;
                        this.circleCenterY = this.canvas.height / 2 + (Math.random() - 0.5) * 200;
                    }
                }
                break;
            }
        }

        this.x += (this.targetX - this.x) * this.config.followSpeed;
        this.y += (this.targetY - this.y) * this.config.followSpeed;

        this.explorationMap.update(this.x, this.y, deltaTime);
    }
}

class DragonSegment {
    constructor(length, index, totalCount, canvas) {
        this.x = canvas.width / 2;
        this.y = canvas.height / 2;
        this.targetX = this.x;
        this.targetY = this.y;
        this.length = length;
        this.angle = 0;
        this.index = index;

        const progress = index / totalCount;
        this.radius = 18 - Math.pow(progress * 1.6 - 0.4, 2) * 16;
        if (this.radius < 3.5) this.radius = 3.5;
    }

    follow(tx, ty) {
        const dx = tx - this.x;
        const dy = ty - this.y;
        this.angle = Math.atan2(dy, dx);

        const dist = Math.hypot(dx, dy);
        const offset = dist - this.length;
        this.x += Math.cos(this.angle) * offset;
        this.y += Math.sin(this.angle) * offset;
    }
}

class DragonLeg {
    constructor(isLeft, legLength, bendLeft, canvas) {
        this.isLeft = isLeft;
        this.l1 = legLength * 0.55;
        this.l2 = legLength * 0.45;
        this.bendLeft = bendLeft;

        this.baseX = canvas.width / 2;
        this.baseY = canvas.height / 2;
        this.targetX = canvas.width / 2;
        this.targetY = canvas.width / 2;
        this.startX = canvas.width / 2;
        this.startY = canvas.width / 2;
        this.endX = canvas.width / 2;
        this.endY = canvas.width / 2;

        this.isStepping = false;
        this.stepProgress = 0;
    }

    updateBase(x, y) {
        this.baseX = x;
        this.baseY = y;
    }

    updateStep(idealX, idealY, bodyAngle, deltaTime, speedMult) {
        const dx = idealX - this.targetX;
        const dy = idealY - this.targetY;
        const distance = Math.hypot(dx, dy);

        if (distance > 55 && !this.isStepping) {
            this.isStepping = true;
            this.stepProgress = 0;
            this.startX = this.targetX;
            this.startY = this.targetY;

            this.endX = idealX + Math.cos(bodyAngle) * 40;
            this.endY = idealY + Math.sin(bodyAngle) * 40;
        }

        if (this.isStepping) {
            this.stepProgress += deltaTime * 5 * Math.max(0.7, speedMult * 1.5);
            if (this.stepProgress >= 1) {
                this.stepProgress = 1;
                this.isStepping = false;
                this.targetX = this.endX;
                this.targetY = this.endY;
            } else {
                const t = this.stepProgress;
                const curve = Math.sin(t * Math.PI);
                this.targetX = this.startX + (this.endX - this.startX) * t;
                this.targetY = this.startY + (this.endY - this.startY) * t - curve * 30;
            }
        }
    }

    getJoints() {
        const joint = solve2BoneIK(
            this.baseX,
            this.baseY,
            this.targetX,
            this.targetY,
            this.l1,
            this.l2,
            this.bendLeft
        );
        return {
            j1x: joint.x,
            j1y: joint.y,
            ex: this.targetX,
            ey: this.targetY,
        };
    }
}

class DragonGame {
    constructor(canvas, config) {
        this.canvas = canvas;
        this.config = config;
        this.segments = [];
        this.legs = [];
        this.initialized = false;

        for (let i = 0; i < config.segmentCount; i++) {
            this.segments.push(new DragonSegment(config.segmentLength, i, config.segmentCount, canvas));
        }

        for (let i = 0; i < config.legIndices.length; i++) {
            const index = config.legIndices[i];
            const isFront = i === 0;
            const legLength = 65;

            this.legs.push({
                index,
                isLeft: true,
                ik: new DragonLeg(true, legLength, isFront ? true : false, canvas),
                offsetX: -Math.PI / 2,
                isFront,
            });
            this.legs.push({
                index,
                isLeft: false,
                ik: new DragonLeg(false, legLength, isFront ? false : true, canvas),
                offsetX: Math.PI / 2,
                isFront,
            });
        }
    }

    update(mouseX, mouseY, deltaTime, time) {
        const head = this.segments[0];

        if (!this.initialized) {
            head.x = mouseX;
            head.y = mouseY;
            head.targetX = mouseX;
            head.targetY = mouseY;

            for (let i = 1; i < this.segments.length; i++) {
                const prev = this.segments[i - 1];
                const seg = this.segments[i];
                seg.angle = prev.angle + Math.PI + (Math.random() - 0.5) * 0.15;
                seg.x = prev.x + Math.cos(seg.angle) * prev.length;
                seg.y = prev.y + Math.sin(seg.angle) * prev.length;
                seg.targetX = seg.x;
                seg.targetY = seg.y;
            }

            for (const leg of this.legs) {
                const seg = this.segments[leg.index];
                const baseOffsetX = Math.cos(seg.angle + leg.offsetX) * seg.radius * 0.4;
                const baseOffsetY = Math.sin(seg.angle + leg.offsetX) * seg.radius * 0.4;
                leg.ik.updateBase(seg.x + baseOffsetX, seg.y + baseOffsetY);

                const forwardOffset = leg.isFront ? 20 : -10;
                const spread = leg.isFront ? 45 : 40;
                leg.ik.targetX = seg.x
                    + Math.cos(seg.angle + leg.offsetX) * spread
                    + Math.cos(seg.angle) * forwardOffset;
                leg.ik.targetY = seg.y
                    + Math.sin(seg.angle + leg.offsetX) * spread
                    + Math.sin(seg.angle) * forwardOffset;
                leg.ik.startX = leg.ik.targetX;
                leg.ik.startY = leg.ik.targetY;
                leg.ik.endX = leg.ik.targetX;
                leg.ik.endY = leg.ik.targetY;
            }
            this.initialized = true;
            return;
        }
        const dx = mouseX - head.x;
        const dy = mouseY - head.y;
        const dist = Math.hypot(dx, dy);

        const speed = Math.min(1, dist / 80);

        let targetX = mouseX;
        let targetY = mouseY;

        if (dist > 5) {
            const baseAngle = Math.atan2(dy, dx);
            const wave = Math.sin(time * this.config.slitherSpeed) * this.config.slitherAmplitude * speed;
            targetX = mouseX + Math.cos(baseAngle + Math.PI / 2) * wave;
            targetY = mouseY + Math.sin(baseAngle + Math.PI / 2) * wave;
        }

        head.targetX += (targetX - head.targetX) * this.config.followSpeed;
        head.targetY += (targetY - head.targetY) * this.config.followSpeed;

        head.follow(head.targetX, head.targetY);
        for (let i = 1; i < this.segments.length; i++) {
            this.segments[i].follow(this.segments[i - 1].x, this.segments[i - 1].y);
        }

        for (const leg of this.legs) {
            const seg = this.segments[leg.index];
            const baseOffsetX = Math.cos(seg.angle + leg.offsetX) * seg.radius * 0.4;
            const baseOffsetY = Math.sin(seg.angle + leg.offsetX) * seg.radius * 0.4;

            leg.ik.updateBase(seg.x + baseOffsetX, seg.y + baseOffsetY);

            const forwardOffset = leg.isFront ? 20 : -10;
            const spread = leg.isFront ? 45 : 40;
            const idealX =
                seg.x +
                Math.cos(seg.angle + leg.offsetX) * spread +
                Math.cos(seg.angle) * forwardOffset;
            const idealY =
                seg.y +
                Math.sin(seg.angle + leg.offsetX) * spread +
                Math.sin(seg.angle) * forwardOffset;

            leg.ik.updateStep(idealX, idealY, seg.angle, deltaTime, speed);
        }
    }
    
    getWhiskerPositions(time) {
        if (!this.segments || this.segments.length === 0) return [];
        
        const head = this.segments[0];
        const angle = head.angle;
        const x = head.x;
        const y = head.y;
        const r = head.radius * 1.2;
        
        const snoutDist = r * 3.6;
        const snoutWidth = r * 1.1;
        const snLeftX = x + Math.cos(angle)*snoutDist + Math.cos(angle - Math.PI/2)*snoutWidth;
        const snLeftY = y + Math.sin(angle)*snoutDist + Math.sin(angle - Math.PI/2)*snoutWidth;
        const snRightX = x + Math.cos(angle)*snoutDist + Math.cos(angle + Math.PI/2)*snoutWidth;
        const snRightY = y + Math.sin(angle)*snoutDist + Math.sin(angle + Math.PI/2)*snoutWidth;
        
        const whiskers = [];
        
        for (let side of [-1, 1]) {
            let wX = side === -1 ? snLeftX : snRightX;
            let wY = side === -1 ? snLeftY : snRightY;
            let wAngle = angle + side * 1.6 + Math.PI;
            
            for (let i = 0; i < 35; i++) {
                const wave = Math.sin(time * 5.0 - i * 0.15) * 0.7;
                wAngle += wave * 0.4;
                wX += Math.cos(wAngle) * 12;
                wY += Math.sin(wAngle) * 12;
                
                if (i % 7 === 0) {
                    whiskers.push({x: wX, y: wY, radius: 8});
                }
            }
        }
        
        return whiskers;
    }
}

function drawDragonLeg(ctx, legData, bodyAngle) {
    const { j1x, j1y, ex, ey } = legData.ik.getJoints();
    const bx = legData.ik.baseX;
    const by = legData.ik.baseY;

    const ang1 = Math.atan2(j1y - by, j1x - bx);
    const ang2 = Math.atan2(ey - j1y, ex - j1x);
    const n1x = Math.cos(ang1 - Math.PI / 2),
          n1y = Math.sin(ang1 - Math.PI / 2);
    const n2x = Math.cos(ang2 - Math.PI / 2),
          n2y = Math.sin(ang2 - Math.PI / 2);

    let avgNx = n1x + n2x;
    let avgNy = n1y + n2y;
    const len = Math.hypot(avgNx, avgNy) || 1;
    avgNx /= len;
    avgNy /= len;

    const w1 = 9, w2 = 6, w3 = 3;

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const legCx = (bx + j1x + ex) / 3;
    const legCy = (by + j1y + ey) / 3;
    const legGradR = Math.max(Math.hypot(bx - legCx, by - legCy), Math.hypot(ex - legCx, ey - legCy)) * 1.5;

    const legGrad = ctx.createRadialGradient(
        legCx - legGradR * 0.15,
        legCy - legGradR * 0.12,
        legGradR * 0.05,
        legCx,
        legCy,
        legGradR
    );
    legGrad.addColorStop(0, 'rgba(28,28,28,1)');
    legGrad.addColorStop(0.4, 'rgba(14,14,14,1)');
    legGrad.addColorStop(1, 'rgba(0,0,0,1)');

    ctx.fillStyle = legGrad;

    ctx.beginPath();
    ctx.moveTo(bx + n1x * w1, by + n1y * w1);
    ctx.lineTo(j1x + avgNx * w2, j1y + avgNy * w2);
    ctx.lineTo(ex + n2x * w3, ey + n2y * w3);
    ctx.lineTo(ex - n2x * w3, ey - n2y * w3);
    ctx.lineTo(j1x - avgNx * w2, j1y - avgNy * w2);
    ctx.lineTo(bx - n1x * w1, by - n1y * w1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    const tuftDir = legData.ik.bendLeft ? -1 : 1;
    const tAngle = ang1 + tuftDir * 1.5;
    ctx.moveTo(j1x, j1y);
    for (let i = 0; i < 3; i++) {
        const spread = tuftDir * (i * 0.4);
        ctx.lineTo(
            j1x + Math.cos(tAngle + spread) * (10 + i * 2),
            j1y + Math.sin(tAngle + spread) * (10 + i * 2)
        );
        ctx.moveTo(j1x, j1y);
    }
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(ex, ey, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const footAngle = legData.ik.isStepping ? bodyAngle - 0.2 : bodyAngle;
    ctx.lineWidth = 1.5;
    for (let i = -1; i <= 1; i++) {
        const clawAngle = footAngle + i * 0.4;
        const clawLen = 16;
        
        const baseLX = ex + Math.cos(clawAngle - Math.PI / 2) * 2;
        const baseLY = ey + Math.sin(clawAngle - Math.PI / 2) * 2;
        const baseRX = ex + Math.cos(clawAngle + Math.PI / 2) * 2;
        const baseRY = ey + Math.sin(clawAngle + Math.PI / 2) * 2;
        
        const midX = ex + Math.cos(clawAngle) * clawLen * 0.6;
        const midY = ey + Math.sin(clawAngle) * clawLen * 0.6;
        
        const tipX = ex + Math.cos(clawAngle) * clawLen + Math.cos(clawAngle + 0.5) * 4;
        const tipY = ey + Math.sin(clawAngle) * clawLen + Math.sin(clawAngle + 0.5) * 4;

        ctx.beginPath();
        ctx.moveTo(baseLX, baseLY);
        ctx.lineTo(midX, midY);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(baseRX, baseRY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }

    const backAngle = footAngle + Math.PI + (legData.isLeft ? 0.3 : -0.3);
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex + Math.cos(backAngle) * 8, ey + Math.sin(backAngle) * 8);
    ctx.stroke();
}

function drawDragonBody(ctx, segments, time) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.lineWidth = 1.5;
    ctx.beginPath();
    let prevX = segments[0].x + Math.cos(segments[0].angle - Math.PI / 2) * segments[0].radius;
    let prevY = segments[0].y + Math.sin(segments[0].angle - Math.PI / 2) * segments[0].radius;
    ctx.moveTo(prevX, prevY);

    for (let i = 1; i < segments.length; i++) {
        const seg = segments[i];
        const px = seg.x + Math.cos(seg.angle - Math.PI / 2) * seg.radius;
        const py = seg.y + Math.sin(seg.angle - Math.PI / 2) * seg.radius;
        const midX = (prevX + px) / 2;
        const midY = (prevY + py) / 2;
        ctx.quadraticCurveTo(prevX, prevY, midX, midY);
        prevX = px;
        prevY = py;
    }
    ctx.lineTo(segments[segments.length - 1].x, segments[segments.length - 1].y);

    prevX = segments[segments.length - 1].x + Math.cos(segments[segments.length - 1].angle + Math.PI / 2) * segments[segments.length - 1].radius;
    prevY = segments[segments.length - 1].y + Math.sin(segments[segments.length - 1].angle + Math.PI / 2) * segments[segments.length - 1].radius;
    ctx.lineTo(prevX, prevY);

    for (let i = segments.length - 2; i >= 0; i--) {
        const seg = segments[i];
        const px = seg.x + Math.cos(seg.angle + Math.PI / 2) * seg.radius;
        const py = seg.y + Math.sin(seg.angle + Math.PI / 2) * seg.radius;
        const midX = (prevX + px) / 2;
        const midY = (prevY + py) / 2;
        ctx.quadraticCurveTo(prevX, prevY, midX, midY);
        prevX = px;
        prevY = py;
    }
    ctx.lineTo(
        segments[0].x + Math.cos(segments[0].angle - Math.PI / 2) * segments[0].radius,
        segments[0].y + Math.sin(segments[0].angle - Math.PI / 2) * segments[0].radius
    );

    const midIdx = Math.floor(segments.length * 0.2);
    const gcX = segments[midIdx].x;
    const gcY = segments[midIdx].y - segments[midIdx].radius * 1.5;

    let maxDist = 0;
    for (const seg of segments) {
        const d = Math.hypot(seg.x - gcX, seg.y - gcY);
        if (d > maxDist) maxDist = d;
    }
    const gradR = Math.max(maxDist * 1.15, 150);

    const bodyGrad = ctx.createRadialGradient(gcX, gcY, gradR * 0.08, gcX, gcY, gradR);
    bodyGrad.addColorStop(0, 'rgba(35,35,35,1)');
    bodyGrad.addColorStop(0.25, 'rgba(22,22,22,1)');
    bodyGrad.addColorStop(0.6, 'rgba(10,10,10,1)');
    bodyGrad.addColorStop(1, 'rgba(0,0,0,1)');

    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.lineWidth = 1.0;
    for (let i = 5; i < segments.length - 5; i += 7) {
        const seg = segments[i];
        for(let side of [-1, 1]) {
            const baseAngle = seg.angle + side * Math.PI/2;
            const startX = seg.x + Math.cos(baseAngle) * seg.radius * 0.9;
            const startY = seg.y + Math.sin(baseAngle) * seg.radius * 0.9;
            
            let fx = startX;
            let fy = startY;
            let fAngle = seg.angle + side * 2.0 + Math.PI;
            
            ctx.moveTo(fx, fy);
            for(let j=0; j<8; j++) {
                const wave = Math.sin(time * 5 + i + j * 0.5) * 0.4;
                fAngle += wave;
                fx += Math.cos(fAngle) * 4;
                fy += Math.sin(fAngle) * 4;
                ctx.lineTo(fx, fy);
            }
        }
    }
    ctx.stroke();

    ctx.beginPath();
    ctx.lineWidth = 1.0;
    for (let i = 1; i < segments.length - 1; i++) {
        const seg = segments[i];
        if (seg.radius < 5) continue;

        const backX = -Math.cos(seg.angle);
        const backY = -Math.sin(seg.angle);

        const l1X = seg.x + Math.cos(seg.angle - Math.PI / 2) * seg.radius * 0.85;
        const l1Y = seg.y + Math.sin(seg.angle - Math.PI / 2) * seg.radius * 0.85;
        const r1X = seg.x + Math.cos(seg.angle + Math.PI / 2) * seg.radius * 0.85;
        const r1Y = seg.y + Math.sin(seg.angle + Math.PI / 2) * seg.radius * 0.85;
        const m1X = seg.x + backX * seg.radius * 0.8;
        const m1Y = seg.y + backY * seg.radius * 0.8;

        ctx.moveTo(l1X, l1Y);
        ctx.quadraticCurveTo(m1X, m1Y, r1X, r1Y);

        if (seg.radius > 8) {
            const l2X = seg.x + Math.cos(seg.angle - Math.PI / 2) * seg.radius * 0.45;
            const l2Y = seg.y + Math.sin(seg.angle - Math.PI / 2) * seg.radius * 0.45;
            const r2X = seg.x + Math.cos(seg.angle + Math.PI / 2) * seg.radius * 0.45;
            const r2Y = seg.y + Math.sin(seg.angle + Math.PI / 2) * seg.radius * 0.45;
            const m2X = seg.x + backX * seg.radius * 1.1;
            const m2Y = seg.y + backY * seg.radius * 1.1;

            ctx.moveTo(l2X, l2Y);
            ctx.quadraticCurveTo(m2X, m2Y, r2X, r2Y);
        }

        if (seg.radius > 12 && i % 2 === 0) {
            const dotX = seg.x + backX * seg.radius * 0.4;
            const dotY = seg.y + backY * seg.radius * 0.4;
            ctx.moveTo(dotX + 1, dotY);
            ctx.arc(dotX, dotY, 1, 0, Math.PI * 2);
        }
    }
    ctx.stroke();

    ctx.beginPath();
    ctx.lineWidth = 1.5;
    for (let i = 2; i < segments.length - 2; i++) {
        const seg = segments[i];
        if (seg.radius < 4) continue;
        
        const isMajor = i % 2 === 0;
        const spikeLen = isMajor ? seg.radius * 1.4 : seg.radius * 0.6;
        
        const backDirX = -Math.cos(seg.angle);
        const backDirY = -Math.sin(seg.angle);
        
        const sway = Math.sin(time * 6 - i * 0.2) * (isMajor ? 3 : 1);
        const swayX = Math.cos(seg.angle - Math.PI / 2) * sway;
        const swayY = Math.sin(seg.angle - Math.PI / 2) * sway;

        const tipX = seg.x + backDirX * spikeLen + swayX;
        const tipY = seg.y + backDirY * spikeLen + swayY;

        const w = isMajor ? seg.radius * 0.35 : seg.radius * 0.15;
        const leftX = seg.x + Math.cos(seg.angle - Math.PI / 2) * w;
        const leftY = seg.y + Math.sin(seg.angle - Math.PI / 2) * w;
        const rightX = seg.x + Math.cos(seg.angle + Math.PI / 2) * w;
        const rightY = seg.y + Math.sin(seg.angle + Math.PI / 2) * w;

        ctx.moveTo(leftX, leftY);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(rightX, rightY);
        
        if (isMajor) {
            ctx.moveTo(seg.x + backDirX * seg.radius * 0.3, seg.y + backDirY * seg.radius * 0.3);
            ctx.lineTo(tipX, tipY);
        }
    }
    ctx.stroke();
}

function drawJointMuscles(ctx, dragon) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;

    for (const leg of dragon.legs) {
        const seg = dragon.segments[leg.index];
        const dir = leg.isLeft ? -1 : 1;
        const angle = seg.angle + dir * Math.PI / 2;
        
        const cx = seg.x + Math.cos(angle) * (seg.radius * 0.2);
        const cy = seg.y + Math.sin(angle) * (seg.radius * 0.2);
        const mRadius = seg.radius * 1.1;

        ctx.beginPath();
        let r = mRadius;
        let currentAngle = angle - dir * 1.5;
        ctx.moveTo(cx + Math.cos(currentAngle)*r, cy + Math.sin(currentAngle)*r);
        
        for(let i = 0; i < 20; i++) {
            r -= mRadius * 0.04;
            currentAngle += dir * 0.25;
            ctx.lineTo(cx + Math.cos(currentAngle)*r, cy + Math.sin(currentAngle)*r);
        }
        ctx.stroke();
        
        ctx.beginPath();
        for(let i = 0; i < 4; i++) {
            const hAngle = angle + dir * (0.4 + i * 0.3) + Math.PI;
            const hX = cx + Math.cos(angle) * (mRadius * 0.8);
            const hY = cy + Math.sin(angle) * (mRadius * 0.8);
            
            ctx.moveTo(hX, hY);
            ctx.quadraticCurveTo(
                hX + Math.cos(hAngle) * 12, hY + Math.sin(hAngle) * 12,
                hX + Math.cos(hAngle + dir * 0.4) * 25, hY + Math.sin(hAngle + dir * 0.4) * 25
            );
        }
        ctx.stroke();
    }
}

DragonVirtualMouse.prototype.setChaseController = function(chaseController) {
    this.chaseController = chaseController;
};

DragonVirtualMouse.prototype.updateWithChase = function(deltaTime, time, playerX, playerY, currentHP, maxHP, isPlayerDead) {
    if (this.chaseController) {
        const isChasing = this.chaseController.update(deltaTime, playerX, playerY, currentHP, maxHP, isPlayerDead);
        
        if (isChasing) {
            this.chaseController.applyChaseMovement(deltaTime, time, currentHP, maxHP);
            if (this.explorationMap) {
                this.explorationMap.update(this.x, this.y, deltaTime);
            }
            return;
        }
    }
    
    this.update(deltaTime, time);
};

function drawDragonTail(ctx, tail, time) {
    const angle = tail.angle;
    const x = tail.x;
    const y = tail.y;

    ctx.strokeStyle = '#ffffff';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for(let side of [-1, 1]) {
       const stabBaseAngle = angle + Math.PI + side*0.6;
       const stabX = x + Math.cos(stabBaseAngle) * 6;
       const stabY = y + Math.sin(stabBaseAngle) * 6;
       
       ctx.moveTo(x, y);
       ctx.lineTo(stabX + Math.cos(angle + Math.PI + side*0.3)*16, stabY + Math.sin(angle + Math.PI + side*0.3)*16);
       ctx.lineTo(stabX + Math.cos(angle + Math.PI + side*0.1)*8, stabY + Math.sin(angle + Math.PI + side*0.1)*8);
    }
    ctx.stroke();

    ctx.lineWidth = 1.0;
    for(let layer=0; layer<3; layer++) {
        ctx.beginPath();
        for (let side of [-1, 1]) {
          const locks = 6 + layer*2;
          for (let i = 0; i < locks; i++) {
            const spread = side * (0.02 + i * (0.08 + layer*0.03));
            const tAngle = angle + Math.PI + spread;
            
            const wave = Math.sin(time * (5 - layer) + i * 0.4) * (0.3 + layer*0.1) + Math.sin(time * 2) * 0.2;

            let cx = x - Math.cos(angle)*(layer*4);
            let cy = y - Math.sin(angle)*(layer*4);
            ctx.moveTo(cx, cy);

            let currentAngle = tAngle + wave;
            const lengthMultiplier = 1.2 - (i * 0.05) - (layer * 0.2);
            
            for (let j = 0; j < 12; j++) {
              cx += Math.cos(currentAngle) * (8 * lengthMultiplier);
              cy += Math.sin(currentAngle) * (8 * lengthMultiplier);
              ctx.lineTo(cx, cy);
              
              currentAngle += (layer === 0 ? -side * 0.05 : side * 0.02);
          }
        }
        }
        ctx.stroke();
    }

    ctx.beginPath();
    ctx.lineWidth = 2.0;
    let spineX = x;
    let spineY = y;
    let spineAngle = angle + Math.PI + Math.sin(time * 3.5) * 0.2;
    
    ctx.moveTo(spineX, spineY);
    for(let i = 0; i < 6; i++) {
      const segLen = 16 - i;
      spineX += Math.cos(spineAngle) * segLen;
      spineY += Math.sin(spineAngle) * segLen;
      ctx.lineTo(spineX, spineY);
      
      if (i > 0 && i < 5) {
          const bW = 6 - i;
          ctx.moveTo(spineX + Math.cos(spineAngle - Math.PI/2)*bW, spineY + Math.sin(spineAngle - Math.PI/2)*bW);
          ctx.lineTo(spineX + Math.cos(spineAngle)*4, spineY + Math.sin(spineAngle)*4);
          ctx.lineTo(spineX + Math.cos(spineAngle + Math.PI/2)*bW, spineY + Math.sin(spineAngle + Math.PI/2)*bW);
          ctx.moveTo(spineX, spineY);
      }
      
      spineAngle += Math.sin(time * 6 + i*1.2) * 0.2;
    }
    ctx.stroke();
}

function drawDragonHead(ctx, head, time) {
    const angle = head.angle;
    const x = head.x;
    const y = head.y;
    const r = head.radius * 1.2;

    ctx.strokeStyle = '#ffffff';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const headGrad = ctx.createRadialGradient(
        x - r * 0.3, y - r * 0.25,
        r * 0.08,
        x, y,
        r * 2.5
    );
    headGrad.addColorStop(0, 'rgba(33,33,33,1)');
    headGrad.addColorStop(0.28, 'rgba(18,18,18,1)');
    headGrad.addColorStop(0.6, 'rgba(6,6,6,1)');
    headGrad.addColorStop(1, 'rgba(0,0,0,1)');

    ctx.fillStyle = headGrad;

    ctx.lineWidth = 1.2;
    for(let layer=0; layer<2; layer++) {
        for (let side of [-1, 1]) {
          for (let i = 0; i < 11; i++) {
            const maneAngle = angle + side * (0.8 + i * 0.16 + layer*0.1);
            const mX = x + Math.cos(maneAngle) * (r * (1.0 - layer*0.2));
            const mY = y + Math.sin(maneAngle) * (r * (1.0 - layer*0.2));
            const len = 18 + Math.sin(time * 7 + i) * 10 + i * 5 + (layer*10);
            
            ctx.beginPath();
            ctx.moveTo(mX, mY);
            
            let hX = mX;
            let hY = mY;
            let hAngle = maneAngle;
            
            for(let j=0; j<4; j++) {
               hX += Math.cos(hAngle) * (len/4);
               hY += Math.sin(hAngle) * (len/4);
               ctx.lineTo(hX, hY);
               hAngle += side * (0.1 + Math.sin(time*4 + j)*0.1);
            }
            ctx.stroke();
          }
        }
    }

    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(angle + Math.PI)*r*1.4, y + Math.sin(angle + Math.PI)*r*1.4);
    ctx.lineTo(x + Math.cos(angle - 2.0)*r*2.2, y + Math.sin(angle - 2.0)*r*2.2);
    ctx.lineTo(x + Math.cos(angle - 1.5)*r*1.6, y + Math.sin(angle - 1.5)*r*1.6);
    ctx.lineTo(x + Math.cos(angle - 0.8)*r*1.7, y + Math.sin(angle - 0.8)*r*1.7);
    
    const snoutDist = r * 3.6;
    const snoutWidth = r * 1.1;
    const snLeftX = x + Math.cos(angle)*snoutDist + Math.cos(angle - Math.PI/2)*snoutWidth;
    const snLeftY = y + Math.sin(angle)*snoutDist + Math.sin(angle - Math.PI/2)*snoutWidth;
    ctx.lineTo(snLeftX, snLeftY);
    
    const snRightX = x + Math.cos(angle)*snoutDist + Math.cos(angle + Math.PI/2)*snoutWidth;
    const snRightY = y + Math.sin(angle)*snoutDist + Math.sin(angle + Math.PI/2)*snoutWidth;
    ctx.lineTo(snRightX, snRightY);
    
    ctx.lineTo(x + Math.cos(angle + 0.8)*r*1.7, y + Math.sin(angle + 0.8)*r*1.7);
    ctx.lineTo(x + Math.cos(angle + 1.5)*r*1.6, y + Math.sin(angle + 1.5)*r*1.6);
    ctx.lineTo(x + Math.cos(angle + 2.0)*r*2.2, y + Math.sin(angle + 2.0)*r*2.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    const jawDist = snoutDist * 0.85;
    const jawWidth = snoutWidth * 0.8;
    const jLeftX = x + Math.cos(angle)*jawDist + Math.cos(angle - Math.PI/2)*jawWidth;
    const jLeftY = y + Math.sin(angle)*jawDist + Math.sin(angle - Math.PI/2)*jawWidth;
    const jRightX = x + Math.cos(angle)*jawDist + Math.cos(angle + Math.PI/2)*jawWidth;
    const jRightY = y + Math.sin(angle)*jawDist + Math.sin(angle + Math.PI/2)*jawWidth;
    
    ctx.moveTo(x + Math.cos(angle - 0.6)*r*1.4, y + Math.sin(angle - 0.6)*r*1.4);
    ctx.lineTo(jLeftX, jLeftY);
    ctx.lineTo(jRightX, jRightY);
    ctx.lineTo(x + Math.cos(angle + 0.6)*r*1.4, y + Math.sin(angle + 0.6)*r*1.4);
    ctx.stroke();

    ctx.lineWidth = 1.0;
    ctx.beginPath();
    for(let side of [-1, 1]) {
        for(let i=1; i<=5; i++) {
            const t = i/6;
            const toothBaseX = x + Math.cos(angle)*(snoutDist*t) + Math.cos(angle + side*Math.PI/2)*(snoutWidth*t + r*(1-t)*1.4);
            const toothBaseY = y + Math.sin(angle)*(snoutDist*t) + Math.sin(angle + side*Math.PI/2)*(snoutWidth*t + r*(1-t)*1.4);
            const toothTipX = toothBaseX + Math.cos(angle + side*0.5)*6;
            const toothTipY = toothBaseY + Math.sin(angle + side*0.5)*6;
            
            ctx.moveTo(toothBaseX - Math.cos(angle)*3, toothBaseY - Math.sin(angle)*3);
            ctx.lineTo(toothTipX, toothTipY);
            ctx.lineTo(toothBaseX + Math.cos(angle)*3, toothBaseY + Math.sin(angle)*3);
        }
    }
    ctx.stroke();

    ctx.beginPath();
    ctx.lineWidth = 1.8;
    const bridgeEndX = x + Math.cos(angle)*snoutDist;
    const bridgeEndY = y + Math.sin(angle)*snoutDist;
    const bridgeStartX = x + Math.cos(angle)*r*0.3;
    const bridgeStartY = y + Math.sin(angle)*r*0.3;
    
    ctx.moveTo(bridgeStartX, bridgeStartY);
    ctx.lineTo(bridgeEndX, bridgeEndY);
    
    ctx.moveTo(x + Math.cos(angle)*r, y + Math.sin(angle)*r);
    ctx.lineTo(x + Math.cos(angle - Math.PI/2)*r*0.8, y + Math.sin(angle - Math.PI/2)*r*0.8);
    ctx.lineTo(x - Math.cos(angle)*r*0.5, y - Math.sin(angle)*r*0.5);
    ctx.lineTo(x + Math.cos(angle + Math.PI/2)*r*0.8, y + Math.sin(angle + Math.PI/2)*r*0.8);
    ctx.closePath();

    for(let i=1; i<=4; i++) {
       const t = i/5;
       const crX = bridgeStartX + (bridgeEndX - bridgeStartX)*t;
       const crY = bridgeStartY + (bridgeEndY - bridgeStartY)*t;
       const w = r * 0.6 * (1-t) + 3;
       
       ctx.moveTo(crX + Math.cos(angle - Math.PI/2)*w, crY + Math.sin(angle - Math.PI/2)*w);
       ctx.lineTo(crX - Math.cos(angle)*8, crY - Math.sin(angle)*8);
       ctx.lineTo(crX + Math.cos(angle + Math.PI/2)*w, crY + Math.sin(angle + Math.PI/2)*w);
    }
    ctx.stroke();

    ctx.lineWidth = 2.0;
    for (let side of [-1, 1]) {
       const nosX = bridgeEndX + Math.cos(angle + side*Math.PI/2)*r*0.7 - Math.cos(angle)*r*0.4;
       const nosY = bridgeEndY + Math.sin(angle + side*Math.PI/2)*r*0.7 - Math.sin(angle)*r*0.4;
       
       ctx.beginPath();
       ctx.arc(nosX, nosY, 3, angle - Math.PI/2, angle + Math.PI/2);
       ctx.lineTo(nosX - Math.cos(angle)*5, nosY - Math.sin(angle)*5);
       ctx.stroke();
       
       const fangX = x + Math.cos(angle)*snoutDist*0.85 + Math.cos(angle + side*Math.PI/2)*snoutWidth*1.15;
       const fangY = y + Math.sin(angle)*snoutDist*0.85 + Math.sin(angle + side*Math.PI/2)*snoutWidth*1.15;
       ctx.beginPath();
       ctx.moveTo(fangX - Math.cos(angle)*4, fangY - Math.sin(angle)*4);
       const tipX = fangX + Math.cos(angle + side*0.6)*20;
       const tipY = fangY + Math.sin(angle + side*0.6)*20;
       ctx.lineTo(tipX, tipY);
       ctx.lineTo(fangX - Math.cos(angle)*10, fangY - Math.sin(angle)*10);
       ctx.stroke();
    }

    const eyeDist = r * 1.3;
    const eyeSpread = 0.65;
    const eyeLX = x + Math.cos(angle - eyeSpread) * eyeDist;
    const eyeLY = y + Math.sin(angle - eyeSpread) * eyeDist;
    const eyeRX = x + Math.cos(angle + eyeSpread) * eyeDist;
    const eyeRY = y + Math.sin(angle + eyeSpread) * eyeDist;

    ctx.lineWidth = 1.5;
    for(let side of [-1, 1]) {
        const eX = side === -1 ? eyeLX : eyeRX;
        const eY = side === -1 ? eyeLY : eyeRY;
        
        for(let b=0; b<3; b++) {
            ctx.beginPath();
            const offset = b*3;
            ctx.moveTo(eX + Math.cos(angle + side*Math.PI/2 + Math.PI)*(10+offset), eY + Math.sin(angle + side*Math.PI/2 + Math.PI)*(10+offset));
            ctx.lineTo(eX + Math.cos(angle - side*0.4)*(11+offset), eY + Math.sin(angle - side*0.4)*(11+offset));
            ctx.lineTo(eX + Math.cos(angle + side*Math.PI/2)*(15+offset) - Math.cos(angle)*10, eY + Math.sin(angle + side*Math.PI/2)*(15+offset) - Math.sin(angle)*10);
            ctx.stroke();
        }
        
        ctx.beginPath();
        ctx.moveTo(eX + Math.cos(angle + side*Math.PI/2)*5, eY + Math.sin(angle + side*Math.PI/2)*5);
        ctx.lineTo(eX + Math.cos(angle)*4, eY + Math.sin(angle)*4);
        ctx.lineTo(eX - Math.cos(angle + side*Math.PI/2)*5, eY - Math.sin(angle + side*Math.PI/2)*5);
        ctx.lineTo(eX - Math.cos(angle)*4, eY - Math.sin(angle)*4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(eX, eY, 2.5, 0.8, angle + Math.PI/2, 0, Math.PI*2);
        ctx.fill();
        ctx.fillStyle = '#000000';
        
        ctx.beginPath();
        let cX = eX - Math.cos(angle)*5 + Math.cos(angle + side*Math.PI/2)*14;
        let cY = eY - Math.sin(angle)*5 + Math.sin(angle + side*Math.PI/2)*14;
        ctx.moveTo(cX, cY);
        for(let s=0; s<3; s++) {
           ctx.lineTo(cX - Math.cos(angle)*10 + Math.cos(angle + side*Math.PI/2)*(12 + s*5), cY - Math.sin(angle)*10 + Math.sin(angle + side*Math.PI/2)*(12 + s*5));
           cX -= Math.cos(angle)*8;
           cY -= Math.sin(angle)*8;
           ctx.lineTo(cX, cY);
        }
        ctx.stroke();
    }

    ctx.lineWidth = 2.5;
    for (let side of [-1, 1]) {
      const hornBaseAngle = angle + side * 2.1;
      let hX = x + Math.cos(hornBaseAngle) * r * 1.2;
      let hY = y + Math.sin(hornBaseAngle) * r * 1.2;

      ctx.beginPath();
      ctx.moveTo(hX + Math.cos(hornBaseAngle - Math.PI/2)*7, hY + Math.sin(hornBaseAngle - Math.PI/2)*7);
      ctx.lineTo(hX - Math.cos(hornBaseAngle - Math.PI/2)*7, hY - Math.sin(hornBaseAngle - Math.PI/2)*7);

      const segs = 6; let currentAngle = angle + side * 2.7; let currX = hX, currY = hY;

      for (let i = 0; i < segs; i++) {
        currX += Math.cos(currentAngle) * 24;
        currY += Math.sin(currentAngle) * 24;
        ctx.lineTo(currX, currY);

        if (i > 0 && i < 4) {
          const branchAngle = currentAngle - side * (0.7 + i*0.15);
          const bLen = 35 - i*6;
          
          ctx.lineTo(currX + Math.cos(branchAngle) * bLen, currY + Math.sin(branchAngle) * bLen);
          
          if(i === 1 || i === 2) {
              const tX = currX + Math.cos(branchAngle) * (bLen*0.6);
              const tY = currY + Math.sin(branchAngle) * (bLen*0.6);
              ctx.moveTo(tX, tY);
              ctx.lineTo(tX + Math.cos(branchAngle - side*0.5)*14, tY + Math.sin(branchAngle - side*0.5)*14);
              ctx.moveTo(currX + Math.cos(branchAngle) * bLen, currY + Math.sin(branchAngle) * bLen);
          }
          
          ctx.lineTo(currX, currY); 
        }
        currentAngle += side * 0.15; 
      }
      ctx.stroke();
      
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      let sHX = x + Math.cos(angle + side*2.5)*r;
      let sHY = y + Math.sin(angle + side*2.5)*r;
      ctx.moveTo(sHX, sHY);
      ctx.quadraticCurveTo(
          sHX + Math.cos(angle + side*3.0)*25, sHY + Math.sin(angle + side*3.0)*25,
          sHX + Math.cos(angle + side*2.8)*40, sHY + Math.sin(angle + side*2.8)*40
      );
      ctx.stroke();
      ctx.lineWidth = 2.5;
    }

    ctx.lineWidth = 1.8;
    for (let side of [-1, 1]) {
      const startX = side === -1 ? snLeftX : snRightX;
      const startY = side === -1 ? snLeftY : snRightY;

      ctx.beginPath();
      ctx.arc(startX, startY, 4, 0, Math.PI*2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(startX, startY);

      let wX = startX;
      let wY = startY;
      let wAngle = angle + side * 1.6 + Math.PI;

      for (let i = 0; i < 35; i++) {
        const wave = Math.sin(time * 5.0 - i * 0.15) * 0.7;
        wAngle += wave * 0.4;
        wX += Math.cos(wAngle) * 12;
        wY += Math.sin(wAngle) * 12;
        ctx.lineTo(wX, wY);
      }
      ctx.stroke();
    }
}
