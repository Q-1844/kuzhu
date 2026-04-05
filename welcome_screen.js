class WelcomeScreen {
    constructor(container, onEnter) {
        this.container = container;
        this.onEnter = onEnter;
        this.canvas = null;
        this.ctx = null;
        this.isActive = false;
        this.animationId = null;

        this.config = {
            segmentCount: 16,
            segmentLength: 16,
            cephalothoraxRadius: 28,
            bodyMaxRadius: 24,
            legMinLength: 35,
            legMaxLength: 65,
            legSegments: 3,
            stepDistance: 30,
            stepHeight: 18,
            followSpeed: 0.09,
            baseLineWidth: 2.5,
        };

        this.mouse = { x: 0, y: 0, targetX: 0, targetY: 0, isAttacking: false, attackProgress: 0, moveSpeed: 0, lastX: 0, lastY: 0 };
        this.segments = [];
        this.particles = [];
        this.venomStains = [];
        this.buttonActivated = false;
        this.lastTime = 0;
        this.globalStepPhase = 0;

        this.IKLimb = class {
            constructor(baseX, baseY, seg1, seg2, seg3, isClaw = false, isLeft = false) {
                this.baseX = baseX;
                this.baseY = baseY;
                this.seg1 = seg1;
                this.seg2 = seg2;
                this.seg3 = seg3;
                this.totalLength = seg1 + seg2 + seg3;
                this.targetX = baseX;
                this.targetY = baseY + this.totalLength;
                this.isStepping = false;
                this.stepProgress = 0;
                this.startX = this.targetX;
                this.startY = this.targetY;
                this.endX = this.targetX;
                this.endY = this.targetY;
                this.isClaw = isClaw;
                this.isLeft = isLeft;
                this.clawOpen = 0.3;
            }

            updateBase(baseX, baseY) {
                this.baseX = baseX;
                this.baseY = baseY;
            }

            updateStep(idealX, idealY, bodyAngle, deltaTime, globalStepPhase, mouse, config) {
                const dx = idealX - this.targetX;
                const dy = idealY - this.targetY;
                const distance = Math.hypot(dx, dy);

                if (distance > config.stepDistance && !this.isStepping) {
                    this.isStepping = true;
                    this.stepProgress = 0;
                    this.startX = this.targetX;
                    this.startY = this.targetY;
                    this.endX = idealX;
                    this.endY = idealY;
                }

                if (this.isStepping) {
                    this.stepProgress += deltaTime * 5.5;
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

                if (this.isClaw) {
                    if (mouse.isAttacking) {
                        if (mouse.attackProgress < 0.2) {
                            this.clawOpen = Math.min(1, this.clawOpen + deltaTime * 8);
                        } else {
                            this.clawOpen = Math.max(0, this.clawOpen - deltaTime * 12);
                        }
                    } else {
                        const idleSwing = Math.sin(globalStepPhase * 1.5 + (this.isLeft ? 0 : Math.PI)) * 0.15;
                        const targetOpen = 0.3 + Math.min(0.6, mouse.moveSpeed / 50) + idleSwing;
                        this.clawOpen += (targetOpen - this.clawOpen) * deltaTime * 6;
                    }
                }

                return this.calculateIK();
            }

            calculateIK() {
                const dx = this.targetX - this.baseX;
                const dy = this.targetY - this.baseY;
                const dist = Math.hypot(dx, dy);
                const targetAngle = Math.atan2(dy, dx);

                const joint1Angle = targetAngle + (this.isClaw ? 0.25 : 0.45);
                const joint1X = this.baseX + Math.cos(joint1Angle) * this.seg1;
                const joint1Y = this.baseY + Math.sin(joint1Angle) * this.seg1;

                const targetAngle2 = Math.atan2(this.targetY - joint1Y, this.targetX - joint1X);
                const joint2Angle = targetAngle2 + (this.isClaw ? 0.3 : 0.5);
                const joint2X = joint1X + Math.cos(joint2Angle) * this.seg2;
                const joint2Y = joint1Y + Math.sin(joint2Angle) * this.seg2;

                return { joint1X, joint1Y, joint2X, joint2Y, endX: this.targetX, endY: this.targetY };
            }
        };

        this.BodySegment = class {
            constructor(length, index, totalCount, config, IKLimb) {
                this.x = 0;
                this.y = 0;
                this.length = length;
                this.angle = 0;
                this.index = index;
                this.isTail = index > 5;
                this.radius = 0;

                if (index === 0) this.radius = config.cephalothoraxRadius;
                else if (!this.isTail) this.radius = config.bodyMaxRadius * (1 - index * 0.08);
                else {
                    const tailProgress = (index - 6) / (totalCount - 7);
                    this.radius = config.bodyMaxRadius * 0.9 * (1 - tailProgress * 0.75);
                }

                this.hasLeg = index >= 1 && index <= 4;
                this.hasClaw = index === 0;

                if (this.hasLeg) {
                    const legLen = config.legMaxLength - (index - 1) * 7;
                    const s1 = legLen * 0.42;
                    const s2 = legLen * 0.33;
                    const s3 = legLen * 0.25;
                    this.leftLeg = new IKLimb(0, 0, s1, s2, s3, false, true);
                    this.rightLeg = new IKLimb(0, 0, s1, s2, s3, false, false);
                }

                if (this.hasClaw) {
                    const clawLen = 85;
                    const s1 = clawLen * 0.3;
                    const s2 = clawLen * 0.32;
                    const s3 = clawLen * 0.38;
                    this.leftClaw = new IKLimb(0, 0, s1, s2, s3, true, true);
                    this.rightClaw = new IKLimb(0, 0, s1, s2, s3, true, false);
                }

                this.spikeOffsets = Array(6).fill(0).map(() => Math.random() * 0.6 - 0.3);
            }

            follow(targetX, targetY, config) {
                const dx = targetX - this.x;
                const dy = targetY - this.y;
                this.angle = Math.atan2(dy, dx);

                const dist = Math.hypot(dx, dy);
                const offset = dist - this.length;
                this.x += Math.cos(this.angle) * offset;
                this.y += Math.sin(this.angle) * offset;

                if (this.hasLeg || this.hasClaw) {
                    const normalLeft = this.angle + Math.PI / 2;
                    const normalRight = this.angle - Math.PI / 2;
                    const baseOffset = this.radius * 0.85;

                    if (this.hasLeg) {
                        this.leftLeg.updateBase(
                            this.x + Math.cos(normalLeft) * baseOffset,
                            this.y + Math.sin(normalLeft) * baseOffset
                        );
                        this.rightLeg.updateBase(
                            this.x + Math.cos(normalRight) * baseOffset,
                            this.y + Math.sin(normalRight) * baseOffset
                        );
                    }

                    if (this.hasClaw) {
                        this.leftClaw.updateBase(
                            this.x + Math.cos(normalLeft) * baseOffset * 0.7,
                            this.y + Math.sin(normalLeft) * baseOffset * 0.7
                        );
                        this.rightClaw.updateBase(
                            this.x + Math.cos(normalRight) * baseOffset * 0.7,
                            this.y + Math.sin(normalRight) * baseOffset * 0.7
                        );
                    }
                }
            }

            updateLimbs(deltaTime, globalStepPhase, mouse, config) {
                const downAngle = this.angle + Math.PI / 2;
                let leftLegData, rightLegData, leftClawData, rightClawData;

                if (this.hasLeg) {
                    const idealLeftX = this.x + Math.cos(downAngle) * config.legMaxLength;
                    const idealLeftY = this.y + Math.sin(downAngle) * config.legMaxLength;
                    const idealRightX = this.x + Math.cos(downAngle + Math.PI) * config.legMaxLength;
                    const idealRightY = this.y + Math.sin(downAngle + Math.PI) * config.legMaxLength;

                    leftLegData = this.leftLeg.updateStep(idealLeftX, idealLeftY, this.angle, deltaTime, globalStepPhase, mouse, config);
                    rightLegData = this.rightLeg.updateStep(idealRightX, idealRightY, this.angle, deltaTime, globalStepPhase, mouse, config);
                }

                if (this.hasClaw) {
                    const clawForwardAngle = this.angle - 0.2;
                    const idealLeftX = this.x + Math.cos(clawForwardAngle - 0.4) * 90;
                    const idealLeftY = this.y + Math.sin(clawForwardAngle - 0.4) * 90;
                    const idealRightX = this.x + Math.cos(clawForwardAngle + 0.4) * 90;
                    const idealRightY = this.y + Math.sin(clawForwardAngle + 0.4) * 90;

                    leftClawData = this.leftClaw.updateStep(idealLeftX, idealLeftY, this.angle, deltaTime, globalStepPhase, mouse, config);
                    rightClawData = this.rightClaw.updateStep(idealRightX, idealRightY, this.angle, deltaTime, globalStepPhase, mouse, config);
                }

                return { leftLegData, rightLegData, leftClawData, rightClawData };
            }
        };
    }

    init() {
        this.container.style.display = 'block';
        this.isActive = true;

        this.canvas = document.createElement('canvas');
        this.canvas.id = 'scorpionCanvas';
        this.canvas.style.cssText = 'display:block;width:100%;height:100%;filter:contrast(1.4) brightness(0.9) saturate(0);';
        this.container.appendChild(this.canvas);

        this.ctx = this.canvas.getContext('2d');
        this.resizeCanvas();

        this.mouse.x = this.canvas.width * 0.2;
        this.mouse.y = this.canvas.height * 0.75;
        this.mouse.targetX = this.canvas.width * 0.2;
        this.mouse.targetY = this.canvas.height * 0.75;
        this.mouse.lastX = this.canvas.width * 0.2;
        this.mouse.lastY = this.canvas.height * 0.75;

        this.segments = [];
        for (let i = 0; i < this.config.segmentCount; i++) {
            this.segments.push(new this.BodySegment(this.config.segmentLength, i, this.config.segmentCount, this.config, this.IKLimb));
        }

        this.bindEvents();
        this.animate(performance.now());
    }

    resizeCanvas() {
        if (this.canvas) {
            this.canvas.width = window.innerWidth;
            this.canvas.height = window.innerHeight;
        }
    }

    bindEvents() {
        this._onResize = () => this.resizeCanvas();
        this._onMouseMove = (e) => {
            this.mouse.targetX = e.clientX;
            this.mouse.targetY = e.clientY;
            const dx = e.clientX - this.mouse.lastX;
            const dy = e.clientY - this.mouse.lastY;
            this.mouse.moveSpeed = Math.hypot(dx, dy);
            this.mouse.lastX = e.clientX;
            this.mouse.lastY = e.clientY;
        };
        this._onMouseDown = () => this.triggerAttack();

        window.addEventListener('resize', this._onResize);
        window.addEventListener('mousemove', this._onMouseMove);
        window.addEventListener('mousedown', this._onMouseDown);
    }

    unbindEvents() {
        window.removeEventListener('resize', this._onResize);
        window.removeEventListener('mousemove', this._onMouseMove);
        window.removeEventListener('mousedown', this._onMouseDown);
    }

    triggerAttack() {
        if (!this.mouse.isAttacking) {
            this.mouse.isAttacking = true;
            this.mouse.attackProgress = 0;
        }
    }

    checkButtonCollision() {
        if (this.buttonActivated) return;

        const enterButton = document.getElementById('enterButton');
        if (!enterButton) return;

        const buttonRect = enterButton.getBoundingClientRect();
        const buttonCenterX = buttonRect.left + buttonRect.width / 2;
        const buttonCenterY = buttonRect.top + buttonRect.height / 2;
        const buttonRadius = Math.max(buttonRect.width, buttonRect.height) / 2;

        const headSeg = this.segments[0];
        const headDistance = Math.hypot(headSeg.x - buttonCenterX, headSeg.y - buttonCenterY);

        let clawDistance = Infinity;
        if (headSeg.hasClaw) {
            const leftClawTipX = headSeg.leftClaw.targetX;
            const leftClawTipY = headSeg.leftClaw.targetY;
            const rightClawTipX = headSeg.rightClaw.targetX;
            const rightClawTipY = headSeg.rightClaw.targetY;

            clawDistance = Math.min(
                Math.hypot(leftClawTipX - buttonCenterX, leftClawTipY - buttonCenterY),
                Math.hypot(rightClawTipX - buttonCenterX, rightClawTipY - buttonCenterY)
            );
        }

        if (headDistance < buttonRadius + headSeg.radius || clawDistance < buttonRadius + 20) {
            this.activateButton();
        }
    }

    activateButton() {
        if (this.buttonActivated) return;
        this.buttonActivated = true;

        const enterButton = document.getElementById('enterButton');
        const flashOverlay = document.getElementById('flashOverlay');
        const successMessage = document.getElementById('successMessage');

        if (enterButton) {
            enterButton.style.transition = 'all 0.5s ease-out';
            enterButton.style.opacity = '0';
            enterButton.style.transform = 'translate(-50%, -50%) scale(1.5)';
            enterButton.style.filter = 'blur(10px)';
            enterButton.style.borderColor = '#ffffff';
            enterButton.style.color = '#ffffff';
            enterButton.style.boxShadow = '0 0 50px rgba(255, 255, 255, 0.8), inset 0 0 30px rgba(255, 255, 255, 0.3)';
        }

        if (flashOverlay) {
            flashOverlay.style.transition = 'opacity 0.3s ease-in-out';
            flashOverlay.style.opacity = '0.8';
            setTimeout(() => {
                flashOverlay.style.transition = 'opacity 1s ease-out';
                flashOverlay.style.opacity = '0';
            }, 300);
        }

        if (successMessage) {
            setTimeout(() => {
                successMessage.style.opacity = '1';
            }, 500);
        }

        setTimeout(() => {
            this.destroy();
            if (this.onEnter) this.onEnter();
        }, 1500);
    }

    drawBody(segments) {
        const ctx = this.ctx;
        const config = this.config;

        ctx.strokeStyle = '#1a1a1a';
        ctx.lineWidth = config.baseLineWidth * 2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(segments[0].x, segments[0].y);
        for (let i = 1; i < segments.length; i++) {
            const prev = segments[i - 1];
            const curr = segments[i];
            const midX = (prev.x + curr.x) / 2;
            const midY = (prev.y + curr.y) / 2;
            ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
        }
        ctx.lineTo(segments[segments.length - 1].x, segments[segments.length - 1].y);
        ctx.stroke();

        segments.forEach((seg, i) => {
            const isHead = i === 0;
            const isTail = seg.isTail;

            const shellGradient = ctx.createRadialGradient(
                seg.x - seg.radius * 0.3, seg.y - seg.radius * 0.3, 0,
                seg.x, seg.y, seg.radius
            );
            if (isHead) {
                shellGradient.addColorStop(0, '#5a5a5a');
                shellGradient.addColorStop(0.5, '#3a3a3a');
                shellGradient.addColorStop(1, '#1a1a1a');
            } else if (isTail) {
                shellGradient.addColorStop(0, '#4a4a4a');
                shellGradient.addColorStop(0.5, '#2a2a2a');
                shellGradient.addColorStop(1, '#0a0a0a');
            } else {
                shellGradient.addColorStop(0, '#505050');
                shellGradient.addColorStop(0.5, '#303030');
                shellGradient.addColorStop(1, '#101010');
            }

            ctx.fillStyle = shellGradient;
            ctx.beginPath();
            ctx.arc(seg.x, seg.y, seg.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#0a0a0a';
            ctx.lineWidth = config.baseLineWidth * 1.2;
            ctx.stroke();

            ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
            ctx.beginPath();
            ctx.arc(seg.x - seg.radius * 0.4, seg.y - seg.radius * 0.4, seg.radius * 0.3, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#111111';
            ctx.lineWidth = config.baseLineWidth * 0.7;
            for (let j = 0; j < 3; j++) {
                const ringRadius = seg.radius * (0.25 + j * 0.28);
                ctx.beginPath();
                ctx.arc(seg.x, seg.y, ringRadius, seg.angle + 0.5, seg.angle + Math.PI * 2 - 0.5);
                ctx.stroke();
            }

            if (!isHead) {
                const spikeCount = isTail ? 5 : 4;
                ctx.strokeStyle = '#6a6a6a';
                ctx.lineWidth = config.baseLineWidth * 1.1;
                for (let s = 0; s < spikeCount; s++) {
                    const spikeAngle = seg.angle + Math.PI + (s - (spikeCount - 1) / 2) * 0.5 + seg.spikeOffsets[s];
                    const spikeLen = (isTail ? 10 : 7) + Math.sin(s * 2 + this.globalStepPhase) * 3;
                    const baseX = seg.x + Math.cos(spikeAngle) * seg.radius * 0.8;
                    const baseY = seg.y + Math.sin(spikeAngle) * seg.radius * 0.8;
                    const tipX = baseX + Math.cos(spikeAngle) * spikeLen;
                    const tipY = baseY + Math.sin(spikeAngle) * spikeLen;

                    ctx.beginPath();
                    ctx.moveTo(baseX, baseY);
                    ctx.lineTo(tipX, tipY);
                    ctx.stroke();

                    ctx.fillStyle = '#888888';
                    ctx.beginPath();
                    ctx.arc(tipX, tipY, 1.5, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        });
    }

    drawClaw(clawData, claw, isLeft) {
        const ctx = this.ctx;
        const config = this.config;
        const baseX = claw.baseX;
        const baseY = claw.baseY;
        const openRate = claw.clawOpen;
        const clawAngle = Math.atan2(clawData.endY - clawData.joint2Y, clawData.endX - clawData.joint2X);
        const sideFlip = isLeft ? 1 : -1;

        ctx.strokeStyle = '#505050';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.lineWidth = config.baseLineWidth * 3.5;
        ctx.beginPath();
        ctx.moveTo(baseX, baseY);
        ctx.lineTo(clawData.joint1X, clawData.joint1Y);
        ctx.stroke();

        ctx.lineWidth = config.baseLineWidth * 3;
        ctx.beginPath();
        ctx.moveTo(clawData.joint1X, clawData.joint1Y);
        ctx.lineTo(clawData.joint2X, clawData.joint2Y);
        ctx.stroke();

        ctx.lineWidth = config.baseLineWidth * 2.8;
        ctx.beginPath();
        ctx.moveTo(clawData.joint2X, clawData.joint2Y);
        ctx.lineTo(clawData.endX, clawData.endY);
        ctx.stroke();

        ctx.fillStyle = '#656565';
        ctx.beginPath();
        ctx.arc(baseX, baseY, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(clawData.joint1X, clawData.joint1Y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(clawData.joint2X, clawData.joint2Y, 5.5, 0, Math.PI * 2);
        ctx.fill();

        const glandGlow = Math.sin(this.globalStepPhase * 4) * 0.2 + 0.8;
        const glandGradient = ctx.createRadialGradient(baseX, baseY, 0, baseX, baseY, 18);
        glandGradient.addColorStop(0, `rgba(255, 255, 255, ${0.4 * glandGlow})`);
        glandGradient.addColorStop(0.5, `rgba(150, 150, 150, ${0.15 * glandGlow})`);
        glandGradient.addColorStop(1, 'rgba(100, 100, 100, 0)');
        ctx.fillStyle = glandGradient;
        ctx.beginPath();
        ctx.arc(baseX, baseY, 18, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#4a4a4a';
        ctx.lineWidth = config.baseLineWidth * 2.5;
        const mainClawAngle = clawAngle + (0.25 * sideFlip) - (openRate * 0.3 * sideFlip);
        const mainClawLen = 38;
        const mainTipX = clawData.endX + Math.cos(mainClawAngle) * mainClawLen;
        const mainTipY = clawData.endY + Math.sin(mainClawAngle) * mainClawLen;

        ctx.beginPath();
        ctx.moveTo(clawData.endX, clawData.endY);
        ctx.quadraticCurveTo(
            clawData.endX + Math.cos(mainClawAngle - 0.2 * sideFlip) * mainClawLen * 0.6,
            clawData.endY + Math.sin(mainClawAngle - 0.2 * sideFlip) * mainClawLen * 0.6,
            mainTipX, mainTipY
        );
        ctx.stroke();

        ctx.strokeStyle = '#3a3a3a';
        ctx.lineWidth = config.baseLineWidth * 1.2;
        for (let t = 1; t <= 6; t++) {
            const toothT = t / 7;
            const toothX = clawData.endX + Math.cos(mainClawAngle) * mainClawLen * toothT;
            const toothY = clawData.endY + Math.sin(mainClawAngle) * mainClawLen * toothT;
            const toothLen = 9 - t * 0.8;
            const toothAngle = mainClawAngle + (Math.PI / 2 * sideFlip);

            ctx.beginPath();
            ctx.moveTo(toothX, toothY);
            ctx.lineTo(toothX + Math.cos(toothAngle) * toothLen, toothY + Math.sin(toothAngle) * toothLen);
            ctx.stroke();
        }

        ctx.strokeStyle = '#4a4a4a';
        ctx.lineWidth = config.baseLineWidth * 2.2;
        const subClawAngle = clawAngle - (0.4 * sideFlip) + (openRate * 0.9 * sideFlip);
        const subClawLen = 32;
        const subTipX = clawData.endX + Math.cos(subClawAngle) * subClawLen;
        const subTipY = clawData.endY + Math.sin(subClawAngle) * subClawLen;

        ctx.beginPath();
        ctx.moveTo(clawData.endX, clawData.endY);
        ctx.quadraticCurveTo(
            clawData.endX + Math.cos(subClawAngle + 0.2 * sideFlip) * subClawLen * 0.6,
            clawData.endY + Math.sin(subClawAngle + 0.2 * sideFlip) * subClawLen * 0.6,
            subTipX, subTipY
        );
        ctx.stroke();

        ctx.strokeStyle = '#3a3a3a';
        ctx.lineWidth = config.baseLineWidth * 1;
        for (let t = 1; t <= 5; t++) {
            const toothT = t / 6;
            const toothX = clawData.endX + Math.cos(subClawAngle) * subClawLen * toothT;
            const toothY = clawData.endY + Math.sin(subClawAngle) * subClawLen * toothT;
            const toothLen = 7 - t * 0.7;
            const toothAngle = subClawAngle - (Math.PI / 2 * sideFlip);

            ctx.beginPath();
            ctx.moveTo(toothX, toothY);
            ctx.lineTo(toothX + Math.cos(toothAngle) * toothLen, toothY + Math.sin(toothAngle) * toothLen);
            ctx.stroke();
        }

        if (Math.random() < 0.03 && openRate > 0.2) {
            this.particles.push({
                x: (mainTipX + subTipX) / 2,
                y: (mainTipY + subTipY) / 2,
                vx: Math.cos(clawAngle) * 0.5 + (Math.random() - 0.5),
                vy: Math.sin(clawAngle) * 0.5 + 1 + Math.random(),
                life: 1,
                size: 2 + Math.random() * 3,
                type: 'dust'
            });
        }
    }

    drawLeg(legData, leg, isLeft) {
        const ctx = this.ctx;
        const config = this.config;
        const baseX = leg.baseX;
        const baseY = leg.baseY;
        const sideFlip = isLeft ? 1 : -1;
        const tipAngle = Math.atan2(legData.endY - legData.joint2Y, legData.endX - legData.joint2X);

        ctx.strokeStyle = '#404040';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.lineWidth = config.baseLineWidth * 2.2;
        ctx.beginPath();
        ctx.moveTo(baseX, baseY);
        ctx.lineTo(legData.joint1X, legData.joint1Y);
        ctx.stroke();

        ctx.lineWidth = config.baseLineWidth * 1.8;
        ctx.beginPath();
        ctx.moveTo(legData.joint1X, legData.joint1Y);
        ctx.lineTo(legData.joint2X, legData.joint2Y);
        ctx.stroke();

        ctx.lineWidth = config.baseLineWidth * 1.4;
        ctx.beginPath();
        ctx.moveTo(legData.joint2X, legData.joint2Y);
        ctx.lineTo(legData.endX, legData.endY);
        ctx.stroke();

        ctx.fillStyle = '#555555';
        ctx.beginPath();
        ctx.arc(baseX, baseY, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(legData.joint1X, legData.joint1Y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(legData.joint2X, legData.joint2Y, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#353535';
        ctx.lineWidth = config.baseLineWidth * 0.8;
        for (let s = 1; s <= 3; s++) {
            const t = s / 4;
            const spineX = legData.joint1X + (legData.joint2X - legData.joint1X) * t;
            const spineY = legData.joint1Y + (legData.joint2Y - legData.joint1Y) * t;
            const spineLen = 6 + s;
            const spineAngle = tipAngle + Math.PI / 2;

            ctx.beginPath();
            ctx.moveTo(spineX, spineY);
            ctx.lineTo(spineX + Math.cos(spineAngle) * spineLen * sideFlip, spineY + Math.sin(spineAngle) * spineLen * sideFlip);
            ctx.stroke();
        }

        ctx.strokeStyle = '#303030';
        ctx.lineWidth = config.baseLineWidth * 1;
        for (let f = -1; f <= 1; f++) {
            const clawLen = 12 - Math.abs(f) * 3;
            const clawAngle = tipAngle + f * 0.4;
            ctx.beginPath();
            ctx.moveTo(legData.endX, legData.endY);
            ctx.lineTo(
                legData.endX + Math.cos(clawAngle) * clawLen,
                legData.endY + Math.sin(clawAngle) * clawLen
            );
            ctx.stroke();
        }
    }

    drawHead(headSeg) {
        const ctx = this.ctx;
        const config = this.config;
        const headX = headSeg.x;
        const headY = headSeg.y;
        const angle = headSeg.angle;
        const mouseDir = Math.atan2(this.mouse.y - headY, this.mouse.x - headX);

        ctx.strokeStyle = '#3a3a3a';
        ctx.lineWidth = config.baseLineWidth * 2;
        ctx.beginPath();
        ctx.ellipse(headX, headY, config.cephalothoraxRadius * 1.4, config.cephalothoraxRadius * 1.2, angle, 0, Math.PI * 2);
        ctx.stroke();

        const eyePositions = [
            { side: 1, offset: 0.7, dist: 0.75, size: 6 },
            { side: 1, offset: 0.4, dist: 0.85, size: 5 },
            { side: 1, offset: 1.0, dist: 0.65, size: 4.5 },
            { side: 1, offset: 0.1, dist: 0.9, size: 4 },
            { side: -1, offset: 0.7, dist: 0.75, size: 6 },
            { side: -1, offset: 0.4, dist: 0.85, size: 5 },
            { side: -1, offset: 1.0, dist: 0.65, size: 4.5 },
            { side: -1, offset: 0.1, dist: 0.9, size: 4 },
        ];

        eyePositions.forEach(eye => {
            const eyeAngle = angle + eye.side * eye.offset;
            const eyeX = headX + Math.cos(eyeAngle) * config.cephalothoraxRadius * eye.dist;
            const eyeY = headY + Math.sin(eyeAngle) * config.cephalothoraxRadius * eye.dist;
            const eyeFlicker = Math.sin(this.globalStepPhase * (3 + Math.random() * 4)) * 0.2 + 0.8;

            ctx.fillStyle = '#000000';
            ctx.beginPath();
            ctx.arc(eyeX, eyeY, eye.size + 2, 0, Math.PI * 2);
            ctx.fill();

            const glowGradient = ctx.createRadialGradient(eyeX, eyeY, 0, eyeX, eyeY, eye.size * 3);
            glowGradient.addColorStop(0, `rgba(255, 255, 255, ${0.7 * eyeFlicker})`);
            glowGradient.addColorStop(0.5, `rgba(180, 180, 180, ${0.3 * eyeFlicker})`);
            glowGradient.addColorStop(1, 'rgba(100, 100, 100, 0)');
            ctx.fillStyle = glowGradient;
            ctx.beginPath();
            ctx.arc(eyeX, eyeY, eye.size * 3, 0, Math.PI * 2);
            ctx.fill();

            const pupilOffsetX = Math.cos(mouseDir) * 1.5;
            const pupilOffsetY = Math.sin(mouseDir) * 1.5;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(eyeX, eyeY, eye.size, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#000000';
            ctx.beginPath();
            ctx.arc(eyeX + pupilOffsetX, eyeY + pupilOffsetY, eye.size * 0.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(eyeX + pupilOffsetX - 1, eyeY + pupilOffsetY - 1, eye.size * 0.2, 0, Math.PI * 2);
            ctx.fill();
        });

        const mouthOpen = this.mouse.isAttacking ? 0.9 : 0.2 + Math.sin(this.globalStepPhase * 2) * 0.1 + Math.min(0.5, this.mouse.moveSpeed / 80);
        const mouthX = headX + Math.cos(angle) * config.cephalothoraxRadius * 0.9;
        const mouthY = headY + Math.sin(angle) * config.cephalothoraxRadius * 0.9;

        ctx.strokeStyle = '#303030';
        ctx.lineWidth = config.baseLineWidth * 1.5;
        for (let side = -1; side <= 1; side += 2) {
            const fangAngle = angle + side * mouthOpen * 0.8;
            const fangLen = 22;
            const fangX = mouthX + Math.cos(fangAngle) * fangLen;
            const fangY = mouthY + Math.sin(fangAngle) * fangLen;

            ctx.beginPath();
            ctx.moveTo(mouthX, mouthY);
            ctx.lineTo(fangX, fangY);
            ctx.stroke();

            if (Math.random() < 0.04 && mouthOpen > 0.3) {
                this.particles.push({
                    x: fangX,
                    y: fangY,
                    vx: Math.cos(angle) * 0.5 + (Math.random() - 0.5),
                    vy: Math.sin(angle) * 0.5 + 1 + Math.random(),
                    life: 1,
                    size: 2 + Math.random() * 2,
                    type: 'dust'
                });
            }
        }

        ctx.strokeStyle = '#2a2a2a';
        ctx.lineWidth = config.baseLineWidth * 1;
        for (let i = 0; i < 3; i++) {
            const jawAngle = angle + (i - 1) * 0.2;
            const jawLen = 10 + i * 2;
            ctx.beginPath();
            ctx.moveTo(mouthX, mouthY);
            ctx.lineTo(
                mouthX + Math.cos(jawAngle) * jawLen,
                mouthY + Math.sin(jawAngle) * jawLen
            );
            ctx.stroke();
        }
    }

    drawTail(segments, startIndex) {
        const ctx = this.ctx;
        const config = this.config;
        const tailEnd = segments[segments.length - 1];
        const headSeg = segments[0];
        let stingerAngle = tailEnd.angle + Math.PI;
        let stingerX = tailEnd.x;
        let stingerY = tailEnd.y;
        const baseStingerLen = 55;

        if (this.mouse.isAttacking) {
            this.mouse.attackProgress += 0.06;
            if (this.mouse.attackProgress >= 1) {
                this.mouse.isAttacking = false;
            } else {
                const attackCurve = Math.sin(this.mouse.attackProgress * Math.PI);
                stingerAngle = headSeg.angle;
                const strikeDist = attackCurve * 120;
                stingerX = tailEnd.x + Math.cos(stingerAngle) * strikeDist;
                stingerY = tailEnd.y + Math.sin(stingerAngle) * strikeDist;

                if (this.mouse.attackProgress > 0.3 && this.mouse.attackProgress < 0.6) {
                    for (let i = 0; i < 6; i++) {
                        this.particles.push({
                            x: stingerX + Math.cos(stingerAngle) * baseStingerLen,
                            y: stingerY + Math.sin(stingerAngle) * baseStingerLen,
                            vx: Math.cos(stingerAngle + (Math.random() - 0.5) * 1.2) * (4 + Math.random() * 6),
                            vy: Math.sin(stingerAngle + (Math.random() - 0.5) * 1.2) * (4 + Math.random() * 6),
                            life: 1,
                            size: 3 + Math.random() * 5,
                            type: 'dust'
                        });
                    }
                }
            }
        } else {
            const idleSwing = Math.sin(this.globalStepPhase * 1.2) * 0.3;
            stingerAngle = tailEnd.angle + Math.PI + idleSwing;
        }

        ctx.strokeStyle = '#454545';
        ctx.lineWidth = config.baseLineWidth * 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tailEnd.x, tailEnd.y);
        ctx.quadraticCurveTo(
            tailEnd.x + Math.cos(stingerAngle) * 25,
            tailEnd.y + Math.sin(stingerAngle) * 25,
            stingerX + Math.cos(stingerAngle) * 30,
            stingerY + Math.sin(stingerAngle) * 30
        );
        ctx.stroke();

        const sacX = stingerX + Math.cos(stingerAngle) * 30;
        const sacY = stingerY + Math.sin(stingerAngle) * 30;
        const sacGlow = Math.sin(this.globalStepPhase * 6) * 0.3 + 0.7;
        const sacGradient = ctx.createRadialGradient(sacX, sacY, 0, sacX, sacY, 18);
        sacGradient.addColorStop(0, `rgba(200, 200, 200, ${0.9 * sacGlow})`);
        sacGradient.addColorStop(0.5, `rgba(150, 150, 150, ${0.5 * sacGlow})`);
        sacGradient.addColorStop(1, 'rgba(100, 100, 100, 0)');
        ctx.fillStyle = sacGradient;
        ctx.beginPath();
        ctx.arc(sacX, sacY, 18, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#cccccc';
        ctx.beginPath();
        ctx.arc(sacX, sacY, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#888888';
        ctx.lineWidth = config.baseLineWidth * 1.2;
        ctx.stroke();

        const tipX = stingerX + Math.cos(stingerAngle) * baseStingerLen;
        const tipY = stingerY + Math.sin(stingerAngle) * baseStingerLen;
        ctx.strokeStyle = '#777777';
        ctx.lineWidth = config.baseLineWidth * 2;
        ctx.beginPath();
        ctx.moveTo(sacX, sacY);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();

        ctx.strokeStyle = '#555555';
        ctx.lineWidth = config.baseLineWidth * 1;
        for (let i = 1; i <= 3; i++) {
            const hookT = i / 4;
            const hookX = sacX + (tipX - sacX) * hookT;
            const hookY = sacY + (tipY - sacY) * hookT;
            const hookLen = 6 - i * 1;
            const hookAngle = stingerAngle + Math.PI / 2 + 0.3;

            ctx.beginPath();
            ctx.moveTo(hookX, hookY);
            ctx.lineTo(hookX + Math.cos(hookAngle) * hookLen, hookY + Math.sin(hookAngle) * hookLen);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(hookX, hookY);
            ctx.lineTo(hookX + Math.cos(hookAngle - Math.PI) * hookLen, hookY + Math.sin(hookAngle - Math.PI) * hookLen);
            ctx.stroke();
        }

        const tipGlow = sacGlow * 1.2;
        const tipGradient = ctx.createRadialGradient(tipX, tipY, 0, tipX, tipY, 15);
        tipGradient.addColorStop(0, `rgba(255, 255, 255, ${tipGlow})`);
        tipGradient.addColorStop(0.5, `rgba(200, 200, 200, ${tipGlow * 0.5})`);
        tipGradient.addColorStop(1, 'rgba(150, 150, 150, 0)');
        ctx.fillStyle = tipGradient;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 15, 0, Math.PI * 2);
        ctx.fill();

        if (Math.random() < 0.05) {
            this.venomStains.push({
                x: tipX,
                y: tipY,
                life: 1,
                size: 3 + Math.random() * 4
            });
            this.particles.push({
                x: tipX,
                y: tipY,
                vx: (Math.random() - 0.5) * 2,
                vy: 1 + Math.random() * 2,
                life: 1,
                size: 2 + Math.random() * 3,
                type: 'dust'
            });
        }
    }

    drawParticles() {
        const ctx = this.ctx;

        for (let i = this.venomStains.length - 1; i >= 0; i--) {
            const stain = this.venomStains[i];
            stain.life -= 0.005;
            if (stain.life <= 0) {
                this.venomStains.splice(i, 1);
                continue;
            }

            const stainGradient = ctx.createRadialGradient(stain.x, stain.y, 0, stain.x, stain.y, stain.size * 3);
            stainGradient.addColorStop(0, `rgba(150, 150, 150, ${stain.life * 0.3})`);
            stainGradient.addColorStop(1, 'rgba(100, 100, 100, 0)');
            ctx.fillStyle = stainGradient;
            ctx.beginPath();
            ctx.arc(stain.x, stain.y, stain.size * 3, 0, Math.PI * 2);
            ctx.fill();
        }

        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.15;
            p.life -= 0.02;

            if (p.life <= 0) {
                if (p.type === 'dust' && p.y < this.canvas.height) {
                    this.venomStains.push({
                        x: p.x,
                        y: p.y,
                        life: 0.8,
                        size: p.size * 0.8
                    });
                }
                this.particles.splice(i, 1);
                continue;
            }

            if (p.type === 'dust') {
                const dustGradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
                dustGradient.addColorStop(0, `rgba(255, 255, 255, ${p.life * 0.9})`);
                dustGradient.addColorStop(0.5, `rgba(200, 200, 200, ${p.life * 0.5})`);
                dustGradient.addColorStop(1, 'rgba(150, 150, 150, 0)');
                ctx.fillStyle = dustGradient;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
            } else if (p.type === 'smoke') {
                ctx.fillStyle = `rgba(100, 100, 100, ${p.life * 0.3})`;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        if (Math.random() < 0.3) {
            const headSeg = this.segments[0];
            this.particles.push({
                x: headSeg.x + (Math.random() - 0.5) * headSeg.radius * 2,
                y: headSeg.y + (Math.random() - 0.5) * headSeg.radius * 2,
                vx: (Math.random() - 0.5) * 1.5,
                vy: (Math.random() - 0.5) * 1.5 - 0.5,
                life: 1,
                size: 4 + Math.random() * 6,
                type: 'smoke'
            });
        }
    }

    animate(timestamp) {
        if (!this.isActive) return;

        const deltaTime = Math.min((timestamp - this.lastTime) / 1000, 0.05);
        this.lastTime = timestamp;

        this.ctx.fillStyle = '#000000';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        this.mouse.x += (this.mouse.targetX - this.mouse.x) * this.config.followSpeed;
        this.mouse.y += (this.mouse.targetY - this.mouse.y) * this.config.followSpeed;
        this.mouse.moveSpeed *= 0.95;

        this.segments[0].follow(this.mouse.x, this.mouse.y, this.config);
        for (let i = 1; i < this.segments.length; i++) {
            this.segments[i].follow(this.segments[i - 1].x, this.segments[i - 1].y, this.config);
        }

        this.globalStepPhase += deltaTime * 2;

        this.checkButtonCollision();

        this.drawParticles();
        this.drawBody(this.segments);

        for (let i = 0; i < this.segments.length; i++) {
            const seg = this.segments[i];
            const { leftLegData, rightLegData, leftClawData, rightClawData } = seg.updateLimbs(deltaTime, this.globalStepPhase, this.mouse, this.config);

            if (seg.hasLeg) {
                this.drawLeg(leftLegData, seg.leftLeg, true);
                this.drawLeg(rightLegData, seg.rightLeg, false);
            }

            if (seg.hasClaw) {
                this.drawClaw(leftClawData, seg.leftClaw, true);
                this.drawClaw(rightClawData, seg.rightClaw, false);
            }
        }

        this.drawHead(this.segments[0]);
        this.drawTail(this.segments, 6);

        this.animationId = requestAnimationFrame((t) => this.animate(t));
    }

    destroy() {
        this.isActive = false;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
        this.unbindEvents();
        if (this.canvas && this.canvas.parentNode) {
            this.canvas.parentNode.removeChild(this.canvas);
        }
        this.canvas = null;
        this.ctx = null;
        this.segments = [];
        this.particles = [];
        this.venomStains = [];
    }
}
