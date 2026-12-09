import { mount } from 'svelte'
import Worksheets from './Worksheets.svelte'

const target = document.getElementById('app')!
target.replaceChildren()
mount(Worksheets, { target })
