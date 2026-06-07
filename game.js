// game.js - 테트리스 게임 핵심 로직 및 렌더링 엔진

// --- 게임 상수 및 설정 ---
const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 28; // 화면 크기에 따라 가변 조정됨
const TIME_LIMIT = 180; // 시간 제한: 3분 (180초)

// 테트리스 블록 도형 정보 (Tetrominoes)
const SHAPES = {
    'I': [[0,0,0,0], [1,1,1,1], [0,0,0,0], [0,0,0,0]],
    'O': [[1,1], [1,1]],
    'T': [[0,1,0], [1,1,1], [0,0,0]],
    'S': [[0,1,1], [1,1,0], [0,0,0]],
    'Z': [[1,1,0], [0,1,1], [0,0,0]],
    'J': [[1,0,0], [1,1,1], [0,0,0]],
    'L': [[0,0,1], [1,1,1], [0,0,0]]
};

// 파스텔 톤 블록 색상 정보
const BLOCK_COLORS = {
    'I': { fill: '#a2e8dd', border: '#78d2c3', eyes: '#469b8d' }, // 파스텔 민트 (고양이)
    'O': { fill: '#ffebb4', border: '#f7d885', eyes: '#b08e35' }, // 파스텔 노랑 (병아리)
    'T': { fill: '#e1bcf4', border: '#cb9ae6', eyes: '#7d4d98' }, // 파스텔 보라 (문어)
    'S': { fill: '#b4f8c8', border: '#8ee0a5', eyes: '#3d9a58' }, // 파스텔 연두 (개구리)
    'Z': { fill: '#ffaebc', border: '#ff8b9e', eyes: '#bd394e' }, // 파스텔 핑크 (토끼)
    'J': { fill: '#a2cffe', border: '#7bb7f9', eyes: '#2c6db3' }, // 파스텔 하늘 (곰)
    'L': { fill: '#ffd5c2', border: '#fba57e', eyes: '#a65630' }  // 파스텔 살구 (강아지)
};

// --- Web Audio API 사운드 및 피아노 BGM 신시사이저 ---
class CuteAudio {
    constructor() {
        this.ctx = null;
        this.muted = true;
        
        // BGM 스케줄러 관련 변수
        this.bgmInterval = null;
        this.bgmStep = 0;
        
        // 잔잔하고 평화로운 C 메이저 계열 코드 진행
        // 각 배열은 [근음, 3도, 5도, 7도] 주파수 (Hz)
        this.chords = [
            [130.81, 164.81, 196.00, 246.94], // Cmaj7 (도-미-솔-시)
            [110.00, 130.81, 164.81, 196.00], // Am7 (라-도-미-솔)
            [87.31,  130.81, 174.61, 220.00], // Fmaj7 (파-도-파-라)
            [98.00,  123.47, 146.83, 196.00]  // G7 (솔-시-레-솔)
        ];
        
        // 평화로운 피아노 멜로디 시퀀스 (0은 쉼표)
        // 1스텝당 0.4초(400ms), 총 32스텝 (4마디 루프)
        this.melody = [
            329.63, 392.00, 523.25, 392.00, 329.63, 392.00, 523.25, 0,       // 1마디 (Cmaj7 위에서 노닒)
            261.63, 329.63, 440.00, 329.63, 261.63, 329.63, 440.00, 0,       // 2마디 (Am7)
            349.23, 440.00, 587.33, 440.00, 349.23, 440.00, 587.33, 659.25,  // 3마디 (Fmaj7)
            392.00, 493.88, 587.33, 493.88, 392.00, 440.00, 329.63, 293.66   // 4마디 (G7)
        ];
    }

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    setMute(isMuted) {
        this.muted = isMuted;
        if (!isMuted) {
            this.init();
            // 게임이 작동 중인데 일시정지 상태가 아니면 BGM을 켬
            if (gameActive && !gamePaused) {
                this.startBGM();
            }
        } else {
            this.stopBGM();
        }
    }

