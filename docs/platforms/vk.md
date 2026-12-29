# VK Bridge methods

OK uses this same bridge. The platform id stays `vk`. `launch.extras.vk.client` is `ok` when
`vk_client=ok` or `vk_platform` ends with `_ok`. On that host, `cloudStorage` and `phone` are
absent, the theme follows the system scheme, and haptics exist on iOS only.

Each `RequestPropsMap` method has exactly one label. Keyboard visibility is not a universal
feature in this slice; `viewport` is size-only. Fullscreen host state on VK is read-only
`host-placement`; it does not expose host fullscreen commands. With the default `host-first`
policy, enter/exit may use candidate browser controls when the document API is eligible; a call
rejects if the configured target or operation is unavailable. An OK host has no host fullscreen
reading and uses the same browser fallback.

- `VKWebAppInit` — universal — lifecycle (sent on connect; ready is a no-op)
- `VKWebAppAddToCommunity` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppAddToHomeScreen` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppAddToHomeScreenInfo` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppAllowMessagesFromGroup` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppAllowNotifications` — not wrapped — no shared cross-platform concept in this slice
- `OKWebAppCallAPIMethod` — not wrapped — OK REST via nativeOf when needed
- `VKWebAppCallAPIMethod` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppCopyText` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppCreateHash` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppDownloadFile` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppGetAuthToken` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppClose` — universal — lifecycle.close
- `VKWebAppOpenApp` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppDenyNotifications` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppFlashGetInfo` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppFlashSetLevel` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppGetClientVersion` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppGetCommunityToken` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppGetConfig` — universal — initial `viewport` dimensions from web config (`viewport_width` / `viewport_height`) and initial `integration` for fullscreen (`fullscreen` / `popup_fullscreen` → true, `content` / `popup` → false, missing/unrecognized → unknown; scope `host-placement`); native/OK configs without viewport fields fall back to browser data per axis; late initial responses cannot overwrite newer events and an explicit integration event blocks a stale initial integration reading
- `VKWebAppGetLaunchParams` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppAudioPause` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppGetEmail` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppGetFriends` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppGetGeodata` — universal — location.get (absent when `client` is `ok`)
- `VKWebAppGetGrantedPermissions` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppGetPersonalCard` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppGetPhoneNumber` — universal — phone.request (absent when `client` is `ok`)
- `VKWebAppGetUserInfo` — universal — populates launch.user (best effort)
- `VKWebAppJoinGroup` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppLeaveGroup` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppAddToMenu` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppOpenCodeReader` — universal — qr.scan
- `VKWebAppOpenContacts` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppOpenPayForm` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppOpenQR` — nativeOf — use OpenCodeReader via universal qr
- `VKWebAppResizeWindow` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppScroll` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppSendToClient` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppSetLocation` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppSetViewSettings` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppShare` — universal — share (VK and OK hosts); option `vk.userId` → `user_id`. Web docs list `link` only; `text` is still forwarded when the caller passes it
- `VKWebAppShowCommunityWidgetPreviewBox` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppShowImages` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppShowInviteBox` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppShowLeaderBoardBox` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppShowMessageBox` — not wrapped — sends a chat message, not a dialog
- `VKWebAppCheckBannerAd` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppHideBannerAd` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppShowBannerAd` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppShowNativeAds` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppCheckNativeAds` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppShowOrderBox` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppShowRequestBox` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppShowWallPostBox` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppShowSubscriptionBox` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppOpenWallPost` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppStorageGet` — universal — cloudStorage.get (absent when `client` is `ok`)
- `VKWebAppStorageGetKeys` — not wrapped — list/pagination not in StorageFeature yet
- `VKWebAppStorageSet` — universal — cloudStorage.set / remove (empty value; absent when `client` is `ok`)
- `VKWebAppTapticImpactOccurred` — universal — haptics.impact (rigid→heavy, soft→light; OK host is iOS only)
- `VKWebAppTapticNotificationOccurred` — universal — haptics.notification
- `VKWebAppTapticSelectionChanged` — universal — haptics.selection
- `VKWebAppAddToFavorites` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppSendPayload` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppDisableSwipeBack` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppEnableSwipeBack` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppSetSwipeSettings` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppShowStoryBox` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppAccelerometerStart` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppAccelerometerStop` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppGyroscopeStart` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppGyroscopeStop` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppDeviceMotionStart` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppDeviceMotionStop` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppSubscribeStoryApp` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppGetGroupInfo` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppLibverifyRequest` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppLibverifyCheck` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppRetargetingPixel` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppCheckAllowedScopes` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppConversionHit` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppCheckSurvey` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppShowSurvey` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppScrollTop` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppScrollTopStart` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppScrollTopStop` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppShowSlidesSheet` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppTranslate` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppCallStart` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppCallJoin` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppCallGetStatus` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppRecommend` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppAddToProfile` — not wrapped — no shared cross-platform concept in this slice
- `SetSupportedHandlers` — not wrapped — no shared cross-platform concept in this slice
- `VKWebAppTrackEvent` — not wrapped — no shared cross-platform concept in this slice

## Events (ReceiveDataMap)

- `VKWebAppUpdateConfig` — universal — theme (`appearance`); `insets` (iOS native) → safeArea; `viewport_width` / `viewport_height` (web configs) → `viewport` updates, retained per valid axis and falling back to browser data for missing/invalid axes; `integration` → `fullscreen` (`host-placement`) using the same mapping, subscribed before `VKWebAppInit`; updates omitting `integration` preserve the last reading and do not outrank a pending initial integration reading; explicit unrecognized values yield unknown; OK ignores host fullscreen integration events
- `VKWebAppUpdateInsets` — universal — safeArea (`{ top, left, right, bottom }` on iOS; bottom > 150 clamped to 0)

Source: [`@vkontakte/vk-bridge` 3.1](https://www.npmjs.com/package/@vkontakte/vk-bridge) `RequestPropsMap` and `ReceiveDataMap` typings ([GitHub](https://github.com/VKCOM/vk-bridge)). Overview: [VK Bridge](https://dev.vk.ru/ru/mini-apps/bridge).
