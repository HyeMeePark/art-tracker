# 3D 아트 작업 트래커

3D 아트 팀의 작업 진척도를 관리하는 웹사이트예요. 목록·보드 보기, 프랍 사용처 구분, 진행률, 텍스처 진행도, 구드 업로드 표시, 진행 이미지, 피드백을 지원해요.
GitHub Pages로 띄우고, 팀 공유 데이터는 Firebase(Firestore, 무료 Spark 요금제)에 저장해요.

## 파일

| 파일 | 역할 |
|---|---|
| `index.html` | 화면 (디자인·레이아웃) |
| `app.js` | 동작 (저장, 필터, 이미지, 피드백) |
| `config.js` | Firebase 연결 정보 — **여기만 채우면 돼요** |
| `firestore.rules` | Firestore 보안 규칙 (콘솔에 붙여 넣기용) |

## 1. Firebase 프로젝트 만들기 (약 5분)

1. https://console.firebase.google.com 에서 **프로젝트 추가** → 이름(예: `art-tracker`) 입력 → Google 애널리틱스는 꺼도 돼요.
2. 왼쪽 메뉴 **빌드 → Firestore Database → 데이터베이스 만들기**
   - 위치: `asia-northeast3 (서울)`
   - **프로덕션 모드**로 시작
3. Firestore의 **규칙** 탭을 열고, 이 저장소의 `firestore.rules` 내용을 통째로 붙여 넣은 뒤 **게시**.
4. **프로젝트 설정(톱니바퀴) → 일반 → 내 앱 → 웹(</>)** 으로 앱 등록 (Hosting 체크는 안 해도 돼요).
5. 화면에 나오는 `firebaseConfig = { ... }` 값을 `config.js`의 `window.FIREBASE_CONFIG`에 그대로 옮겨 적어요.

> Firebase 웹 설정값(apiKey 등)은 비밀번호가 아니라 공개돼도 되는 값이에요. 실제 접근 제한은 3번의 보안 규칙이 맡아요.

## 2. GitHub Pages로 띄우기

1. GitHub에서 **New repository** → 이름 `art-tracker`, Public 로 생성
2. **Add file → Upload files** 로 이 폴더의 파일 전부(`index.html`, `app.js`, `config.js`, `firestore.rules`, `README.md`)를 올리고 Commit
3. 저장소 **Settings → Pages → Branch: `main` / `(root)` → Save**
4. 1~2분 뒤 `https://<깃허브아이디>.github.io/art-tracker/` 에서 열려요. 이 주소를 팀원에게 공유하면 끝!

## 알아두기

- **주소를 아는 사람은 누구나 수정할 수 있어요.** 주소는 팀 안에서만 공유해 주세요. 로그인(구글 계정)으로 팀원만 쓰게 하고 싶으면 나중에 Firebase Authentication을 붙이면 돼요.
- 진행 이미지는 긴 변 1200px JPEG로 줄여서 Firestore에 저장해요. 무료 요금제 저장 공간은 1GB라서, 이미지 한 장(약 150~300KB) 기준으로 수천 장까지 넉넉해요.
- 피드백을 처음 남길 때 적은 이름은 그 브라우저에 기억돼요.
- `config.js`를 비워 두면 각자 브라우저에만 저장되는 개인 모드로 동작해요.
