# 🐱🐰 말랑말랑 동물 테트리스 (Cute Animal Tetris)

귀엽고 직관적인 동물 테마의 테트리스 게임입니다. 초등학생도 쉽게 즐길 수 있는 난이도와 직관적인 가이드를 제공하며, 3분의 시간제한 동안 최고 점수를 겨루게 됩니다.

이 프로젝트는 별도의 라이브러리(React, Next.js 등)를 사용하지 않는 **Vanilla HTML / CSS / JS**로 제작되어 파일 크기가 매우 작고 로딩 속도가 빠릅니다.

---

## 🚀 배포 방법 (Deployment)

### 1. Vercel에 배포하기
이 프로젝트는 정적 파일만으로 구성되어 있어 Vercel에 매우 간편하게 배포할 수 있습니다.
1. [Vercel](https://vercel.com/) 계정에 로그인합니다.
2. 이 프로젝트 폴더를 GitHub 저장소에 업로드합니다.
3. Vercel 대시보드에서 **Add New > Project**를 누르고 GitHub 저장소를 가져옵니다(Import).
4. 별도의 빌드 명령어나 설정 없이 **Deploy** 버튼을 누르면 즉시 배포가 완료됩니다!

### 2. Firebase Hosting에 배포하기
Firebase를 통해 배포하고 싶다면 다음 순서를 따르세요.
1. 터미널에서 Firebase CLI를 설치합니다:
   ```bash
   npm install -g firebase-tools
   ```
2. Firebase 계정에 로그인합니다:
   ```bash
   firebase login
   ```
3. 프로젝트를 초기화합니다:
   ```bash
   firebase init hosting
   ```
   - *주의*: Hosting의 Public directory 설정은 현재 디렉터리(`.` 또는 `public`을 만들어서 그 안에 파일을 넣음)에 맞게 설정합니다. 이 프로젝트는 현재 디렉터리 자체가 루트입니다.
4. 배포를 진행합니다:
   ```bash
   firebase deploy --only hosting
   ```

---

## 🔥 Firebase Firestore 리더보드 연동 방법

기본적으로 Firebase 설정이 완료되지 않은 상태에서는 브라우저의 **Local Storage**를 데이터베이스로 사용하여 랭킹을 기록합니다. Firebase 클라우드 데이터베이스를 연동하려면 아래 단계를 거치면 됩니다.

1. [Firebase Console](https://console.firebase.google.com/)로 이동하여 새 프로젝트를 생성합니다.
2. 프로젝트 내에서 **Cloud Firestore** 데이터베이스를 생성합니다.
   - 데이터베이스 생성 시 규칙(Rules) 탭에서 쓰기/읽기가 가능하도록 설정합니다. (예: 테스트 모드 시작 또는 적절한 보안 규칙 적용)
3. Firebase 대시보드에서 **웹(Web) 앱**을 등록합니다.
4. 발급된 Firebase Config 객체 값들을 이 프로젝트의 [firebase-config.js](file:///C:/Users/nayoung%20gong/.gemini/antigravity/scratch/game2/firebase-config.js) 파일의 아래 부분에 덮어씁니다:
   ```javascript
   const firebaseConfig = {
       apiKey: "YOUR_API_KEY",
       authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
       projectId: "YOUR_PROJECT_ID",
       storageBucket: "YOUR_PROJECT_ID.appspot.com",
       messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
       appId: "YOUR_APP_ID"
   };
   ```
5. 덮어쓰고 나면 게임이 Firebase Firestore의 `leaderboard` 컬렉션에 실시간으로 점수를 저장하고 다른 플레이어의 랭킹을 불러옵니다!

---

## 🎮 게임 특징 및 기능
- **귀여운 그래픽**: 토끼와 고양이 등 아기자기한 동물 SVG 패턴 배경 및 블록 내부의 귀여운 동물 얼굴 렌더링.
- **초등학생도 쉬운 조작**: 화면에 제공되는 크고 직관적인 모바일 터치 패드 및 고스트 블록(블록 낙하 예상 지점 가이드) 표시.
- **사운드 효과**: Web Audio API를 사용해 코드로 직접 합성한 레트로 8비트 사운드 (외부 오디오 리소스 없음 $\rightarrow$ 초소형 용량 유지).
- **시간 제한**: 3분(180초) 동안 최대한 많은 줄을 없애 득점하는 박진감 넘치는 구성.
