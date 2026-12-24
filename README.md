# 밤하늘 배그 런처

[Windows x64 직접 실행 테스트판 1.2.0](https://github.com/TorchOwO/Nightsky-PUBG-Launcher/releases/download/v1.2.0/NightSky-Setup-1.2.0.exe) · [운영자용 Microsoft 앱 등록](docs/Microsoft-KO.md)

![밤하늘 배그 홈](docs/launcher.png)

**현재 배포 채널은 Microsoft 앱 등록 대기 상태입니다.** 파일 설치와 복구는 사용할 수 있습니다. 실제 로그인과 mk11 입장은 운영자가 앱을 등록하고 Minecraft 서비스 승인을 받은 뒤 확인해야 합니다. 설치 파일은 코드 서명이 되어 있지 않습니다.

## 플레이

1. 처음 한 번 운영자가 안내한 mk11 주소와 포트를 설정에 저장합니다. 운영자가 기본 주소를 등록했다면 바로 진행합니다.
2. **Microsoft 로그인**으로 Minecraft Java Edition을 보유한 계정을 연결합니다. 앱이 준비되면 첫 플레이에서도 같은 로그인 창이 열립니다.
3. **플레이**를 누르면 모드와 게임을 검사하고 Java 17에서 Forge 47.4.10과 Minecraft 1.20.1을 실행합니다. 게임은 저장한 mk11 서버에 자동 접속을 시도합니다. 공식 Minecraft Launcher나 CurseForge 앱을 열지 않습니다.

**파일 검사**는 로그인하거나 게임을 실행하지 않고 설치와 복구만 진행합니다. 게임 실행 기록은 **게임 폴더**의 `logs/latest.log`에서 확인할 수 있습니다. 로그인은 Windows 사용자별로 저장하며 계정 버튼에서 로그아웃할 수 있습니다.

## 배포와 업데이트

- 게임 경로는 `%APPDATA%\NightSky-mk11\game`입니다. 기존 CurseForge 프로필을 변경하지 않습니다.
- [서버 설정](channel/distribution.json)에서 런처 앱 ID와 mk11 주소를 읽고 [모드 목록](channel/stable.json)으로 파일 크기와 SHA-256을 확인합니다. 전용 모드 3개와 초기 설정 11개는 GitHub에서, 외부 모드 28개는 CurseForge 및 Modrinth의 배포 서버에서 받습니다.
- 모드 파일을 모두 검증한 뒤 교체합니다. 이전 배포에서 빠진 관리 대상 모드는 원래 해시가 일치할 때만 정리합니다. 개인 키 배치·음량·화면 옵션·지도는 덮어쓰지 않습니다. 셰이더팩은 별도입니다.
- 런처 설치 파일 업데이트는 [업데이트 채널](channel/launcher.json)에서 읽습니다. 1.2.0은 계정 승인과 실서버 접속을 확인할 때까지 기존 설치본을 자동 교체하지 않습니다.
- [모듈 개발과 배포 절차](docs/Build-KO.md)

## 출처

[peunsu의 MRS Launcher](https://github.com/peunsu/MRSLauncher/tree/0c4a18d3489a459ba1268d35a9249cf3208f4e0f)와 [Daniel D. Scalzi의 Helios Launcher](https://github.com/dscalzi/HeliosLauncher)를 기반으로 합니다. MRS의 계정 인증 흐름과 Quick Play 인수를 사용하며 GitHub 배포 구성과 Windows용 화면을 별도로 구현했습니다. 개발 시 devppaka의 [커스텀 런처 시리즈](https://devppaka.tistory.com/entry/마인크래프트-커스텀-런처-Helios-Launcher-MRS-Launcher-1)를 참고했습니다.

[MIT 라이선스](LICENSE.txt)와 [Pretendard 라이선스](sky/Pretendard-LICENSE.txt)를 포함합니다. 게임과 모드에는 각 제작자의 라이선스가 적용됩니다. Mojang 또는 Microsoft의 공식 제품이 아닙니다.
