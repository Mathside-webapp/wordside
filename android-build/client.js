import {registerPlugin} from '@capacitor/core'
import {App} from '@capacitor/app'
import {PushNotifications as push} from '@capacitor/push-notifications'
import {Browser} from '@capacitor/browser'
window.wordsideAndroid={App,push,Browser,release:registerPlugin('Release')}
