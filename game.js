// ==================== 游戏状态 ====================
const gameState = {
    tokens: 0,
    luck: 0,
    maxLuck: 100,
    todayClaimed: 0,
    dailyLimit: 10000,        // 基础每日上限
    inviteBonus: 0,           // 邀请加成
    inviteCount: 0,
    isFrenzy: false,
    frenzyTimer: 0,
    walletConnected: false,
    walletAddress: null,
    isSlicing: false,
    slicePoints: [],
    lastSliceTime: 0
};

// 计算当前每日上限
function getDailyLimit() {
    return Math.min(gameState.dailyLimit + gameState.inviteBonus, 100000);
}

// ==================== 红包配置 ====================
const packetConfig = {
    normal: {
        color: '#e63946',
        colorDark: '#9d0208',
        minTokens: 100,
        maxTokens: 800,
        probability: 0.60,
        size: { min: 55, max: 75 },
        speed: { min: 1.8, max: 3.2 }
    },
    rare: {
        color: '#9d4edd',
        colorDark: '#7c3aed',
        minTokens: 800,
        maxTokens: 2000,
        probability: 0.25,
        size: { min: 65, max: 85 },
        speed: { min: 1.4, max: 2.8 }
    },
    legendary: {
        color: '#ffd60a',
        colorDark: '#e09f00',
        minTokens: 2000,
        maxTokens: 5000,
        probability: 0.05,
        size: { min: 75, max: 95 },
        speed: { min: 1.2, max: 2.2 }
    },
    bomb: {
        color: '#1a1a2e',
        colorDark: '#0f0f1a',
        probability: 0.10,
        size: { min: 60, max: 80 },
        speed: { min: 1.5, max: 2.5 }
    }
};

// ==================== Canvas相关 ====================
let gameCanvas, gameCtx;
let sliceCanvas, sliceCtx;
let redPackets = [];
let slicedPieces = [];
let particles = [];
let goldCoins = [];
let fireworks = [];
let sparks = [];
let lastSpawnTime = 0;
let spawnInterval = 900;

// ==================== DOM元素 ====================
let elements = {};

// ==================== 初始化 ====================
function init() {
    gameCanvas = document.getElementById('gameCanvas');
    gameCtx = gameCanvas.getContext('2d');
    sliceCanvas = document.getElementById('sliceCanvas');
    sliceCtx = sliceCanvas.getContext('2d');
    
    elements = {
        tokenValue: document.getElementById('tokenValue'),
        luckFill: document.getElementById('luckFill'),
        todayClaimed: document.getElementById('todayClaimed'),
        inviteCount: document.getElementById('inviteCount'),
        walletBtn: document.getElementById('walletBtn'),
        inviteBtn: document.getElementById('inviteBtn'),
        inviteModal: document.getElementById('inviteModal'),
        modalClose: document.getElementById('modalClose'),
        inviteLink: document.getElementById('inviteLink'),
        copyBtn: document.getElementById('copyBtn'),
        frenzyOverlay: document.getElementById('frenzyOverlay'),
        frenzyTimer: document.getElementById('frenzyTimer'),
        fxContainer: document.getElementById('fxContainer'),
        marquee: document.getElementById('marquee')
    };
    
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    
    // 切割事件
    gameCanvas.addEventListener('mousedown', startSlice);
    gameCanvas.addEventListener('mousemove', updateSlice);
    gameCanvas.addEventListener('mouseup', endSlice);
    gameCanvas.addEventListener('mouseleave', endSlice);
    
    gameCanvas.addEventListener('touchstart', handleTouchStart, { passive: false });
    gameCanvas.addEventListener('touchmove', handleTouchMove, { passive: false });
    gameCanvas.addEventListener('touchend', endSlice);
    gameCanvas.addEventListener('touchcancel', endSlice);
    
    // UI事件
    elements.walletBtn.addEventListener('click', connectWallet);
    elements.inviteBtn.addEventListener('click', () => elements.inviteModal.classList.add('active'));
    elements.modalClose.addEventListener('click', () => elements.inviteModal.classList.remove('active'));
    elements.copyBtn.addEventListener('click', copyInviteLink);
    elements.inviteModal.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal-backdrop')) {
            elements.inviteModal.classList.remove('active');
        }
    });
    
    generateInviteLink();
    initMarquee();
    
    requestAnimationFrame(gameLoop);
}

function resizeCanvas() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    gameCanvas.width = sliceCanvas.width = w;
    gameCanvas.height = sliceCanvas.height = h;
}