    // 부드러운 피아노 톤 합성 함수 (ADSR Envelope + Lowpass Filter)
    playPianoNote(freq, volume, duration) {
        if (this.muted || !this.ctx) return;
        
        try {
            const osc = this.ctx.createOscillator();
            const gainNode = this.ctx.createGain();
            const filter = this.ctx.createBiquadFilter();
            
            // 피아노 질감을 위해 삼각파(Triangle) 채택
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
            
            // 로우패스 필터로 고주파를 깎아 부드럽고 몽글몽글한 피아노 느낌 생성
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(freq * 2.5, this.ctx.currentTime);
            filter.Q.setValueAtTime(1, this.ctx.currentTime);
            
            // 볼륨 엔벨로프 설정 (부드러운 타건 및 페달 울림 효과)
            const now = this.ctx.currentTime;
            gainNode.gain.setValueAtTime(0, now);
            gainNode.gain.linearRampToValueAtTime(volume, now + 0.03); // Attack (어택)
            gainNode.gain.exponentialRampToValueAtTime(volume * 0.4, now + 0.3); // Decay (디케이)
            gainNode.gain.setValueAtTime(volume * 0.4, now + duration - 0.05); // Sustain (서스테인)
            gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration + 1.2); // Release (릴리즈 - 긴 잔향)
            
            osc.connect(filter);
            filter.connect(gainNode);
            gainNode.connect(this.ctx.destination);
            
            osc.start();
            osc.stop(now + duration + 1.3);
        } catch (e) {
            console.warn("오디오 재생 실패:", e);
        }
    }

    // 일반 효과음 재생 헬퍼
    playTone(freq, type, duration, slideTo = 0) {
        if (this.muted) return;
        this.init();
        
        try {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            
            osc.type = type;
            osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
            
            if (slideTo > 0) {
                osc.frequency.exponentialRampToValueAtTime(slideTo, this.ctx.currentTime + duration);
            }
            
            gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
            
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            
            osc.start();
            osc.stop(this.ctx.currentTime + duration);
        } catch (e) {
            console.warn("오디오 재생 실패:", e);
        }
    }

    // --- 피아노 BGM 루프 제어 ---
    startBGM() {
        this.stopBGM();
        if (this.muted) return;
        this.init();
        
        // 400ms마다 한 스텝씩 연주 (150 BPM)
        this.bgmInterval = setInterval(() => {
            this.playBGMStep();
        }, 400);
    }

    stopBGM() {
        if (this.bgmInterval) {
            clearInterval(this.bgmInterval);
            this.bgmInterval = null;
        }
    }

    playBGMStep() {
        const step = this.bgmStep;
        const chordIdx = Math.floor((step % 32) / 8); // 8스텝당 코드 1개 (총 4코드)
        const chord = this.chords[chordIdx];
        
        // 1. 반주 파트 (8스텝 시작마다 베이스와 화음을 깔아줍니다)
        if (step % 8 === 0) {
            // 왼손 베이스 (매우 부드럽게)
            this.playPianoNote(chord[0], 0.05, 2.5);
            // 아르페지오 3도/5도 분산
            setTimeout(() => this.playPianoNote(chord[1], 0.03, 2.0), 150);
            setTimeout(() => this.playPianoNote(chord[2], 0.03, 2.0), 300);
        }
        
        // 2. 오른손 멜로디 파트
        const melodyFreq = this.melody[step % 32];
        if (melodyFreq > 0) {
            // 멜로디는 한 옥타브 올려서 산뜻하게 연주 (부드러운 볼륨)
            this.playPianoNote(melodyFreq, 0.06, 0.35);
        }
        
        this.bgmStep++;
    }

    // --- 효과음 세트 ---
    playMove() {
        this.playTone(180, 'triangle', 0.08);
    }

    playRotate() {
        this.playTone(320, 'sine', 0.12, 480);
    }

    playPlace() {
        this.playTone(150, 'triangle', 0.15, 60);
    }

    playLineClear() {
        // 도-미-솔-도 레트로 아르페지오
        const notes = [261.63, 329.63, 392.00, 523.25];
        notes.forEach((freq, idx) => {
            setTimeout(() => {
                this.playTone(freq, 'sine', 0.15);
            }, idx * 70);
        });
    }

    playLevelUp() {
        const notes = [523.25, 659.25, 783.99, 1046.50];
        notes.forEach((freq, idx) => {
            setTimeout(() => {
                this.playTone(freq, 'square', 0.2);
            }, idx * 100);
        });
    }

    playGameOver() {
        this.playTone(400, 'sawtooth', 0.5, 80);
    }

    playTimerWarning() {
        this.playTone(880, 'sine', 0.1);
    }
}

const audio = new CuteAudio();

// --- 상태 관리 변수 ---
let nickname = "";
let board = [];
let score = 0;
let linesCleared = 0;
let level = 1;
let timeLeft = TIME_LIMIT;
let timerInterval = null;
let gameInterval = null;
let gameActive = false;
let gamePaused = false;

// 캔버스 엘리먼트 및 컨텍스트
let canvas, ctx;
let nextCanvas, nextCtx;
let holdCanvas, holdCtx;

// 현재 블록 및 다음/홀드 블록 정보
let currentPiece = null;
let nextPiece = null;
let holdPiece = null;
let canHold = true;

// 게임 속도 (기본 낙하 주기 ms)
let dropInterval = 1000;
let lastDropTime = 0;

