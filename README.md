# 밤하늘 배그 런처

[Windows x64 설치 파일](https://github.com/TorchOwO/Nightsky-PUBG-Launcher/releases/download/v1.1.0/NightSky-Setup-1.1.0.exe) · [릴리스 정보](https://github.com/TorchOwO/Nightsky-PUBG-Launcher/releases/tag/v1.1.0)

![밤하늘 배그 런처 화면](docs/launcher.png)

Minecraft Java 1.20.1, Forge 47.4.10, 밤하늘 배그 mk10 모드팩으로 mk11 서버에 접속하는 Windows용 테스트 버전입니다. Minecraft Java Edition을 보유한 Microsoft 계정이 필요합니다. 설치 파일은 코드 서명이 되어 있지 않습니다.

## 참가 방법

1. 설치 후 **밤하늘 배그**를 엽니다. 첫 실행 때 설정에서 운영자가 안내한 서버 주소와 포트를 저장합니다.
2. **플레이**를 누르면 전용 폴더에 Java 17, 게임, Forge와 모드를 설치합니다. 이후에는 관리 대상 모드를 검사하고 누락되거나 바뀐 파일만 다시 받습니다.
3. 공식 Minecraft Launcher에서 Microsoft 계정으로 로그인합니다. 왼쪽 아래 프로필이 **밤하늘 배그 · mk11**인지 확인하고 **플레이**를 누릅니다. 게임이 열리면 저장한 서버로 자동 접속을 시도합니다.
4. 프로필이 보이지 않으면 다른 공식 런처 창을 종료한 뒤 밤하늘 런처에서 다시 실행하세요. 네트워크나 로그인 상태에 따라 최초 실행 안내가 표시될 수 있습니다.

서버가 꺼져 있거나 아직 주소를 받지 못했어도 **파일 검사**로 먼저 설치할 수 있습니다. **게임 폴더**에서 실행 기록과 개인 설정을 확인할 수 있습니다. 이 버전에는 런처 자체 Microsoft 로그인용 등록 ID가 없어서 공식 런처에서 최종 플레이를 한 번 더 누릅니다.

## 설치 파일과 업데이트

- 전용 경로는 `%APPDATA%\NightSky-mk11\game`입니다. CurseForge 원본과 다른 폴더를 사용합니다.
- [GitHub 배포 목록](channel/stable.json)에서 파일 이름과 크기, SHA-256을 확인합니다. 전용 모드 3개와 초기 설정 파일은 GitHub에서, 외부 모드 28개는 CurseForge와 Modrinth에서 받습니다.
- 설정 파일 11개는 처음에만 넣습니다. 키 배치, 사운드, 화면 옵션, 개인 지도, 계정 파일은 배포하지 않습니다. 별도 셰이더팩도 포함하지 않습니다.
- 파일을 모두 검사한 다음 교체합니다. 이전 배포에서 빠진 관리 대상 모드는 원래 해시가 일치할 때만 정리합니다. 개인 모드는 남아 있으므로 호환성 문제를 일으키는 모드는 직접 분리해 주세요.
- 새 런처가 등록되면 플레이 버튼 아래에 업데이트 버튼이 표시됩니다. 설치 파일의 SHA-256을 확인한 후 설치 프로그램을 엽니다.

## 개발과 배포

Node.js 22, Windows x64 환경에서 다음 명령을 사용합니다.

```powershell
npm ci
npm test
npm start
npm run dist:win
```

`sky/main.js`가 시작점입니다. `sky/deployment.json`의 `server`는 공개해도 되는 접속 주소를 지정할 때만 채웁니다. 직접 로그인은 해당 앱에 대한 Microsoft 등록 및 Minecraft 서비스 접근 승인이 끝난 뒤 `clientId`에 공개 애플리케이션 ID를 지정해야 합니다. 시스템 브라우저를 여는 MSAL 공개 데스크톱 클라이언트 방식이며 리디렉션은 `http://localhost`입니다. 이 주소는 로그인 응답에만 사용합니다. 클라이언트 비밀 키와 계정 토큰을 저장소에 넣지 마세요. [MSAL 인증 안내](https://learn.microsoft.com/en-us/entra/msal/javascript/node/acquire-token-requests)와 [Helios의 Minecraft 서비스 신청 안내](https://github.com/dscalzi/HeliosLauncher/blob/master/docs/MicrosoftAuth.md)를 참고하세요.

현재 배포 브랜치는 `codex/night-sky-launcher`입니다. 브랜치 이름과 GitHub 경로가 바뀌면 기존 클라이언트의 업데이트도 영향을 받습니다.

- 모드팩을 변경할 때는 `python tools/pack.py "<mk10 인스턴스>" "<검토한 CurseForge 내보내기 zip>" mk10.2`로 배포 목록을 생성합니다. 검증 기준인 모드 수와 허용 파일 목록을 함께 검토하고 `npm test`를 실행합니다. `channel/files`의 새 파일과 `channel/stable.json`만 함께 배포합니다. 이전 해시 파일은 기존 설치본을 위해 보존합니다.
- 런처를 변경할 때는 버전을 높여 빌드하고 동일한 이름의 GitHub Release 태그 `vX.Y.Z`에 `NightSky-Setup-X.Y.Z.exe`를 게시합니다. 공개 다운로드를 확인한 후 `channel/launcher.json`의 버전과 SHA-256을 갱신합니다.
- `npm run preview`는 개발용 화면을 `.work`에 저장합니다. `tools/quickplay-qa.js`는 준비한 테스트 폴더에서 로컬 접속 요청만 확인합니다. `tools/packaged-qa.js`는 설치 파일에서 추출한 ASAR을 검사합니다. 두 도구와 테스트용 데이터는 배포본에 들어가지 않습니다.

## 출처

[peunsu의 MRS Launcher](https://github.com/peunsu/MRSLauncher/tree/0c4a18d3489a459ba1268d35a9249cf3208f4e0f)와 [Daniel D. Scalzi의 Helios Launcher](https://github.com/dscalzi/HeliosLauncher)를 기반으로 했습니다. [MIT 라이선스](LICENSE.txt)와 [Pretendard 라이선스](sky/Pretendard-LICENSE.txt)를 포함합니다. 게임과 모드에는 각 제작자의 라이선스가 적용됩니다. Mojang 또는 Microsoft의 공식 제품이 아닙니다.