// ==================== 切割逻辑 ====================
function startSlice(e) {
    gameState.isSlicing = true;
    gameState.slicePoints = [];
    const pos = getEventPos(e);
    addSlicePoint(pos.x, pos.y);
}

function updateSlice(e) {
    if (!gameState.isSlicing) return;
    
    const pos = getEventPos(e);
    addSlicePoint(pos.x, pos.y);
    
    // 检测切割
    const len = gameState.slicePoints.length;
    if (len >= 2) {
        const p1 = gameState.slicePoints[len - 2];
        const p2 = gameState.slicePoints[len - 1];
        checkSliceCollision(p1, p2);
    }
}

function addSlicePoint(x, y) {
    const now = Date.now();
    const last = gameState.slicePoints[gameState.slicePoints.length - 1];
    
    // 插值以获得更平滑的轨迹
    if (last) {
        const dist = Math.hypot(x - last.x, y - last.y);
        if (dist > 5) {
            const steps = Math.min(Math.floor(dist / 5), 10);
            for (let i = 1; i <= steps; i++) {
                const t = i / steps;
                gameState.slicePoints.push({
                    x: last.x + (x - last.x) * t,
                    y: last.y + (y - last.y) * t,
                    time: now
                });
            }
        }
    } else {
        gameState.slicePoints.push({ x, y, time: now });
    }
    
    // 保持轨迹长度
    while (gameState.slicePoints.length > 30) {
        gameState.slicePoints.shift();
    }
    
    gameState.lastSliceTime = now;
}

function endSlice() {
    gameState.isSlicing = false;
}

function handleTouchStart(e) {
    e.preventDefault();
    startSlice(e.touches[0]);
}

function handleTouchMove(e) {
    e.preventDefault();
    updateSlice(e.touches[0]);
}

function getEventPos(e) {
    const rect = gameCanvas.getBoundingClientRect();
    return {
        x: (e.clientX || e.pageX) - rect.left,
        y: (e.clientY || e.pageY) - rect.top
    };
}

// 检测切割碰撞
function checkSliceCollision(p1, p2) {
    for (let i = redPackets.length - 1; i >= 0; i--) {
        const packet = redPackets[i];
        
        if (lineCircleCollision(p1.x, p1.y, p2.x, p2.y, packet.x, packet.y, packet.size / 2)) {
            if (packet.type === 'bomb') {
                hitBomb(packet);
            } else {
                slicePacket(packet, p1, p2);
            }
            redPackets.splice(i, 1);
        }
    }
}

function lineCircleCollision(x1, y1, x2, y2, cx, cy, r) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const fx = x1 - cx;
    const fy = y1 - cy;
    
    const a = dx * dx + dy * dy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - r * r;
    
    let discriminant = b * b - 4 * a * c;
    if (discriminant < 0) return false;
    
    discriminant = Math.sqrt(discriminant);
    const t1 = (-b - discriminant) / (2 * a);
    const t2 = (-b + discriminant) / (2 * a);
    
    return (t1 >= 0 && t1 <= 1) || (t2 >= 0 && t2 <= 1);
}

// ==================== 炸弹 ====================
function hitBomb(bomb) {
    const loss = Math.floor(gameState.tokens * 0.05);
    gameState.tokens = Math.max(0, gameState.tokens - loss);
    
    // 爆炸特效
    createBombExplosion(bomb.x, bomb.y);
    
    // 显示损失
    showLossPopup(bomb.x, bomb.y, loss);
    
    // 屏幕震动
    document.body.style.animation = 'screenShake 0.3s ease-out';
    setTimeout(() => document.body.style.animation = '', 300);
    
    triggerHaptic(100);
    updateUI();
}

function createBombExplosion(x, y) {
    // 黑烟粒子
    for (let i = 0; i < 50; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 3 + Math.random() * 8;
        particles.push({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 2,
            size: 10 + Math.random() * 15,
            color: `rgba(${30 + Math.random() * 30}, ${20 + Math.random() * 20}, ${20 + Math.random() * 20}, 1)`,
            life: 1,
            decay: 0.015 + Math.random() * 0.01
        });
    }
    
    // 火焰粒子
    for (let i = 0; i < 30; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 5 + Math.random() * 10;
        sparks.push({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 3,
            size: 4 + Math.random() * 6,
            life: 1,
            hue: Math.random() * 30 // 橙红色
        });
    }
}

function showLossPopup(x, y, amount) {
    const popup = document.createElement('div');
    popup.className = 'token-popup loss';
    popup.style.left = x + 'px';
    popup.style.top = y + 'px';
    popup.textContent = '-' + formatNumber(amount);
    elements.fxContainer.appendChild(popup);
    setTimeout(() => popup.remove(), 1000);
}