// 파티클 시스템 (줄 삭제 시 효과)
let particles = [];

// --- 블록 객체 생성자 ---
class Piece {
    constructor(type) {
        this.type = type;
        this.matrix = SHAPES[type];
        this.color = BLOCK_COLORS[type];
        // 시작 위치 (중앙 상단)
        this.x = Math.floor((COLS - this.matrix[0].length) / 2);
        this.y = 0;
    }
}

// 7종류 블록 중 랜덤 반환 (가방 셔플 시스템으로 고른 분배 보장)
let bag = [];
function getRandomPiece() {
    if (bag.length === 0) {
        bag = Object.keys(SHAPES);
        // Fisher-Yates 셔플
        for (let i = bag.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [bag[i], bag[j]] = [bag[j], bag[i]];
        }
    }
    return new Piece(bag.pop());
}

// --- 게임 시스템 함수 ---

// 게임판 초기화
function initBoard() {
    board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

// 화면 요소 크기 동적 조절 (스마트폰 반응형용)
function resizeCanvas() {
    const parentWidth = canvas.parentElement.clientWidth;
    const computedWidth = Math.min(parentWidth - 24, 280); // 보드 패딩 제외 너비
    
    // CSS 크기와 캔버스 픽셀 해상도 동기화 (레티나 화면 대비 선명도 확보)
    const scale = window.devicePixelRatio || 1;
    canvas.style.width = computedWidth + "px";
    canvas.style.height = (computedWidth * 2) + "px";
    
    canvas.width = computedWidth * scale;
    canvas.height = (computedWidth * 2) * scale;
    
    ctx.scale(scale * (computedWidth / (COLS * BLOCK_SIZE)), scale * ((computedWidth * 2) / (ROWS * BLOCK_SIZE)));
}

// 게임 시작 준비 (카운트다운)
function prepareGame() {
    const input = document.getElementById("player-nickname");
    const name = input.value.trim();
    if (!name) {
        alert("플레이할 닉네임을 입력해 주세요! 😊");
        input.focus();
        return;
    }
    
    nickname = name;
    document.getElementById("game-player-name").textContent = nickname;
    
    // 화면 전환
    switchScreen("screen-game");
    
    // 초기화
    initBoard();
    score = 0;
    linesCleared = 0;
    level = 1;
    timeLeft = TIME_LIMIT;
    holdPiece = null;
    canHold = true;
    dropInterval = 1000;
    
    nextPiece = getRandomPiece();
    spawnPiece();
    
    updateUI();
    
    // 3초 카운트다운 진행 후 실제 시작
    const countdownOverlay = document.getElementById("countdown-overlay");
    const countdownText = document.getElementById("countdown-text");
    countdownOverlay.classList.remove("hidden");
    
    let count = 3;
    countdownText.textContent = count;
    audio.playRotate();
    
    const countTimer = setInterval(() => {
        count--;
        if (count > 0) {
            countdownText.textContent = count;
            audio.playRotate();
        } else if (count === 0) {
            countdownText.textContent = "출발!";
            audio.playLevelUp();
        } else {
            clearInterval(countTimer);
            countdownOverlay.classList.add("hidden");
            startGame();
        }
    }, 800);
}

// 실제 게임 시작 루프 진입
function startGame() {
    gameActive = true;
    gamePaused = false;
    lastDropTime = performance.now();
    
    // BGM 연주 재생
    audio.startBGM();
    
    // 타이머 가동 (1초 간격)
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        if (!gamePaused && gameActive) {
            timeLeft--;
            if (timeLeft <= 10 && timeLeft > 0) {
                audio.playTimerWarning(); // 마지막 10초 경고음
            }
            if (timeLeft <= 0) {
                endGame();
            }
            updateTimerDisplay();
        }
    }, 1000);
    
    // 렌더 프레임 시작
    requestAnimationFrame(gameLoop);
}

// 메인 게임 루프 (프레임 단위)
function gameLoop(timestamp) {
    if (!gameActive) return;
    
    if (!gamePaused) {
        // 시간 흐름에 따른 자연 낙하
        const delta = timestamp - lastDropTime;
        if (delta > dropInterval) {
            movePieceDown();
            lastDropTime = timestamp;
        }
        
        // 파티클 애니메이션 업데이트
        updateParticles();
    }
    
    draw();
    requestAnimationFrame(gameLoop);
}

// 새 블록 생성 및 게임오버 판단
function spawnPiece() {
    currentPiece = nextPiece;
    nextPiece = getRandomPiece();
    canHold = true;
    
    // 생성 직후 충돌이 발생하면 화면이 꽉 찬 것 -> 게임 종료
    if (checkCollision(currentPiece.matrix, currentPiece.x, currentPiece.y)) {
        endGame();
    }
}

