import { mount } from 'svelte'
import Worksheets from './Worksheets.svelte'
import './app.css'

mount(Worksheets, { target: document.getElementById('app')! })