// ==================== 切开红包 ====================
function slicePacket(packet, p1, p2) {
    // 检查每日上限
    const limit = getDailyLimit();
    if (gameState.todayClaimed >= limit) {
        showLimitPopup(packet.x, packet.y);
        return;
    }
    
    // 实际获得的代币（不超过上限）
    const actualTokens = Math.min(packet.tokens, limit - gameState.todayClaimed);
    
    const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    const perpAngle = angle + Math.PI / 2;
    
    // 创建两半红包
    [-1, 1].forEach(side => {
        slicedPieces.push({
            x: packet.x,
            y: packet.y,
            size: packet.size,
            color: packet.color,
            colorDark: packet.colorDark,
            type: packet.type,
            vx: Math.cos(perpAngle) * side * 6 + (Math.random() - 0.5) * 3,
            vy: -4 - Math.random() * 3,
            rotation: packet.rotation,
            rotationSpeed: side * (12 + Math.random() * 8),
            clipAngle: angle,
            clipSide: side,
            life: 1
        });
    });
    
    // 烟花特效
    createFireworks(packet.x, packet.y, packet.type);
    
    // 金币爆射
    createGoldCoins(packet.x, packet.y, packet.type);
    
    // 光芒粒子
    createLightBurst(packet.x, packet.y, packet.color);
    
    // 闪光
    createSliceFlash(packet.x, packet.y, packet.type);
    
    // 显示代币
    showTokenPopup(packet.x, packet.y, actualTokens, packet.type);
    
    // 更新状态
    gameState.tokens += actualTokens;
    gameState.todayClaimed += actualTokens;
    
    // 幸运值
    const luckGain = packet.type === 'legendary' ? 35 : (packet.type === 'rare' ? 20 : 12);
    if (!gameState.isFrenzy) {
        gameState.luck = Math.min(gameState.luck + luckGain, gameState.maxLuck);
        if (gameState.luck >= gameState.maxLuck) {
            startFrenzyMode();
        }
    }
    
    updateUI();
    triggerHaptic(30);
    
    if (actualTokens >= 1000) {
        addMarqueeItem(actualTokens);
    }
}

function showLimitPopup(x, y) {
    const popup = document.createElement('div');
    popup.className = 'token-popup limit';
    popup.style.left = x + 'px';
    popup.style.top = y + 'px';
    popup.textContent = '已达上限';
    elements.fxContainer.appendChild(popup);
    setTimeout(() => popup.remove(), 1000);
}

// ==================== 烟花特效 ====================
function createFireworks(x, y, type) {
    const count = type === 'legendary' ? 5 : (type === 'rare' ? 3 : 2);
    const colors = type === 'legendary' 
        ? ['#ffd60a', '#fff3b0', '#ff6b6b', '#4ecdc4']
        : type === 'rare'
        ? ['#9d4edd', '#c77dff', '#e0aaff']
        : ['#e63946', '#ff6b6b', '#ffd60a'];
    
    for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 / count) * i + Math.random() * 0.5;
        const dist = 30 + Math.random() * 50;
        
        setTimeout(() => {
            const fx = x + Math.cos(angle) * dist;
            const fy = y + Math.sin(angle) * dist - 20;
            
            // 烟花爆炸
            const particleCount = 40 + Math.floor(Math.random() * 20);
            const color = colors[Math.floor(Math.random() * colors.length)];
            
            for (let j = 0; j < particleCount; j++) {
                const a = (Math.PI * 2 / particleCount) * j;
                const speed = 4 + Math.random() * 6;
                
                fireworks.push({
                    x: fx,
                    y: fy,
                    vx: Math.cos(a) * speed,
                    vy: Math.sin(a) * speed,
                    size: 3 + Math.random() * 3,
                    color: color,
                    life: 1,
                    decay: 0.015 + Math.random() * 0.01,
                    trail: []
                });
            }
            
            // 闪光核心
            sparks.push({
                x: fx, y: fy,
                vx: 0, vy: 0,
                size: 30,
                life: 1,
                hue: 50,
                isFlash: true
            });
        }, i * 80);
    }
}

// 光芒爆发
function createLightBurst(x, y, color) {
    for (let i = 0; i < 20; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 8 + Math.random() * 12;
        
        sparks.push({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: 2 + Math.random() * 4,
            life: 1,
            color: i % 2 === 0 ? '#fff' : color
        });
    }
}