// 충돌 체크 함수
function checkCollision(matrix, px, py) {
    for (let r = 0; r < matrix.length; r++) {
        for (let c = 0; c < matrix[r].length; c++) {
            if (matrix[r][c] !== 0) {
                const boardX = px + c;
                const boardY = py + r;
                
                // 경계 확인
                if (boardX < 0 || boardX >= COLS || boardY >= ROWS) {
                    return true;
                }
                
                // 쌓인 블록이 있는가 (Y가 0보다 작은 스폰 영역은 예외 처리)
                if (boardY >= 0 && board[boardY][boardX] !== 0) {
                    return true;
                }
            }
        }
    }
    return false;
}

// 블록 고정하기
function lockPiece() {
    const mat = currentPiece.matrix;
    const px = currentPiece.x;
    const py = currentPiece.y;
    
    for (let r = 0; r < mat.length; r++) {
        for (let c = 0; c < mat[r].length; c++) {
            if (mat[r][c] !== 0) {
                // 상단 보드 바깥에 고정되는 경우
                if (py + r < 0) {
                    endGame();
                    return;
                }
                board[py + r][px + c] = currentPiece.type;
            }
        }
    }
    
    audio.playPlace();
    clearLines();
    spawnPiece();
}

// 줄 제거 체크
function clearLines() {
    let lines = 0;
    
    for (let r = ROWS - 1; r >= 0; r--) {
        if (board[r].every(val => val !== 0)) {
            // 해당 행 비우기 및 상단에서 내려오기
            board.splice(r, 1);
            board.unshift(Array(COLS).fill(0));
            lines++;
            r++; // 인덱스 재정렬
            
            // 귀여운 파티클 이펙트 생성
            createLineParticles(r - 1);
        }
    }
    
    if (lines > 0) {
        linesCleared += lines;
        // 득점 계산: 1줄=100점, 2줄=300점, 3줄=600점, 4줄=1000점 (레벨 배수 반영)
        const scoreTable = [0, 100, 300, 600, 1000];
        score += scoreTable[lines] * level;
        
        audio.playLineClear();
        
        // 레벨업 조건: 5줄 지울 때마다 1레벨 상승 (속도 빨라짐)
        const newLevel = Math.floor(linesCleared / 5) + 1;
        if (newLevel > level) {
            level = newLevel;
            // 최고 수준 속도 제한 (초등학생용이므로 너무 빠르게 만들지 않음. 최소 250ms 한계)
            dropInterval = Math.max(1000 - (level - 1) * 100, 300);
            audio.playLevelUp();
        }
        
        updateUI();
    }
}

// 블록 홀드(보관) 기능
function holdCurrentPiece() {
    if (!canHold || !gameActive || gamePaused) return;
    
    audio.playRotate();
    
    if (holdPiece === null) {
        // 첫 홀드 시 다음 블록 바로 스폰
        holdPiece = new Piece(currentPiece.type);
        spawnPiece();
    } else {
        // 기존 홀드 블록과 교체
        const temp = holdPiece;
        holdPiece = new Piece(currentPiece.type);
        currentPiece = new Piece(temp.type);
    }
    
    canHold = false;
    drawHoldCanvas();
}

// 블록 이동 및 하강 제어
function movePieceLeft() {
    if (!checkCollision(currentPiece.matrix, currentPiece.x - 1, currentPiece.y)) {
        currentPiece.x--;
        audio.playMove();
    }
}

function movePieceRight() {
    if (!checkCollision(currentPiece.matrix, currentPiece.x + 1, currentPiece.y)) {
        currentPiece.x++;
        audio.playMove();
    }
}

function movePieceDown() {
    if (!checkCollision(currentPiece.matrix, currentPiece.x, currentPiece.y + 1)) {
        currentPiece.y++;
        return true;
    } else {
        lockPiece();
        return false;
    }
}

// 회전 제어 (오른쪽 회전 / 왼쪽 회전)
function rotatePiece(dir = 1) {
    const mat = currentPiece.matrix;
    const n = mat.length;
    
    // 전치 및 행/열 반전하여 회전 행렬 만들기
    const rotated = Array.from({ length: n }, () => Array(n).fill(0));
    
    for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
            if (dir === 1) {
                rotated[c][n - 1 - r] = mat[r][c]; // 시계방향
            } else {
                rotated[n - 1 - c][r] = mat[r][c]; // 반시계방향
            }
        }
    }
    
    // 단순 벽 차기(Wall Kick) 처리: 좌우로 1~2칸 밀며 공간 탐색
    const originalX = currentPiece.x;
    const originalY = currentPiece.y;
    
    const kicks = [0, -1, 1, -2, 2];
    for (let i = 0; i < kicks.length; i++) {
        currentPiece.x = originalX + kicks[i];
        if (!checkCollision(rotated, currentPiece.x, currentPiece.y)) {
            currentPiece.matrix = rotated;
            audio.playRotate();
            return;
        }
    }
    
    // 회전이 안 되는 경우 원상복구
    currentPiece.x = originalX;
}

