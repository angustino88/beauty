// Playwright mounts the real upload dialog with a local, mocked asset API.
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { store } from '../src/app/store'
import VisualModelsPage from '../src/features/spaces/visual-models/pages/VisualModels'
import '../src/index.css'

createRoot(document.getElementById('root')!).render(
  <Provider store={store}><VisualModelsPage/></Provider>
)