// 金币爆射
function createGoldCoins(x, y, type) {
    const count = type === 'legendary' ? 25 : (type === 'rare' ? 15 : 10);
    
    for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 / count) * i + Math.random() * 0.3;
        const speed = 6 + Math.random() * 10;
        
        goldCoins.push({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 6,
            size: 6 + Math.random() * 8,
            rotation: Math.random() * 360,
            rotationSpeed: 15 + Math.random() * 25,
            life: 1,
            type: type
        });
    }
}

// 切割闪光
function createSliceFlash(x, y, type) {
    const flash = document.createElement('div');
    flash.className = 'slice-flash';
    if (type === 'legendary') flash.classList.add('legendary');
    if (type === 'rare') flash.classList.add('rare');
    flash.style.left = x + 'px';
    flash.style.top = y + 'px';
    elements.fxContainer.appendChild(flash);
    setTimeout(() => flash.remove(), 400);
}

// 代币弹出
function showTokenPopup(x, y, tokens, type) {
    const popup = document.createElement('div');
    popup.className = 'token-popup';
    if (type === 'rare') popup.classList.add('rare');
    if (type === 'legendary') popup.classList.add('legendary');
    popup.style.left = x + 'px';
    popup.style.top = y + 'px';
    popup.textContent = '+' + formatNumber(tokens);
    elements.fxContainer.appendChild(popup);
    setTimeout(() => popup.remove(), 1200);
}

// ==================== 游戏循环 ====================
function gameLoop(timestamp) {
    gameCtx.clearRect(0, 0, gameCanvas.width, gameCanvas.height);
    sliceCtx.clearRect(0, 0, sliceCanvas.width, sliceCanvas.height);
    
    // 生成红包
    const interval = gameState.isFrenzy ? spawnInterval / 3 : spawnInterval;
    if (timestamp - lastSpawnTime > interval) {
        spawnRedPacket();
        lastSpawnTime = timestamp;
    }
    
    // 更新和绘制
    updateAndDrawRedPackets();
    updateAndDrawSlicedPieces();
    updateAndDrawGoldCoins();
    updateAndDrawFireworks();
    updateAndDrawSparks();
    updateAndDrawParticles();
    drawSliceTrail();
    
    requestAnimationFrame(gameLoop);
}

// 生成红包
function spawnRedPacket() {
    const count = gameState.isFrenzy ? 4 : 1;
    
    for (let i = 0; i < count; i++) {
        const type = getRandomType();
        const config = packetConfig[type];
        const size = randomRange(config.size.min, config.size.max);
        
        const packet = {
            x: randomRange(size, gameCanvas.width - size),
            y: -size,
            size: size,
            speed: randomRange(config.speed.min, config.speed.max),
            type: type,
            color: config.color,
            colorDark: config.colorDark,
            rotation: randomRange(-15, 15),
            rotationSpeed: randomRange(-2, 2),
            pulse: Math.random() * Math.PI * 2
        };
        
        if (type !== 'bomb') {
            packet.tokens = Math.floor(randomRange(config.minTokens, config.maxTokens));
        }
        
        redPackets.push(packet);
    }
}

function getRandomType() {
    if (gameState.isFrenzy) {
        // 暴走模式无炸弹
        const r = Math.random();
        if (r < 0.20) return 'legendary';
        if (r < 0.50) return 'rare';
        return 'normal';
    }
    
    const r = Math.random();
    if (r < packetConfig.bomb.probability) return 'bomb';
    if (r < packetConfig.bomb.probability + packetConfig.legendary.probability) return 'legendary';
    if (r < packetConfig.bomb.probability + packetConfig.legendary.probability + packetConfig.rare.probability) return 'rare';
    return 'normal';
}

// 更新和绘制红包
function updateAndDrawRedPackets() {
    for (let i = redPackets.length - 1; i >= 0; i--) {
        const p = redPackets[i];
        p.y += p.speed;
        p.rotation += p.rotationSpeed;
        p.pulse += 0.08;
        
        if (p.y > gameCanvas.height + p.size) {
            redPackets.splice(i, 1);
            continue;
        }
        
        // 绘制
        gameCtx.save();
        gameCtx.translate(p.x, p.y);
        gameCtx.rotate(p.rotation * Math.PI / 180);
        
        const pulseScale = 1 + Math.sin(p.pulse) * 0.02;
        gameCtx.scale(pulseScale, pulseScale);
        
        if (p.type === 'bomb') {
            drawBomb(p);
        } else {
            drawRedPacket(p);
        }
        
        gameCtx.restore();
    }
}