// 하드 드롭 (즉시 바닥 고정)
function hardDrop() {
    let drops = 0;
    while (!checkCollision(currentPiece.matrix, currentPiece.x, currentPiece.y + 1)) {
        currentPiece.y++;
        drops++;
    }
    
    // 점수 보너스: 하드드롭 거리당 2점
    score += drops * 2;
    lockPiece();
    lastDropTime = performance.now();
    updateUI();
}

// 고스트 블록 (낙하 예상 지점 Y축 연산)
function getGhostY() {
    let ghostY = currentPiece.y;
    while (!checkCollision(currentPiece.matrix, currentPiece.x, ghostY + 1)) {
        ghostY++;
    }
    return ghostY;
}

// --- 그래픽 및 렌더링 헬퍼 ---

// 캔버스 드로잉 전체 총괄
function draw() {
    // 1. 배경 클리어
    ctx.clearRect(0, 0, COLS * BLOCK_SIZE, ROWS * BLOCK_SIZE);
    
    // 2. 격자무늬 보조선 그리기 (은은하고 고급스럽게)
    ctx.strokeStyle = BLOCK_COLORS['I'].border + '14'; // 매우 옅은 핑크
    ctx.lineWidth = 1;
    for (let r = 0; r <= ROWS; r++) {
        ctx.beginPath();
        ctx.moveTo(0, r * BLOCK_SIZE);
        ctx.lineTo(COLS * BLOCK_SIZE, r * BLOCK_SIZE);
        ctx.stroke();
    }
    for (let c = 0; c <= COLS; c++) {
        ctx.beginPath();
        ctx.moveTo(c * BLOCK_SIZE, 0);
        ctx.lineTo(c * BLOCK_SIZE, ROWS * BLOCK_SIZE);
        ctx.stroke();
    }

    // 3. 고스트 블록 (가이드라인) 그리기
    if (currentPiece) {
        const ghostY = getGhostY();
        drawPieceOutline(currentPiece.matrix, currentPiece.x, ghostY, currentPiece.color);
    }
    
    // 4. 이미 쌓여있는 판(Board) 그리기
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const blockType = board[r][c];
            if (blockType !== 0) {
                drawCuteBlock(ctx, c, r, BLOCK_COLORS[blockType]);
            }
        }
    }
    
    // 5. 움직이고 있는 활성 블록 그리기
    if (currentPiece) {
        const mat = currentPiece.matrix;
        const px = currentPiece.x;
        const py = currentPiece.y;
        
        for (let r = 0; r < mat.length; r++) {
            for (let c = 0; c < mat[r].length; c++) {
                if (mat[r][c] !== 0) {
                    drawCuteBlock(ctx, px + c, py + r, currentPiece.color);
                }
            }
        }
    }
    
    // 6. 파티클 이펙트 그리기
    drawParticles();
    
    // 7. 서브 프레임 (Next) 업데이트
    drawNextCanvas();
}

// 둥근 사각형 그리기 헬퍼
function roundRect(ctx, x, y, width, height, radius) {
    if (width < 2 * radius) radius = width / 2;
    if (height < 2 * radius) radius = height / 2;
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + width, y, x + width, y + height, radius);
    ctx.arcTo(x + width, y + height, x, y + height, radius);
    ctx.arcTo(x, y + height, x, y, radius);
    ctx.arcTo(x, y, x + width, y, radius);
    ctx.closePath();
}

