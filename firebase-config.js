// firebase-config.js
// Firebase 설정 파일입니다.
// 본인의 Firebase 웹 앱 설정값으로 변경하면 파이어베이스 실시간 데이터베이스(Realtime Database) 연동이 시작됩니다.

const firebaseConfig = {
    apiKey: "YOUR_API_KEY", // Firebase 콘솔에서 발급받은 실제 API 키로 대체해 주세요!
    authDomain: "game2-8fabd.firebaseapp.com",
    databaseURL: "https://game2-8fabd-default-rtdb.firebaseio.com", // 만약 다른 리전(싱가포르 등)을 선택했다면 콘솔의 실제 데이터베이스 URL 주소로 변경해 주세요!
    projectId: "game2-8fabd",
    storageBucket: "game2-8fabd.appspot.com",
    messagingSenderId: "YOUR_MESSAGING_SENDER_ID", // Firebase 콘솔에서 발급받은 실제 값으로 대체해 주세요!
    appId: "YOUR_APP_ID" // Firebase 콘솔에서 발급받은 실제 값으로 대체해 주세요!
};

let db = null;
let useFirebase = false;

// Firebase 설정이 유효한지 확인합니다 (기본 템플릿 값 상태이면 로컬스토리지를 씁니다)
if (firebaseConfig.apiKey && firebaseConfig.apiKey !== "YOUR_API_KEY") {
    try {
        // Firebase 앱 초기화 (CDN 로드된 객체 이용)
        firebase.initializeApp(firebaseConfig);
        db = firebase.database();
        useFirebase = true;
        console.log("Firebase 연동 완료: 리더보드가 Realtime Database와 연동됩니다.");
    } catch (error) {
        console.error("Firebase 초기화 중 에러 발생, 로컬 저장소로 대체합니다:", error);
    }
} else {
    console.log("Firebase 설정이 비어있거나 수정되지 않았습니다. 로컬 저장소(localStorage)를 리더보드로 사용합니다.");
}

// 랭킹 저장 함수
async function saveScore(nickname, score) {
    const timestamp = Date.now();
    
    if (useFirebase && db) {
        try {
            // Realtime Database의 "leaderboard" 노드에 데이터 추가
            await db.ref("leaderboard").push({
                nickname: nickname,
                score: parseInt(score),
                timestamp: timestamp
            });
            console.log("점수가 Firebase Realtime Database에 성공적으로 저장되었습니다!");
        } catch (error) {
            console.error("Firebase Realtime Database 점수 저장 중 에러 발생:", error);
            saveToLocalStorage(nickname, score, timestamp);
        }
    } else {
        saveToLocalStorage(nickname, score, timestamp);
    }
}

// 로컬 저장소 저장 헬퍼
function saveToLocalStorage(nickname, score, timestamp) {
    let scores = [];
    try {
        const localScores = localStorage.getItem("cute_tetris_leaderboard");
        if (localScores) {
            scores = JSON.parse(localScores);
        }
    } catch (e) {
        console.error("로컬 스토리지 읽기 에러:", e);
    }
    
    scores.push({ nickname, score: parseInt(score), timestamp });
    
    // 점수 내림차순, 같으면 최근 날짜순 정렬
    scores.sort((a, b) => b.score - a.score || b.timestamp - a.timestamp);
    
    // 상위 50개만 보관
    scores = scores.slice(0, 50);
    
    localStorage.setItem("cute_tetris_leaderboard", JSON.stringify(scores));
    console.log("점수가 로컬 저장소에 저장되었습니다!");
}

// 상위 10개 랭킹 정보 가져오기
async function getLeaderboard() {
    if (useFirebase && db) {
        try {
            // score 기준 오름차순으로 정렬하여 마지막 10개(최고점 10개)를 가져옵니다.
            const snapshot = await db.ref("leaderboard")
                .orderByChild("score")
                .limitToLast(10)
                .once("value");
                
            const ranks = [];
            snapshot.forEach(childSnapshot => {
                ranks.push(childSnapshot.val());
            });
            
            // limitToLast는 오름차순(낮은 점수 -> 높은 점수 순)으로 반환하므로, 내림차순(높은 점수 -> 낮은 점수)으로 보여주기 위해 역순 정렬합니다.
            ranks.reverse();
            return ranks;
        } catch (error) {
            console.error("Firebase Realtime Database 랭킹 조회 중 에러 발생 (로컬 데이터를 표시합니다):", error);
            return getLocalStorageLeaderboard();
        }
    } else {
        return getLocalStorageLeaderboard();
    }
}

// 로컬 저장소 조회 헬퍼
function getLocalStorageLeaderboard() {
    try {
        const localScores = localStorage.getItem("cute_tetris_leaderboard");
        if (localScores) {
            const scores = JSON.parse(localScores);
            return scores.slice(0, 10);
        }
    } catch (e) {
        console.error("로컬 스토리지 조회 에러:", e);
    }
    return [];
}