function drawRedPacket(p) {
    // 光晕
    if (p.type === 'legendary') {
        const glow = gameCtx.createRadialGradient(0, 0, p.size * 0.3, 0, 0, p.size * 0.8);
        glow.addColorStop(0, 'rgba(255, 214, 10, 0.5)');
        glow.addColorStop(1, 'transparent');
        gameCtx.fillStyle = glow;
        gameCtx.fillRect(-p.size, -p.size, p.size * 2, p.size * 2);
    } else if (p.type === 'rare') {
        const glow = gameCtx.createRadialGradient(0, 0, p.size * 0.3, 0, 0, p.size * 0.7);
        glow.addColorStop(0, 'rgba(157, 78, 221, 0.4)');
        glow.addColorStop(1, 'transparent');
        gameCtx.fillStyle = glow;
        gameCtx.fillRect(-p.size, -p.size, p.size * 2, p.size * 2);
    }
    
    // 红包主体
    const gradient = gameCtx.createLinearGradient(0, -p.size/2, 0, p.size/2);
    gradient.addColorStop(0, p.color);
    gradient.addColorStop(0.5, p.color);
    gradient.addColorStop(1, p.colorDark);
    
    gameCtx.fillStyle = gradient;
    gameCtx.beginPath();
    roundRect(gameCtx, -p.size/2, -p.size/2, p.size, p.size, p.size * 0.12);
    gameCtx.fill();
    
    // 高光
    gameCtx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    gameCtx.beginPath();
    gameCtx.ellipse(-p.size * 0.15, -p.size * 0.2, p.size * 0.2, p.size * 0.12, -0.3, 0, Math.PI * 2);
    gameCtx.fill();
    
    // 金色圆环
    const ringRadius = p.size * 0.2;
    gameCtx.strokeStyle = '#ffd60a';
    gameCtx.lineWidth = 3;
    gameCtx.beginPath();
    gameCtx.arc(0, 0, ringRadius, 0, Math.PI * 2);
    gameCtx.stroke();
    
    // 金色圆心
    gameCtx.fillStyle = '#ffd60a';
    gameCtx.beginPath();
    gameCtx.arc(0, 0, ringRadius * 0.65, 0, Math.PI * 2);
    gameCtx.fill();
    
    // 福字
    gameCtx.fillStyle = p.colorDark;
    gameCtx.font = `bold ${p.size * 0.22}px "Noto Sans SC", sans-serif`;
    gameCtx.textAlign = 'center';
    gameCtx.textBaseline = 'middle';
    gameCtx.fillText('福', 0, 1);
}

function drawBomb(p) {
    // 炸弹主体
    const gradient = gameCtx.createRadialGradient(
        -p.size * 0.1, -p.size * 0.1, 0,
        0, 0, p.size * 0.5
    );
    gradient.addColorStop(0, '#4a4a5a');
    gradient.addColorStop(0.7, '#1a1a2e');
    gradient.addColorStop(1, '#0f0f1a');
    
    gameCtx.fillStyle = gradient;
    gameCtx.beginPath();
    gameCtx.arc(0, 0, p.size * 0.4, 0, Math.PI * 2);
    gameCtx.fill();
    
    // 高光
    gameCtx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    gameCtx.beginPath();
    gameCtx.ellipse(-p.size * 0.1, -p.size * 0.15, p.size * 0.12, p.size * 0.08, -0.5, 0, Math.PI * 2);
    gameCtx.fill();
    
    // 引线
    gameCtx.strokeStyle = '#8b7355';
    gameCtx.lineWidth = 3;
    gameCtx.beginPath();
    gameCtx.moveTo(0, -p.size * 0.35);
    gameCtx.quadraticCurveTo(p.size * 0.1, -p.size * 0.5, 0, -p.size * 0.55);
    gameCtx.stroke();
    
    // 火花
    const sparkTime = Date.now() * 0.01;
    gameCtx.fillStyle = `hsl(${30 + Math.sin(sparkTime) * 20}, 100%, ${60 + Math.sin(sparkTime * 2) * 20}%)`;
    gameCtx.beginPath();
    gameCtx.arc(0, -p.size * 0.55, 4 + Math.sin(sparkTime) * 2, 0, Math.PI * 2);
    gameCtx.fill();
    
    // 骷髅标记
    gameCtx.fillStyle = '#ff4444';
    gameCtx.font = `bold ${p.size * 0.25}px sans-serif`;
    gameCtx.textAlign = 'center';
    gameCtx.textBaseline = 'middle';
    gameCtx.fillText('X', 0, p.size * 0.05);
}

