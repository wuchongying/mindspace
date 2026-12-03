import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import './styles/tokens.css'
import './styles/base.css'
import './styles/richText.css'
import './styles/preferences.css'
import { applyUiPreferences, loadPreferences } from './utils/preferences'

// Interface preferences are applied before mount so a reload never flashes
// the default look. Business data is still owned exclusively by the Pinia store.
applyUiPreferences(loadPreferences().ui)

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.mount('#app')
