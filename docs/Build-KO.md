# 빌드와 배포

Node.js 22를 설치한 Windows x64 환경에서 저장소 루트를 엽니다.

```powershell
npm ci
npm test
npm start
npm run dist:win
```

`sky/main.js`가 시작점입니다. `sky/login-window.js`에서 Microsoft 로그인 창을 열고 `sky/auth.js`에서 Helios의 Xbox Live, XSTS, Minecraft 인증과 프로필 확인을 수행합니다. `sky/game.js`는 설치한 Java 17을 직접 실행하고 MRS의 [Quick Play 함수](../app/assets/js/quickplay.js)를 공유합니다. 로그인 실패 시 게임을 실행하지 않습니다.

- `npm run preview`는 개발용 화면을 `.work`에 저장합니다. `tools/quickplay-qa.js`는 게임과 모드를 준비한 `.work/second`에서 로컬 테스트 서버의 접속 요청을 확인합니다. `tools/packaged-qa.js`는 설치 파일에서 추출한 `.work/setup/app.asar`을 개발용 Electron에서 검사합니다. 두 테스트와 임시 데이터는 설치 파일에 들어가지 않습니다.
- 배포 브랜치는 `codex/night-sky-launcher`입니다. 브랜치 이름 변경 시 기존 버전의 업데이트 주소가 달라집니다. [서버 설정](../channel/distribution.json)은 밤하늘 런처 전용 구성이며, mk10 모드 목록은 자체 내보내기 도구가 만든 [별도 파일](../channel/stable.json)로 관리합니다.
- 모드팩을 갱신할 때는 `python tools/pack.py "<mk10 인스턴스>" "<검토한 CurseForge 내보내기 zip>" mk10.2`로 목록을 생성합니다. 최신 배포에 맞게 모드 수와 허용 파일을 검토하고 테스트를 실행합니다. `channel/files`의 새 파일과 `channel/stable.json`을 함께 반영합니다.
- 런처를 변경할 때는 버전을 높여 빌드하고 동일한 GitHub Release 태그 `vX.Y.Z`에 `NightSky-Setup-X.Y.Z.exe`를 게시합니다. 공개 다운로드, Microsoft 실계정 로그인과 운영 서버 접속을 확인한 후 `channel/launcher.json`의 버전과 SHA-256을 갱신합니다.