// 更新和绘制切碎的红包
function updateAndDrawSlicedPieces() {
    for (let i = slicedPieces.length - 1; i >= 0; i--) {
        const p = slicedPieces[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.5;
        p.vx *= 0.99;
        p.rotation += p.rotationSpeed;
        p.rotationSpeed *= 0.98;
        p.life -= 0.02;
        
        if (p.life <= 0 || p.y > gameCanvas.height + 100) {
            slicedPieces.splice(i, 1);
            continue;
        }
        
        gameCtx.save();
        gameCtx.globalAlpha = p.life;
        gameCtx.translate(p.x, p.y);
        gameCtx.rotate(p.rotation * Math.PI / 180);
        
        // 裁剪半边
        gameCtx.beginPath();
        gameCtx.rect(p.clipSide > 0 ? 0 : -p.size, -p.size, p.size, p.size * 2);
        gameCtx.clip();
        
        const gradient = gameCtx.createLinearGradient(0, -p.size/2, 0, p.size/2);
        gradient.addColorStop(0, p.color);
        gradient.addColorStop(1, p.colorDark);
        
        gameCtx.fillStyle = gradient;
        gameCtx.beginPath();
        roundRect(gameCtx, -p.size/2, -p.size/2, p.size, p.size, p.size * 0.12);
        gameCtx.fill();
        
        gameCtx.fillStyle = '#ffd60a';
        gameCtx.beginPath();
        gameCtx.arc(0, 0, p.size * 0.13, 0, Math.PI * 2);
        gameCtx.fill();
        
        gameCtx.restore();
    }
}

// 更新和绘制金币
function updateAndDrawGoldCoins() {
    for (let i = goldCoins.length - 1; i >= 0; i--) {
        const c = goldCoins[i];
        c.x += c.vx;
        c.y += c.vy;
        c.vy += 0.4;
        c.vx *= 0.98;
        c.rotation += c.rotationSpeed;
        c.life -= 0.015;
        
        if (c.life <= 0 || c.y > gameCanvas.height + 50) {
            goldCoins.splice(i, 1);
            continue;
        }
        
        gameCtx.save();
        gameCtx.globalAlpha = c.life;
        gameCtx.translate(c.x, c.y);
        
        const scaleX = Math.cos(c.rotation * Math.PI / 180);
        gameCtx.scale(Math.abs(scaleX) * 0.8 + 0.2, 1);
        
        const gradient = gameCtx.createRadialGradient(
            -c.size * 0.2, -c.size * 0.2, 0,
            0, 0, c.size
        );
        gradient.addColorStop(0, '#fff3b0');
        gradient.addColorStop(0.4, '#ffd60a');
        gradient.addColorStop(1, '#b8860b');
        
        gameCtx.fillStyle = gradient;
        gameCtx.beginPath();
        gameCtx.arc(0, 0, c.size, 0, Math.PI * 2);
        gameCtx.fill();
        
        gameCtx.strokeStyle = '#8b7500';
        gameCtx.lineWidth = 1.5;
        gameCtx.stroke();
        
        gameCtx.restore();
    }
}

// 更新和绘制烟花
function updateAndDrawFireworks() {
    for (let i = fireworks.length - 1; i >= 0; i--) {
        const f = fireworks[i];
        
        // 保存轨迹
        f.trail.push({ x: f.x, y: f.y });
        if (f.trail.length > 8) f.trail.shift();
        
        f.x += f.vx;
        f.y += f.vy;
        f.vy += 0.12;
        f.vx *= 0.98;
        f.vy *= 0.98;
        f.life -= f.decay;
        
        if (f.life <= 0) {
            fireworks.splice(i, 1);
            continue;
        }
        
        // 绘制轨迹
        gameCtx.save();
        for (let j = 0; j < f.trail.length; j++) {
            const t = f.trail[j];
            const alpha = (j / f.trail.length) * f.life * 0.5;
            gameCtx.globalAlpha = alpha;
            gameCtx.fillStyle = f.color;
            gameCtx.beginPath();
            gameCtx.arc(t.x, t.y, f.size * 0.5, 0, Math.PI * 2);
            gameCtx.fill();
        }
        
        // 绘制主体
        gameCtx.globalAlpha = f.life;
        gameCtx.fillStyle = f.color;
        gameCtx.shadowColor = f.color;
        gameCtx.shadowBlur = 10;
        gameCtx.beginPath();
        gameCtx.arc(f.x, f.y, f.size * f.life, 0, Math.PI * 2);
        gameCtx.fill();
        gameCtx.restore();
    }
}

// 更新和绘制火花
function updateAndDrawSparks() {
    for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        
        if (s.isFlash) {
            s.life -= 0.1;
            if (s.life <= 0) {
                sparks.splice(i, 1);
                continue;
            }
            
            gameCtx.save();
            gameCtx.globalAlpha = s.life;
            const gradient = gameCtx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.size);
            gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
            gradient.addColorStop(0.3, `hsla(${s.hue}, 100%, 70%, 0.8)`);
            gradient.addColorStop(1, 'transparent');
            gameCtx.fillStyle = gradient;
            gameCtx.fillRect(s.x - s.size, s.y - s.size, s.size * 2, s.size * 2);
            gameCtx.restore();
        } else {
            s.x += s.vx;
            s.y += s.vy;
            s.vy += 0.2;
            s.vx *= 0.96;
            s.life -= 0.03;
            
            if (s.life <= 0) {
                sparks.splice(i, 1);
                continue;
            }
            
            gameCtx.save();
            gameCtx.globalAlpha = s.life;
            gameCtx.fillStyle = s.color || `hsl(${s.hue}, 100%, 60%)`;
            gameCtx.shadowColor = s.color || `hsl(${s.hue}, 100%, 60%)`;
            gameCtx.shadowBlur = 8;
            gameCtx.beginPath();
            gameCtx.arc(s.x, s.y, s.size * s.life, 0, Math.PI * 2);
            gameCtx.fill();
            gameCtx.restore();
        }
    }
}