// 귀여운 동물 디자인의 블록 렌더링
function drawCuteBlock(targetCtx, x, y, colorData) {
    const rx = x * BLOCK_SIZE;
    const ry = y * BLOCK_SIZE;
    const radius = 6; // 둥글둥글한 모서리 반경
    const innerSize = BLOCK_SIZE - 2;
    
    targetCtx.save();
    
    // 1. 본체 채우기
    targetCtx.fillStyle = colorData.fill;
    roundRect(targetCtx, rx + 1, ry + 1, innerSize, innerSize, radius);
    targetCtx.fill();
    
    // 2. 테두리 그리기
    targetCtx.strokeStyle = colorData.border;
    targetCtx.lineWidth = 2.5;
    targetCtx.stroke();
    
    // 3. 눈과 입 그리기 (초등학생 저격 귀여운 표정!)
    // 블록이 작으므로 너무 디테일하지 않게 기하학적으로 귀여움 연출
    const cx = rx + BLOCK_SIZE / 2;
    const cy = ry + BLOCK_SIZE / 2;
    
    targetCtx.fillStyle = colorData.eyes;
    targetCtx.strokeStyle = colorData.eyes;
    targetCtx.lineWidth = 1.5;
    
    // 눈 모양: 양 옆에 점 눈
    const eyeOffsetX = 5;
    const eyeOffsetY = -2;
    
    // 졸려하는 귀여운 표정 (^ ^ 또는 u u)
    // 왼쪽 눈
    targetCtx.beginPath();
    targetCtx.arc(cx - eyeOffsetX, cy + eyeOffsetY, 1.5, 0, Math.PI * 2);
    targetCtx.fill();
    
    // 오른쪽 눈
    targetCtx.beginPath();
    targetCtx.arc(cx + eyeOffsetX, cy + eyeOffsetY, 1.5, 0, Math.PI * 2);
    targetCtx.fill();
    
    // 입 모양: 수줍게 웃는 입 (u)
    targetCtx.beginPath();
    targetCtx.arc(cx, cy + 2, 2.5, 0, Math.PI);
    targetCtx.stroke();
    
    // 분홍색 수줍은 볼터치
    targetCtx.fillStyle = '#ff8597';
    targetCtx.beginPath();
    targetCtx.arc(cx - eyeOffsetX - 1.5, cy + 2, 1.5, 0, Math.PI * 2);
    targetCtx.arc(cx + eyeOffsetX + 1.5, cy + 2, 1.5, 0, Math.PI * 2);
    targetCtx.fill();
    
    targetCtx.restore();
}

// 낙하지점 고스트 블록 아웃라인 그리기
function drawPieceOutline(matrix, px, py, colorData) {
    for (let r = 0; r < matrix.length; r++) {
        for (let c = 0; c < matrix[r].length; c++) {
            if (matrix[r][c] !== 0) {
                const rx = (px + c) * BLOCK_SIZE;
                const ry = (py + r) * BLOCK_SIZE;
                const innerSize = BLOCK_SIZE - 2;
                
                ctx.save();
                ctx.strokeStyle = colorData.border + '88'; // 반투명 테두리
                ctx.lineWidth = 2;
                ctx.setLineDash([4, 4]); // 점선 패턴
                roundRect(ctx, rx + 1.5, ry + 1.5, innerSize - 1, innerSize - 1, 6);
                ctx.stroke();
                ctx.restore();
            }
        }
    }
}

// 우측 사이드 패널의 Next 블록 그리기
function drawNextCanvas() {
    nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
    if (!nextPiece) return;
    
    const mat = nextPiece.matrix;
    const colCount = mat[0].length;
    const rowCount = mat.length;
    
    // 정중앙 정렬을 위한 좌표 계산
    const offsetX = (nextCanvas.width - colCount * BLOCK_SIZE) / 2;
    const offsetY = (nextCanvas.height - rowCount * BLOCK_SIZE) / 2;
    
    nextCtx.save();
    nextCtx.translate(offsetX, offsetY);
    
    for (let r = 0; r < rowCount; r++) {
        for (let c = 0; c < colCount; c++) {
            if (mat[r][c] !== 0) {
                drawCuteBlock(nextCtx, c, r, nextPiece.color);
            }
        }
    }
    nextCtx.restore();
}

// 우측 사이드 패널의 Hold 블록 그리기
function drawHoldCanvas() {
    holdCtx.clearRect(0, 0, holdCanvas.width, holdCanvas.height);
    if (!holdPiece) return;
    
    const mat = holdPiece.matrix;
    const colCount = mat[0].length;
    const rowCount = mat.length;
    
    const offsetX = (holdCanvas.width - colCount * BLOCK_SIZE) / 2;
    const offsetY = (holdCanvas.height - rowCount * BLOCK_SIZE) / 2;
    
    holdCtx.save();
    holdCtx.translate(offsetX, offsetY);
    
    for (let r = 0; r < rowCount; r++) {
        for (let c = 0; c < colCount; c++) {
            if (mat[r][c] !== 0) {
                drawCuteBlock(holdCtx, c, r, holdPiece.color);
            }
        }
    }
    holdCtx.restore();
}

