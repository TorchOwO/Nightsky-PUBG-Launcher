# 밤하늘 런처 Microsoft 계정 연결

이 작업은 운영자가 한 번만 합니다. 참가자는 운영자가 앱 등록을 마친 뒤 본인의 Microsoft 계정으로 로그인합니다.

## 1. 기존 등록 확인

[Microsoft Entra 앱 등록](https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade)에서 **소유한 애플리케이션**을 봅니다. 밤하늘 런처용으로 이미 승인된 앱이 있다면 해당 앱을 사용합니다. 다른 런처를 포크할 때 소스에 따라온 ID는 해당 프로젝트의 계정을 식별합니다. [MRS의 제3자용 설정 안내](https://github.com/peunsu/MRSLauncher/blob/master/app/assets/js/ipcconstants.js)를 확인하세요.

## 2. 새 등록이 필요할 때

1. 앱 등록에서 **새 등록**을 누르고 표시 이름을 `NightSky Launcher`로 정합니다.
2. 개인 Microsoft 계정을 지원하는 계정 유형을 선택해 등록합니다. 권한이 없다면 해당 테넌트의 관리자가 등록해야 합니다.
3. **인증 → 플랫폼 추가 → 모바일 및 데스크톱 애플리케이션**에서 아래 값을 리디렉션 URI로 등록합니다.

```text
https://login.microsoftonline.com/common/oauth2/nativeclient
```

4. 개요에서 **애플리케이션(클라이언트) ID**를 복사합니다. 개체 ID나 테넌트 ID와 다릅니다. 이 앱은 PKCE를 사용하는 데스크톱 공개 클라이언트입니다. 클라이언트 비밀 키, 암호, 인증 코드, 액세스 토큰은 런처 설정이나 GitHub에 넣지 마세요.

[Microsoft 데스크톱 앱 등록 안내](https://learn.microsoft.com/en-us/entra/identity-platform/scenario-desktop-app-registration) · [Microsoft 인증 코드 흐름](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-auth-code-flow)

## 3. 운영자 PC에서 로그인 시도

![앱 ID 입력 위치](operator.png)

1. 1.2.0 런처의 **설정 → 운영자용 Microsoft 앱 설정**에서 공개 ID를 저장합니다. 이 값은 현재 PC에만 들어갑니다.
2. **Microsoft 로그인**을 눌러 Minecraft Java Edition을 보유한 계정으로 직접 인증합니다.
3. 승인 전에는 Microsoft 로그인 후 Minecraft 서비스에서 거부될 수 있습니다. 등록 정보에 표시된 앱 이름과 리디렉션 URI를 점검합니다. Xbox 프로필이 없거나 가족 계정 제한이 있다면 해당 안내를 확인합니다.

## 4. Minecraft 서비스 승인

[MRS 앱 인증 문서](https://github.com/peunsu/MRSLauncher/blob/master/docs/MicrosoftAuth.md)에서 안내하는 순서대로 먼저 로그인을 시도한 뒤 [Microsoft의 Minecraft 앱 검토 양식](https://aka.ms/mce-reviewappid)을 작성합니다. 실제 운영자 연락처와 Azure 개요에서 확인한 ID를 사용합니다. 검토 시 아래 항목을 참고하세요.

| 항목 | 내용 |
| --- | --- |
| 앱 이름 | NightSky Launcher |
| 프로젝트 | https://github.com/TorchOwO/Nightsky-PUBG-Launcher/tree/codex/night-sky-launcher |
| 용도 | 참가자의 Java Edition 계정으로 로그인해 지정한 Forge 모드팩을 동기화하고 mk11 서버로 접속하는 Windows 데스크톱 런처 |
| 인증 흐름 | Microsoft OAuth 2.0 공개 클라이언트와 PKCE, Xbox Live, XSTS, Minecraft 로그인 및 Java 프로필 확인 |
| 계정 관리 | 비밀번호는 Microsoft 로그인 창에서 입력합니다. 갱신 토큰은 Electron safeStorage로 현재 Windows 계정에 암호화해 저장하고 로그아웃 시 삭제합니다. |

[devppaka의 6편](https://devppaka.tistory.com/entry/마인크래프트-커스텀-런처-Helios-Launcher-MRS-Launcher-6)에서 등록 화면과 신청 과정을 참고할 수 있습니다. 화면의 메뉴명은 달라질 수 있습니다.

## 5. 참가자에게 적용

승인 후 운영자 PC에서 계정 이름이 표시되고 한 번의 플레이로 실제 mk11에 입장하는지 확인합니다. [배포 설정](../channel/distribution.json)의 `microsoftClientId`에 승인된 앱의 공개 ID를 넣고 배포 브랜치에 반영합니다. 서버 주소를 공개해도 될 때만 `servers[0].address`에 넣습니다. 비워 두면 참가자가 자기 PC에 주소를 한 번 저장합니다. 공개 설정이 반영되면 운영자용 입력란은 참가자에게 나타나지 않습니다.
