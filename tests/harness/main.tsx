// Shows one story, or a scenario of the tests, without Storybook:
// /?story=InputDate/Default&theme=light
import { createRoot } from 'react-dom/client'
import '../../src/fonts.scss'
import '../../src/index.scss'
import '../../src/theme/theme.scss'
import * as InputDate from '../../src/Inputs/InputDate/InputDate.stories'
import * as DateRange from '../../src/Inputs/DateRange/DateRange.stories'
import * as Fields from '../../src/Fields/Fields.stories'
import { scenarios } from './Scenarios'

const files: Record<string, Record<string, unknown>> = {
  InputDate,
  DateRange,
  Fields,
  Test: scenarios,
}

const params = new URLSearchParams(location.search)
const [file, name] = (params.get('story') ?? 'InputDate/Default').split('/')
const story = files[file][name] as { render: () => JSX.Element }
const Story = () => story.render()

document.documentElement.dataset.theme = params.get('theme') ?? 'dark'
createRoot(document.getElementById('root')!).render(<Story />)