// --- 라인 폭파 파티클 이펙트 ---
function createLineParticles(rowY) {
    const py = rowY * BLOCK_SIZE + BLOCK_SIZE / 2;
    
    for (let c = 0; c < COLS; c++) {
        const px = c * BLOCK_SIZE + BLOCK_SIZE / 2;
        
        // 블록마다 3~4개의 반짝이 방울 생성
        for (let i = 0; i < 4; i++) {
            particles.push({
                x: px,
                y: py,
                vx: (Math.random() - 0.5) * 6,
                vy: (Math.random() - 0.5) * 6 - 2, // 위쪽으로 조금 더 튕김
                color: BLOCK_COLORS[Object.keys(BLOCK_COLORS)[Math.floor(Math.random() * 7)]].fill,
                radius: Math.random() * 4 + 3,
                alpha: 1.0,
                decay: Math.random() * 0.05 + 0.03
            });
        }
    }
}

// 파티클 좌표 갱신
function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.1; // 약한 중력 작용
        p.alpha -= p.decay;
        
        if (p.alpha <= 0) {
            particles.splice(i, 1);
        }
    }
}

// 파티클 그리기
function drawParticles() {
    ctx.save();
    particles.forEach(p => {
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.restore();
}

// --- UI 관리 및 화면 전환 ---

function switchScreen(screenId) {
    document.querySelectorAll(".screen").forEach(s => {
        s.classList.remove("active");
    });
    document.getElementById(screenId).classList.add("active");
    
    // 캔버스 크기는 게임 화면 활성화 시점 재정렬
    if (screenId === 'screen-game') {
        resizeCanvas();
    }
}

// 전체 점수 및 텍스트 데이터 갱신
function updateUI() {
    document.getElementById("score-val").textContent = String(score).padStart(6, '0');
    document.getElementById("lines-val").textContent = linesCleared;
    document.getElementById("level-val").textContent = level;
    updateTimerDisplay();
}

// 03:00 포맷 타이머 출력
function updateTimerDisplay() {
    const mins = Math.floor(timeLeft / 60);
    const secs = timeLeft % 60;
    document.getElementById("timer-val").textContent = 
        `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// 게임 일시정지 제어
function togglePause() {
    if (!gameActive) return;
    
    gamePaused = !gamePaused;
    const overlay = document.getElementById("pause-overlay");
    const pauseToggleBtn = document.getElementById("btn-pause-toggle");
    
    if (gamePaused) {
        overlay.classList.remove("hidden");
        if (pauseToggleBtn) pauseToggleBtn.textContent = "▶ 이어하기";
        audio.stopBGM(); // BGM 일시정지
        audio.playRotate();
    } else {
        overlay.classList.add("hidden");
        if (pauseToggleBtn) pauseToggleBtn.textContent = "⏸️ 일시정지";
        lastDropTime = performance.now();
        audio.startBGM(); // BGM 다시 켜기
        audio.playRotate();
    }
}

// 게임 종료 시 실행
async function endGame() {
    gameActive = false;
    clearInterval(timerInterval);
    
    // BGM 정지
    audio.stopBGM();
    audio.playGameOver();
    
    // 점수 쉼표 포맷팅
    document.getElementById("final-score").textContent = score.toLocaleString();
    
    // 결과 전송/조회 화면 전환
    switchScreen("screen-game-over");
    
    // 랭킹 리딩 스켈레톤 출력
    const rankBody = document.getElementById("leaderboard-body");
    rankBody.innerHTML = `<tr><td colspan="3" class="loading">점수판을 저장하고 불러오는 중...</td></tr>`;
    
    // Firebase 또는 로컬스토리지에 저장
    await saveScore(nickname, score);
    
    // 최고 점수 랭킹 로드
    const ranks = await getLeaderboard();
    
    // 랭킹 테이블 렌더링
    rankBody.innerHTML = "";
    if (ranks.length === 0) {
        rankBody.innerHTML = `<tr><td colspan="3" class="loading">아직 기록된 랭킹이 없어요.<br>첫 랭커가 되어보세요! 🏆</td></tr>`;
    } else {
        ranks.forEach((r, idx) => {
            const row = document.createElement("tr");
            row.innerHTML = `
                <td>${idx + 1}등</td>
                <td>${escapeHTML(r.nickname)}</td>
                <td>${r.score.toLocaleString()}</td>
            `;
            rankBody.appendChild(row);
        });
    }
}

// XSS 방지 특수문자 치환
function escapeHTML(str) {
    return str.replace(/[&<>'"]/g, 
        tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
    );
}

// --- 키보드 및 가상 버튼 인터랙션 리스너 ---

function setupControlListeners() {
    // 키보드 키 리스너
    window.addEventListener("keydown", e => {
        if (!gameActive) return;
        
        // 일시정지 상태에서는 Esc/P 외 조작 무력화
        if (gamePaused && !['Escape', 'p', 'P', 'ㅔ', 'ㅖ'].includes(e.key)) {
            return;
        }
        
        switch (e.key) {
            case 'ArrowLeft':
                movePieceLeft();
                break;
            case 'ArrowRight':
                movePieceRight();
                break;
            case 'ArrowDown':
                movePieceDown();
                lastDropTime = performance.now(); // 타이머 리셋
                break;
            case 'ArrowUp':
            case 'x':
            case 'X':
            case 'ㅌ':
                rotatePiece(1); // 시계 방향
                break;
            case 'z':
            case 'Z':
            case 'ㅋ':
                rotatePiece(-1); // 반시계 방향
                break;
            case ' ': // 스페이스 바
                e.preventDefault(); // 스크롤 바운딩 방지
                hardDrop();
                break;
            case 'c':
            case 'C':
            case 'Shift':
            case 'ㅊ':
                e.preventDefault();
                holdCurrentPiece();
                break;
            case 'Escape':
            case 'p':
            case 'P':
            case 'ㅔ':
            case 'ㅖ':
                togglePause();
                break;
        }
    });
    
    // 모바일 터치 패널 제어
    const bindTouchBtn = (id, action) => {
        const btn = document.getElementById(id);
        if (btn) {
            btn.addEventListener("click", e => {
                e.preventDefault();
                if (!gameActive || gamePaused) return;
                action();
            });
        }
    };
    
    bindTouchBtn("ctrl-left", movePieceLeft);
    bindTouchBtn("ctrl-right", movePieceRight);
    bindTouchBtn("ctrl-soft-drop", () => {
        movePieceDown();
        lastDropTime = performance.now();
    });
    bindTouchBtn("ctrl-rotate-cw", () => rotatePiece(1));
    bindTouchBtn("ctrl-rotate-ccw", () => rotatePiece(-1));
    bindTouchBtn("ctrl-hard-drop", hardDrop);
    bindTouchBtn("ctrl-hold", holdCurrentPiece);
}

// --- 초기 실행 코드 (DOM 로드 후) ---
document.addEventListener("DOMContentLoaded", () => {
    // Canvas 바인딩
    canvas = document.getElementById("game-canvas");
    ctx = canvas.getContext("2d");
    
    nextCanvas = document.getElementById("next-canvas");
    nextCtx = nextCanvas.getContext("2d");
    
    holdCanvas = document.getElementById("hold-canvas");
    holdCtx = holdCanvas.getContext("2d");
    
    // 반응형 크기 설정 적용
    window.addEventListener("resize", resizeCanvas);
    
    // 1. 메인 시작 버튼
    document.getElementById("btn-start").addEventListener("click", () => {
        audio.init(); // 오디오 맥락 생성
        prepareGame();
    });
    
    // 2. 모달 열고 닫기
    const modal = document.getElementById("modal-instructions");
    document.getElementById("btn-instructions-trigger").addEventListener("click", () => {
        modal.classList.add("active");
        audio.playRotate();
    });
    document.getElementById("btn-instructions-close").addEventListener("click", () => {
        modal.classList.remove("active");
    });
    document.getElementById("btn-modal-ok").addEventListener("click", () => {
        modal.classList.remove("active");
    });
    
    // 3. 일시정지 토글
    document.getElementById("btn-pause-toggle").addEventListener("click", togglePause);
    document.getElementById("btn-resume").addEventListener("click", togglePause);
    
    // 4. 게임 오버 후 재시도 / 홈으로 가기
    document.getElementById("btn-replay").addEventListener("click", () => {
        prepareGame();
    });
    document.getElementById("btn-home").addEventListener("click", () => {
        switchScreen("screen-nickname");
    });
    
    // 5. 음향 온오프 제어
    const audioBtn = document.getElementById("audio-toggle");
    audioBtn.addEventListener("click", () => {
        const isMuted = !audioBtn.classList.contains("active");
        if (isMuted) {
            audioBtn.classList.add("active");
            audioBtn.classList.remove("muted");
            audioBtn.textContent = "🔊";
            audio.setMute(false);
            audio.playRotate();
        } else {
            audioBtn.classList.remove("active");
            audioBtn.classList.add("muted");
            audioBtn.textContent = "🔇";
            audio.setMute(true);
        }
    });

    // Firebase 연동 배지 체크 표시 업데이트
    const badge = document.getElementById("fb-status-badge");
    const badgeDot = badge.querySelector(".status-dot");
    const badgeText = badge.querySelector(".status-text");
    if (typeof useFirebase !== 'undefined' && useFirebase) {
        badgeDot.className = "status-dot green";
        badgeText.textContent = "실시간 DB 연동 중";
    } else {
        badgeDot.className = "status-dot red";
        badgeText.textContent = "로컬 저장소 모드";
    }
    
    // 키보드 & 모바일 터치 이벤트 연결
    setupControlListeners();
});