// 更新和绘制粒子
function updateAndDrawParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.1;
        p.life -= p.decay;
        
        if (p.life <= 0) {
            particles.splice(i, 1);
            continue;
        }
        
        gameCtx.save();
        gameCtx.globalAlpha = p.life;
        gameCtx.fillStyle = p.color;
        gameCtx.beginPath();
        gameCtx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        gameCtx.fill();
        gameCtx.restore();
    }
}

// 绘制切割轨迹
function drawSliceTrail() {
    const points = gameState.slicePoints;
    if (points.length < 2) return;
    
    const now = Date.now();
    
    // 使用贝塞尔曲线使轨迹更平滑
    sliceCtx.lineCap = 'round';
    sliceCtx.lineJoin = 'round';
    
    // 外层光晕
    sliceCtx.beginPath();
    for (let i = 0; i < points.length; i++) {
        const p = points[i];
        const age = now - p.time;
        if (age > 120) continue;
        
        if (i === 0) {
            sliceCtx.moveTo(p.x, p.y);
        } else {
            const prev = points[i - 1];
            const cpx = (prev.x + p.x) / 2;
            const cpy = (prev.y + p.y) / 2;
            sliceCtx.quadraticCurveTo(prev.x, prev.y, cpx, cpy);
        }
    }
    
    const gradient = sliceCtx.createLinearGradient(
        points[0].x, points[0].y,
        points[points.length - 1].x, points[points.length - 1].y
    );
    gradient.addColorStop(0, 'rgba(255, 214, 10, 0)');
    gradient.addColorStop(0.5, 'rgba(255, 214, 10, 0.4)');
    gradient.addColorStop(1, 'rgba(255, 214, 10, 0.6)');
    
    sliceCtx.strokeStyle = gradient;
    sliceCtx.lineWidth = 25;
    sliceCtx.stroke();
    
    // 中层
    sliceCtx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    sliceCtx.lineWidth = 8;
    sliceCtx.stroke();
    
    // 核心线
    sliceCtx.strokeStyle = '#fff';
    sliceCtx.lineWidth = 3;
    sliceCtx.stroke();
    
    // 清理过期点
    while (points.length > 0 && now - points[0].time > 120) {
        points.shift();
    }
}

// ==================== 暴走模式 ====================
function startFrenzyMode() {
    gameState.isFrenzy = true;
    gameState.frenzyTimer = 10;
    gameState.luck = 0;
    
    elements.frenzyOverlay.classList.add('active');
    
    const countdown = setInterval(() => {
        gameState.frenzyTimer--;
        elements.frenzyTimer.textContent = gameState.frenzyTimer;
        
        if (gameState.frenzyTimer <= 0) {
            clearInterval(countdown);
            endFrenzyMode();
        }
    }, 1000);
}

function endFrenzyMode() {
    gameState.isFrenzy = false;
    elements.frenzyOverlay.classList.remove('active');
    updateUI();
}

// ==================== UI更新 ====================
function updateUI() {
    elements.tokenValue.textContent = formatNumber(gameState.tokens);
    elements.luckFill.style.width = (gameState.luck / gameState.maxLuck * 100) + '%';
    elements.todayClaimed.textContent = formatNumber(gameState.todayClaimed);
    elements.inviteCount.textContent = gameState.inviteCount;
}

// ==================== 钱包连接 ====================
async function connectWallet() {
    if (gameState.walletConnected) {
        alert('已连接: ' + gameState.walletAddress);
        return;
    }
    
    // 检查是否通过HTTP访问
    if (location.protocol === 'file:') {
        alert('钱包连接需要通过HTTP服务器访问。\n\n请运行：python3 -m http.server 8080\n然后访问 http://localhost:8080');
        return;
    }
    
    if (typeof window.ethereum !== 'undefined') {
        try {
            elements.walletBtn.querySelector('.wallet-text').textContent = '连接中...';
            
            const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
            gameState.walletAddress = accounts[0];
            gameState.walletConnected = true;
            
            elements.walletBtn.innerHTML = `<span class="wallet-icon"></span><span class="wallet-text">${shortenAddress(accounts[0])}</span>`;
            elements.walletBtn.classList.add('connected');
            
            try {
                await window.ethereum.request({
                    method: 'wallet_switchEthereumChain',
                    params: [{ chainId: '0x38' }]
                });
            } catch (e) {
                if (e.code === 4902) {
                    await window.ethereum.request({
                        method: 'wallet_addEthereumChain',
                        params: [{
                            chainId: '0x38',
                            chainName: 'BNB Smart Chain',
                            nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 },
                            rpcUrls: ['https://bsc-dataseed.binance.org/'],
                            blockExplorerUrls: ['https://bscscan.com/']
                        }]
                    });
                }
            }
        } catch (error) {
            console.error('连接失败:', error);
            elements.walletBtn.innerHTML = `<span class="wallet-icon"></span><span class="wallet-text">连接钱包</span>`;
            if (error.code === 4001) {
                alert('用户拒绝了连接请求');
            } else {
                alert('连接失败，请重试');
            }
        }
    } else {
        alert('请安装 MetaMask 或其他 Web3 钱包\n\n推荐使用 MetaMask 浏览器扩展');
    }
}

// ==================== 邀请系统 ====================
function generateInviteLink() {
    const code = Array.from({ length: 8 }, () => 
        'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
            .charAt(Math.floor(Math.random() * 62))
    ).join('');
    elements.inviteLink.value = `${location.origin}${location.pathname}?ref=${code}`;
}

function copyInviteLink() {
    elements.inviteLink.select();
    document.execCommand('copy');
    elements.copyBtn.textContent = '已复制';
    setTimeout(() => elements.copyBtn.textContent = '复制', 2000);
}

// 模拟邀请成功（实际需要后端验证）
function addInvite() {
    gameState.inviteCount++;
    gameState.inviteBonus += 10000; // 每邀请一人加1万上限
    updateUI();
}

// ==================== 弹幕 ====================
function initMarquee() {
    const msgs = [
        '0x7a...f2 刚刚拆到了 88,888 个代币',
        '0x3c...e9 获得了传说红包',
        '0x5d...c7 触发了暴走模式'
    ];
    msgs.forEach(msg => {
        const item = document.createElement('span');
        item.className = 'marquee-item';
        item.textContent = msg;
        elements.marquee.appendChild(item);
    });
}

function addMarqueeItem(tokens) {
    const addr = gameState.walletAddress ? 
        shortenAddress(gameState.walletAddress) : 
        `0x${Math.random().toString(16).substr(2, 4)}...${Math.random().toString(16).substr(2, 2)}`;
    
    const item = document.createElement('span');
    item.className = 'marquee-item';
    item.textContent = `${addr} 刚刚拆到了 ${formatNumber(tokens)} 个代币`;
    elements.marquee.insertBefore(item, elements.marquee.firstChild);
    
    if (elements.marquee.children.length > 15) {
        elements.marquee.removeChild(elements.marquee.lastChild);
    }
}

// ==================== 工具函数 ====================
function randomRange(min, max) {
    return Math.random() * (max - min) + min;
}

function formatNumber(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
    return n.toLocaleString();
}

function shortenAddress(addr) {
    return addr.slice(0, 6) + '...' + addr.slice(-4);
}

function roundRect(ctx, x, y, w, h, r) {
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
}

function triggerHaptic(duration = 30) {
    if (navigator.vibrate) navigator.vibrate(duration);
}

// ==================== 启动 ====================
document.addEventListener('DOMContentLoaded', init);
